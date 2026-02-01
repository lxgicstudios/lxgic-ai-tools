# ai-openai

[![npm version](https://img.shields.io/npm/v/ai-openai.svg)](https://www.npmjs.com/package/ai-openai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

OpenAI integration with streaming, function calling, vision, and cost tracking. TypeScript-ready GPT-4 client.

## Quick Start

```bash
# Set your API key
export OPENAI_API_KEY=sk-...

# Chat with GPT-4
npx ai-openai chat "Explain quantum computing in simple terms"

# Stream the response
npx ai-openai chat "Tell me a story" --stream

# Generate integration files for your project
npx ai-openai init
```

## Features

- 💬 **Chat completions** - Simple and multi-turn conversations
- 🌊 **Streaming** - Real-time response streaming
- 🔧 **Function calling** - Tool use with typed handlers
- 👁️ **Vision** - Image analysis with GPT-4V
- 📊 **Embeddings** - Text embeddings generation
- 💰 **Cost tracking** - Automatic usage and cost tracking
- ⚡ **Rate limiting** - Built-in rate limit handling
- 🔄 **Retry logic** - Exponential backoff for reliability

## Installation

```bash
# Use directly with npx
npx ai-openai chat "Hello!"

# Or install globally
npm install -g ai-openai

# Or add to your project
npm install ai-openai
```

## CLI Usage

### Chat

```bash
# Basic chat
npx ai-openai chat "What is the capital of France?"

# With streaming
npx ai-openai chat "Write a poem about coding" --stream

# Custom model
npx ai-openai chat "Hello" --model gpt-3.5-turbo

# With system prompt
npx ai-openai chat "Hello" --system "You are a pirate. Respond accordingly."

# JSON response
npx ai-openai chat "List 3 colors as JSON array" --json
```

### Interactive Mode

```bash
# Start interactive chat
npx ai-openai interactive

# With custom model
npx ai-openai i --model gpt-4
```

### Vision

```bash
# Analyze image from URL
npx ai-openai vision "https://example.com/image.jpg" "What's in this image?"

# Analyze local file
npx ai-openai vision ./photo.png "Describe this image"
```

### Embeddings

```bash
# Generate embedding
npx ai-openai embed "Hello world"

# Save to file
npx ai-openai embed "Hello world" --output embedding.json
```

### Generate Integration Files

```bash
# Generate TypeScript files
npx ai-openai init

# Custom directory
npx ai-openai init --dir ./src/lib/ai

# Generate JavaScript
npx ai-openai init --js
```

## Programmatic Usage

```typescript
import {
  chat,
  streamChat,
  chatWithFunctions,
  analyzeImage,
  embed,
  costTracker,
  withRetry,
  MODELS,
} from 'ai-openai';

// Simple chat
const response = await chat("What is 2 + 2?");

// With options
const response = await chat("Hello", {
  model: "gpt-4-turbo",
  temperature: 0.5,
  systemPrompt: "You are helpful.",
});

// Streaming
for await (const chunk of streamChat("Tell me a story")) {
  process.stdout.write(chunk);
}

// Function calling
const result = await chatWithFunctions(
  "What's the weather in NYC?",
  [{
    name: "get_weather",
    description: "Get weather for a location",
    parameters: {
      type: "object",
      properties: {
        location: { type: "string" },
      },
      required: ["location"],
    },
    handler: async ({ location }) => {
      return JSON.stringify({ temp: 72, condition: "sunny" });
    },
  }]
);

// Vision
const description = await analyzeImage(
  "https://example.com/image.jpg",
  "What's in this image?"
);

// Embeddings
const embedding = await embed("Hello world");

// Cost tracking
const report = costTracker.getReport();
console.log(`Total cost: $${report.totalCost.toFixed(4)}`);

// Retry with backoff
const response = await withRetry(() => chat("Hello"), 3, 1000);
```

## Cost Tracking

Automatic cost tracking for all API calls:

```typescript
import { chat, costTracker } from 'ai-openai';

await chat("Hello");
await chat("World");

const report = costTracker.getReport();
console.log(`Total cost: $${report.totalCost.toFixed(6)}`);
console.log(`Total tokens: ${report.totalTokens.input} in, ${report.totalTokens.output} out`);
console.log(`By model:`, report.byModel);
```

## Supported Models

### Chat Models
- `gpt-4-turbo` (default) - Latest GPT-4 Turbo
- `gpt-4` - Original GPT-4
- `gpt-4-32k` - GPT-4 with 32k context
- `gpt-3.5-turbo` - Fast and affordable
- `gpt-4-vision-preview` - Vision capabilities
- `gpt-4o` - GPT-4 Omni
- `gpt-4o-mini` - Fast and cheap

### Embedding Models
- `text-embedding-3-small` (default)
- `text-embedding-3-large`
- `text-embedding-ada-002`

## Environment Variables

```bash
OPENAI_API_KEY=sk-...  # Required
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios. No paywalls, no sign-ups.

**Find more:**
- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com
- npm: https://www.npmjs.com/~lxgicstudios

## License

MIT. Free forever.
