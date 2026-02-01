/**
 * ai-function-call
 * Function calling and tool use for LLMs
 * 
 * @packageDocumentation
 */

import OpenAI from 'openai';
import { z } from 'zod';

// ============================================================================
// Types
// ============================================================================

export interface ToolDefinition<T = any> {
  name: string;
  description: string;
  parameters: z.ZodType<T>;
  handler: (params: T) => Promise<string> | string;
}

export interface FunctionDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: any;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  result: string;
  error?: string;
}

export interface Message {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  name?: string;
}

// ============================================================================
// Zod to JSON Schema
// ============================================================================

/**
 * Convert Zod schema to JSON Schema for OpenAI/Anthropic
 */
export function zodToJsonSchema(schema: z.ZodType<any>): any {
  if (schema instanceof z.ZodString) {
    return { type: 'string' };
  }
  if (schema instanceof z.ZodNumber) {
    return { type: 'number' };
  }
  if (schema instanceof z.ZodBoolean) {
    return { type: 'boolean' };
  }
  if (schema instanceof z.ZodArray) {
    return {
      type: 'array',
      items: zodToJsonSchema((schema as any)._def.type),
    };
  }
  if (schema instanceof z.ZodOptional) {
    return zodToJsonSchema((schema as any)._def.innerType);
  }
  if (schema instanceof z.ZodObject) {
    const shape = (schema as any)._def.shape();
    const properties: Record<string, any> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      properties[key] = zodToJsonSchema(value as z.ZodType<any>);
      if (!(value instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return {
      type: 'object',
      properties,
      ...(required.length > 0 && { required }),
    };
  }
  if (schema instanceof z.ZodEnum) {
    return {
      type: 'string',
      enum: (schema as any)._def.values,
    };
  }

  return { type: 'string' };
}

// ============================================================================
// Tool Registry
// ============================================================================

export class ToolRegistry {
  private tools = new Map<string, ToolDefinition>();

  /**
   * Register a tool
   */
  register<T>(tool: ToolDefinition<T>): this {
    this.tools.set(tool.name, tool);
    return this;
  }

  /**
   * Register multiple tools
   */
  registerAll(tools: ToolDefinition[]): this {
    for (const tool of tools) {
      this.register(tool);
    }
    return this;
  }

  /**
   * Get a tool by name
   */
  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  /**
   * Get all tools
   */
  getAll(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get OpenAI function definitions
   */
  toOpenAIFunctions(): OpenAI.ChatCompletionTool[] {
    return this.getAll().map(tool => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: zodToJsonSchema(tool.parameters),
      },
    }));
  }

  /**
   * Get Anthropic tool definitions
   */
  toAnthropicTools(): Array<{
    name: string;
    description: string;
    input_schema: any;
  }> {
    return this.getAll().map(tool => ({
      name: tool.name,
      description: tool.description,
      input_schema: zodToJsonSchema(tool.parameters),
    }));
  }

  /**
   * Execute a tool call
   */
  async execute(name: string, args: any): Promise<string> {
    const tool = this.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: ${name}`);
    }

    // Validate args with Zod
    const parsed = tool.parameters.parse(args);
    return await tool.handler(parsed);
  }

  /**
   * Execute multiple tool calls
   */
  async executeAll(calls: ToolCall[]): Promise<ToolResult[]> {
    return Promise.all(
      calls.map(async call => {
        try {
          const result = await this.execute(call.name, call.arguments);
          return {
            toolCallId: call.id,
            name: call.name,
            result,
          };
        } catch (error) {
          return {
            toolCallId: call.id,
            name: call.name,
            result: '',
            error: error instanceof Error ? error.message : 'Unknown error',
          };
        }
      })
    );
  }
}

// ============================================================================
// Tool Helpers
// ============================================================================

/**
 * Create a tool definition
 */
export function defineTool<T>(
  name: string,
  description: string,
  parameters: z.ZodType<T>,
  handler: (params: T) => Promise<string> | string
): ToolDefinition<T> {
  return { name, description, parameters, handler };
}

/**
 * Create a simple string parameter tool
 */
export function defineSimpleTool(
  name: string,
  description: string,
  paramName: string,
  paramDescription: string,
  handler: (value: string) => Promise<string> | string
): ToolDefinition {
  return {
    name,
    description,
    parameters: z.object({
      [paramName]: z.string().describe(paramDescription),
    }),
    handler: (params: any) => handler(params[paramName]),
  };
}

// ============================================================================
// OpenAI Function Calling
// ============================================================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Chat with function calling
 */
export async function chatWithFunctions(
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  registry: ToolRegistry,
  options: {
    model?: string;
    maxIterations?: number;
  } = {}
): Promise<{
  response: string;
  toolCalls: Array<{ name: string; args: any; result: string }>;
}> {
  const { model = 'gpt-4-turbo', maxIterations = 10 } = options;

  const allToolCalls: Array<{ name: string; args: any; result: string }> = [];
  const conversationMessages: OpenAI.ChatCompletionMessageParam[] = [...messages];

  for (let i = 0; i < maxIterations; i++) {
    const response = await openai.chat.completions.create({
      model,
      messages: conversationMessages,
      tools: registry.toOpenAIFunctions(),
      tool_choice: 'auto',
    });

    const message = response.choices[0].message;

    if (!message.tool_calls || message.tool_calls.length === 0) {
      return {
        response: message.content || '',
        toolCalls: allToolCalls,
      };
    }

    conversationMessages.push(message);

    for (const toolCall of message.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments);
      const result = await registry.execute(toolCall.function.name, args);

      allToolCalls.push({
        name: toolCall.function.name,
        args,
        result,
      });

      conversationMessages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result,
      });
    }
  }

  throw new Error('Max iterations reached');
}

// ============================================================================
// Common Tools
// ============================================================================

/**
 * Calculator tool
 */
export const calculatorTool = defineTool(
  'calculator',
  'Perform mathematical calculations',
  z.object({
    expression: z.string().describe('Mathematical expression to evaluate'),
  }),
  ({ expression }) => {
    try {
      // Safe eval using Function constructor
      const result = new Function(`return ${expression}`)();
      return String(result);
    } catch {
      return 'Error: Invalid expression';
    }
  }
);

/**
 * Current time tool
 */
export const currentTimeTool = defineTool(
  'get_current_time',
  'Get the current date and time',
  z.object({
    timezone: z.string().optional().describe('Timezone (e.g., "America/New_York")'),
  }),
  ({ timezone }) => {
    const date = new Date();
    if (timezone) {
      return date.toLocaleString('en-US', { timeZone: timezone });
    }
    return date.toISOString();
  }
);

/**
 * Weather tool (mock)
 */
export const weatherTool = defineTool(
  'get_weather',
  'Get current weather for a location',
  z.object({
    location: z.string().describe('City name or location'),
    units: z.enum(['celsius', 'fahrenheit']).optional().describe('Temperature units'),
  }),
  ({ location, units = 'fahrenheit' }) => {
    // Mock implementation
    const temp = units === 'celsius' ? 22 : 72;
    return JSON.stringify({
      location,
      temperature: temp,
      units,
      conditions: 'Sunny',
      humidity: 45,
    });
  }
);

// ============================================================================
// Exports
// ============================================================================

export const commonTools = [calculatorTool, currentTimeTool, weatherTool];
