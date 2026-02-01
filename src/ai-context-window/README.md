# ai-context-window

[![npm version](https://img.shields.io/npm/v/ai-context-window.svg)](https://www.npmjs.com/package/ai-context-window)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Context window management for LLMs. Chunking, prioritization, sliding windows. Optimize context usage for GPT-4, Claude.

## Quick Start

```bash
# Estimate tokens
npx ai-context-window estimate "Your text here"

# Chunk a file
npx ai-context-window chunk document.txt --tokens 1000

# Check if text fits
npx ai-context-window fit document.txt gpt-4-turbo
```

## Features

- 🔢 **Token estimation** - Fast token counting
- ✂️ **Smart chunking** - Split by sentences/paragraphs
- 📐 **Fit checking** - Verify content fits model
- 🎯 **Priority management** - Optimize context usage

## Installation

```bash
npx ai-context-window estimate "text"
npm install ai-context-window
```

## CLI Usage

```bash
# Estimate tokens in text
npx ai-context-window estimate "Hello world"

# Estimate from file
npx ai-context-window estimate document.txt --file

# Chunk text into pieces
npx ai-context-window chunk document.txt --tokens 1000 --overlap 100

# Save chunks to directory
npx ai-context-window chunk document.txt --output ./chunks

# Check if content fits model
npx ai-context-window fit document.txt gpt-4-turbo

# Truncate to fit
npx ai-context-window truncate document.txt claude-3-sonnet --output truncated.txt

# List model context windows
npx ai-context-window models
```

## Programmatic Usage

```typescript
import {
  estimateTokens,
  chunkText,
  ContextWindow,
  createContextWindow,
  fitsInContext,
  truncateToFit,
  getContextWindow,
} from 'ai-context-window';

// Estimate tokens
const tokens = estimateTokens("Hello world!");

// Chunk text
const chunks = chunkText(longDocument, {
  maxTokens: 1000,
  overlap: 100,
  preserveSentences: true,
});

// Context window manager
const ctx = createContextWindow('gpt-4-turbo');
ctx.add(systemPrompt, 10); // High priority
ctx.add(userHistory, 5);
ctx.add(documents, 3);

const optimized = ctx.getOptimizedContext();
const stats = ctx.getStats();

// Check fit
if (!fitsInContext(text, 'gpt-4')) {
  const truncated = truncateToFit(text, 'gpt-4');
}
```

## Context Windows

| Model | Context |
|-------|---------|
| gpt-4-turbo | 128K |
| gpt-4o | 128K |
| claude-3-opus | 200K |
| claude-3-sonnet | 200K |
| gpt-4 | 8K |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
