# ai-anthropic

[![npm version](https://img.shields.io/npm/v/ai-anthropic.svg)](https://www.npmjs.com/package/ai-anthropic)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Anthropic Claude integration with streaming, tool use, vision, and long context. TypeScript-ready Claude client.

## Quick Start

```bash
# Set your API key
export ANTHROPIC_API_KEY=sk-ant-...

# Chat with Claude
npx ai-anthropic chat "Explain quantum computing"

# Stream the response
npx ai-anthropic chat "Tell me a story" --stream

# Generate integration files
npx ai-anthropic init
```

## Features

- 💬 **Chat completions** - Simple and multi-turn conversations
- 🌊 **Streaming** - Real-time response streaming
- 🔧 **Tool use** - Function calling with typed handlers
- 👁️ **Vision** - Image analysis with Claude
- 📚 **Long context** - 200K token context window support
- 💰 **Cost tracking** - Automatic usage tracking

## Installation

```bash
# Use directly with npx
npx ai-anthropic chat "Hello!"

# Or install globally
npm install -g ai-anthropic

# Or add to your project
npm install ai-anthropic
```

## CLI Usage

### Chat

```bash
# Basic chat
npx ai-anthropic chat "What is the capital of France?"

# With streaming
npx ai-anthropic chat "Write a poem" --stream

# Custom model
npx ai-anthropic chat "Hello" --model claude-3-opus-20240229

# With system prompt
npx ai-anthropic chat "Hello" --system "You are a pirate"
```

### Interactive Mode

```bash
npx ai-anthropic interactive
npx ai-anthropic i --model claude-3-opus-20240229
```

### Vision

```bash
# Analyze image from URL
npx ai-anthropic vision "https://example.com/image.jpg" "What's in this image?"

# Analyze local file
npx ai-anthropic vision ./photo.png "Describe this"
```

### Generate Integration Files

```bash
npx ai-anthropic init
npx ai-anthropic init --dir ./src/lib/ai
npx ai-anthropic init --js
```

## Programmatic Usage

```typescript
import {
  chat,
  streamChat,
  chatWithTools,
  analyzeImage,
  costTracker,
  MODELS,
} from 'ai-anthropic';

// Simple chat
const response = await chat("What is 2 + 2?");

// With options
const response = await chat("Hello", {
  model: MODELS.opus,
  temperature: 0.5,
  systemPrompt: "You are helpful.",
});

// Streaming
for await (const chunk of streamChat("Tell me a story")) {
  process.stdout.write(chunk);
}

// Tool use
const result = await chatWithTools(
  "What's the weather in NYC?",
  [{
    name: "get_weather",
    description: "Get weather for a location",
    input_schema: {
      type: "object",
      properties: { location: { type: "string" } },
      required: ["location"],
    },
    handler: async ({ location }) => JSON.stringify({ temp: 72 }),
  }]
);

// Vision
const description = await analyzeImage(
  { url: "https://example.com/image.jpg" },
  "What's in this image?"
);

// Cost tracking
const report = costTracker.getReport();
console.log(`Total cost: $${report.totalCost.toFixed(4)}`);
```

## Supported Models

| Model | Context | Input | Output |
|-------|---------|-------|--------|
| claude-3-opus | 200K | $0.015/1K | $0.075/1K |
| claude-3-5-sonnet | 200K | $0.003/1K | $0.015/1K |
| claude-3-5-haiku | 200K | $0.001/1K | $0.005/1K |

## Environment Variables

```bash
ANTHROPIC_API_KEY=sk-ant-...
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

**Find more:**
- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
