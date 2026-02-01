# ai-function-call

[![npm version](https://img.shields.io/npm/v/ai-function-call.svg)](https://www.npmjs.com/package/ai-function-call)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Function calling and tool use for LLMs. OpenAI functions, Anthropic tools. Schema validation with Zod, type-safe handlers.

## Quick Start

```bash
export OPENAI_API_KEY=sk-...

# Demo with built-in tools
npx ai-function-call demo "What is 25 * 4?"

# Generate utilities
npx ai-function-call init
```

## Features

- 🔧 **Tool registry** - Organize and manage tools
- 📋 **Zod schemas** - Type-safe parameter validation
- 🔄 **Multi-provider** - OpenAI and Anthropic support
- ⚡ **Auto-execution** - Automatic tool call handling

## Installation

```bash
npx ai-function-call demo "Calculate 100/5"
npm install ai-function-call
```

## CLI Usage

```bash
# Demo with built-in tools
npx ai-function-call demo "What time is it?"
npx ai-function-call demo "What's 15% of 200?"

# Show tool schemas
npx ai-function-call schema
npx ai-function-call schema --format anthropic

# Generate project files
npx ai-function-call init
```

## Programmatic Usage

```typescript
import { z } from 'zod';
import {
  ToolRegistry,
  defineTool,
  chatWithFunctions,
  commonTools,
} from 'ai-function-call';

// Create registry
const registry = new ToolRegistry();

// Add built-in tools
registry.registerAll(commonTools);

// Define custom tool
const searchTool = defineTool(
  'search',
  'Search the web',
  z.object({
    query: z.string().describe('Search query'),
    limit: z.number().optional().describe('Max results'),
  }),
  async ({ query, limit = 5 }) => {
    // Your search implementation
    return JSON.stringify({ results: [] });
  }
);

registry.register(searchTool);

// Chat with function calling
const result = await chatWithFunctions(
  [{ role: 'user', content: 'Search for TypeScript tutorials' }],
  registry
);

console.log(result.response);
console.log(result.toolCalls); // All tool calls made
```

## Built-in Tools

| Tool | Description |
|------|-------------|
| calculator | Evaluate math expressions |
| get_current_time | Get current date/time |
| get_weather | Get weather (mock) |

## Schema Conversion

```typescript
import { zodToJsonSchema } from 'ai-function-call';

const schema = z.object({
  name: z.string(),
  age: z.number().optional(),
});

const jsonSchema = zodToJsonSchema(schema);
// { type: 'object', properties: {...}, required: ['name'] }
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
