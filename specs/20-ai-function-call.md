# ai-function-call

## Purpose
Set up tool/function calling for LLMs. Generates typed function definitions, execution handlers, and multi-turn tool use loops.

## Usage
```bash
npx ai-function-call
npx ai-function-call --provider openai
npx ai-function-call --provider anthropic --tools weather,search,calculator
```

## What It Generates

### 1. Function Definition Types
```typescript
// lib/functions/types.ts
import { z } from 'zod';

export interface FunctionDef<T extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  parameters: T;
  handler: (args: z.infer<T>) => Promise<string>;
}

export interface FunctionCall {
  name: string;
  arguments: string; // JSON string
}

export interface FunctionResult {
  name: string;
  result: string;
}

// Type-safe function builder
export function defineFunction<T extends z.ZodType>(
  config: FunctionDef<T>
): FunctionDef<T> {
  return config;
}
```

### 2. Built-in Functions
```typescript
// lib/functions/builtin/weather.ts
import { defineFunction } from '../types';
import { z } from 'zod';

export const weatherFunction = defineFunction({
  name: 'get_weather',
  description: 'Get current weather for a location',
  parameters: z.object({
    location: z.string().describe('City name or coordinates'),
    units: z.enum(['celsius', 'fahrenheit']).optional().default('fahrenheit'),
  }),
  async handler({ location, units }) {
    // Implement actual weather API call
    const response = await fetch(
      `https://api.weather.example/current?q=${encodeURIComponent(location)}&units=${units}`
    );
    const data = await response.json();
    return JSON.stringify(data);
  },
});

// lib/functions/builtin/search.ts
export const searchFunction = defineFunction({
  name: 'web_search',
  description: 'Search the web for information',
  parameters: z.object({
    query: z.string().describe('Search query'),
    num_results: z.number().optional().default(5),
  }),
  async handler({ query, num_results }) {
    // Implement search API
    return JSON.stringify({ results: [] });
  },
});

// lib/functions/builtin/calculator.ts
export const calculatorFunction = defineFunction({
  name: 'calculate',
  description: 'Perform mathematical calculations',
  parameters: z.object({
    expression: z.string().describe('Mathematical expression to evaluate'),
  }),
  async handler({ expression }) {
    try {
      // Safe math evaluation (use mathjs in production)
      const result = Function(`"use strict"; return (${expression})`)();
      return String(result);
    } catch {
      return 'Error: Invalid expression';
    }
  },
});

// lib/functions/builtin/index.ts
export * from './weather';
export * from './search';
export * from './calculator';
```

### 3. OpenAI Function Calling
```typescript
// lib/functions/openai.ts
import OpenAI from 'openai';
import { FunctionDef } from './types';
import { zodToJsonSchema } from 'zod-to-json-schema';

const openai = new OpenAI();

export function toOpenAITools(functions: FunctionDef[]): OpenAI.ChatCompletionTool[] {
  return functions.map(fn => ({
    type: 'function',
    function: {
      name: fn.name,
      description: fn.description,
      parameters: zodToJsonSchema(fn.parameters),
    },
  }));
}

export async function chatWithFunctions(
  messages: OpenAI.ChatCompletionMessageParam[],
  functions: FunctionDef[],
  options?: { model?: string; maxIterations?: number }
): Promise<{ response: string; functionCalls: FunctionResult[] }> {
  const { model = 'gpt-4-turbo-preview', maxIterations = 10 } = options || {};
  const tools = toOpenAITools(functions);
  const functionMap = new Map(functions.map(f => [f.name, f]));
  const allFunctionCalls: FunctionResult[] = [];

  let currentMessages = [...messages];

  for (let i = 0; i < maxIterations; i++) {
    const response = await openai.chat.completions.create({
      model,
      messages: currentMessages,
      tools,
      tool_choice: 'auto',
    });

    const choice = response.choices[0];

    // If no tool calls, return the response
    if (choice.finish_reason === 'stop' || !choice.message.tool_calls?.length) {
      return {
        response: choice.message.content || '',
        functionCalls: allFunctionCalls,
      };
    }

    // Process tool calls
    currentMessages.push(choice.message);

    for (const toolCall of choice.message.tool_calls) {
      const fn = functionMap.get(toolCall.function.name);
      if (!fn) {
        throw new Error(`Unknown function: ${toolCall.function.name}`);
      }

      const args = JSON.parse(toolCall.function.arguments);
      const validatedArgs = fn.parameters.parse(args);
      const result = await fn.handler(validatedArgs);

      allFunctionCalls.push({ name: fn.name, result });

      currentMessages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result,
      });
    }
  }

  throw new Error('Max iterations reached');
}
```

### 4. Anthropic Tool Use
```typescript
// lib/functions/anthropic.ts
import Anthropic from '@anthropic-ai/sdk';
import { FunctionDef } from './types';
import { zodToJsonSchema } from 'zod-to-json-schema';

const anthropic = new Anthropic();

export function toAnthropicTools(functions: FunctionDef[]): Anthropic.Tool[] {
  return functions.map(fn => ({
    name: fn.name,
    description: fn.description,
    input_schema: zodToJsonSchema(fn.parameters) as Anthropic.Tool.InputSchema,
  }));
}

export async function chatWithFunctionsAnthropic(
  messages: Anthropic.MessageParam[],
  functions: FunctionDef[],
  options?: { model?: string; maxIterations?: number; system?: string }
): Promise<{ response: string; functionCalls: FunctionResult[] }> {
  const { model = 'claude-3-sonnet-20240229', maxIterations = 10 } = options || {};
  const tools = toAnthropicTools(functions);
  const functionMap = new Map(functions.map(f => [f.name, f]));
  const allFunctionCalls: FunctionResult[] = [];

  let currentMessages = [...messages];

  for (let i = 0; i < maxIterations; i++) {
    const response = await anthropic.messages.create({
      model,
      max_tokens: 4096,
      tools,
      messages: currentMessages,
      system: options?.system,
    });

    // Check for final response
    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find(b => b.type === 'text');
      return {
        response: textBlock?.text || '',
        functionCalls: allFunctionCalls,
      };
    }

    // Process tool use
    if (response.stop_reason === 'tool_use') {
      currentMessages.push({ role: 'assistant', content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type === 'tool_use') {
          const fn = functionMap.get(block.name);
          if (!fn) throw new Error(`Unknown function: ${block.name}`);

          const validatedArgs = fn.parameters.parse(block.input);
          const result = await fn.handler(validatedArgs);

          allFunctionCalls.push({ name: fn.name, result });
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      currentMessages.push({ role: 'user', content: toolResults });
    }
  }

  throw new Error('Max iterations reached');
}
```

### 5. Function Registry
```typescript
// lib/functions/registry.ts
import { FunctionDef } from './types';

class FunctionRegistry {
  private functions: Map<string, FunctionDef> = new Map();

  register(fn: FunctionDef): void {
    if (this.functions.has(fn.name)) {
      throw new Error(`Function already registered: ${fn.name}`);
    }
    this.functions.set(fn.name, fn);
  }

  registerMany(fns: FunctionDef[]): void {
    fns.forEach(fn => this.register(fn));
  }

  get(name: string): FunctionDef | undefined {
    return this.functions.get(name);
  }

  getAll(): FunctionDef[] {
    return Array.from(this.functions.values());
  }

  has(name: string): boolean {
    return this.functions.has(name);
  }

  remove(name: string): boolean {
    return this.functions.delete(name);
  }

  async execute(name: string, args: unknown): Promise<string> {
    const fn = this.functions.get(name);
    if (!fn) throw new Error(`Unknown function: ${name}`);
    
    const validatedArgs = fn.parameters.parse(args);
    return fn.handler(validatedArgs);
  }
}

export const registry = new FunctionRegistry();

// Pre-register built-in functions
import { weatherFunction, searchFunction, calculatorFunction } from './builtin';
registry.registerMany([weatherFunction, searchFunction, calculatorFunction]);
```

### 6. Parallel Function Execution
```typescript
// lib/functions/parallel.ts
import { FunctionDef, FunctionResult } from './types';

export async function executeParallel(
  calls: Array<{ name: string; args: unknown }>,
  functions: Map<string, FunctionDef>
): Promise<FunctionResult[]> {
  const promises = calls.map(async ({ name, args }) => {
    const fn = functions.get(name);
    if (!fn) throw new Error(`Unknown function: ${name}`);
    
    const validatedArgs = fn.parameters.parse(args);
    const result = await fn.handler(validatedArgs);
    
    return { name, result };
  });

  return Promise.all(promises);
}
```

### 7. Function Schema Generator
```typescript
// lib/functions/schema.ts
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

// Generate TypeScript interface from Zod schema
export function generateTypeScript(schema: z.ZodType, name: string): string {
  const jsonSchema = zodToJsonSchema(schema);
  // Convert JSON schema to TypeScript (simplified)
  return `interface ${name} ${JSON.stringify(jsonSchema, null, 2)}`;
}

// Generate documentation from functions
export function generateDocs(functions: FunctionDef[]): string {
  return functions.map(fn => `
## ${fn.name}

${fn.description}

### Parameters

\`\`\`json
${JSON.stringify(zodToJsonSchema(fn.parameters), null, 2)}
\`\`\`
`).join('\n---\n');
}
```

## Interactive Prompts
1. Which provider? (openai/anthropic/both)
2. Include built-in functions? (multi-select: weather, search, calculator)
3. Include function registry? (y/n)
4. Include parallel execution? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `zod`
- `zod-to-json-schema`

## Output Structure
```
lib/functions/
  types.ts       # Type definitions
  openai.ts      # OpenAI implementation
  anthropic.ts   # Anthropic implementation
  registry.ts    # Function registry
  parallel.ts    # Parallel execution
  schema.ts      # Schema generation
  builtin/
    weather.ts
    search.ts
    calculator.ts
    index.ts
  index.ts
```

## Success Message
```
✅ Function calling setup complete!

Providers: OpenAI, Anthropic
Built-in functions: weather, search, calculator

Usage:
  import { defineFunction, chatWithFunctions, registry } from '@/lib/functions';

  // Define custom function
  const myFn = defineFunction({
    name: 'my_function',
    description: 'Does something',
    parameters: z.object({ input: z.string() }),
    handler: async ({ input }) => \`Result: \${input}\`,
  });

  // Use with chat
  const { response } = await chatWithFunctions(messages, [myFn]);
```
