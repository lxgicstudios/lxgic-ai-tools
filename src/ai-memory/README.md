# ai-memory

[![npm version](https://img.shields.io/npm/v/ai-memory.svg)](https://www.npmjs.com/package/ai-memory)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Conversation memory and context management for AI agents. Short-term, long-term, summary memory. Redis, SQLite, in-memory stores.

## Quick Start

```bash
# List conversations
npx ai-memory list

# Generate utilities
npx ai-memory init
```

## Features

- 📝 **Sliding window** - Keep last N messages
- 🔢 **Token window** - Stay within token limits
- 📚 **Summaries** - Compress old context
- 💾 **Multiple stores** - Memory, file, Redis

## Installation

```bash
npx ai-memory init
npm install ai-memory
```

## CLI Usage

```bash
# List all conversations
npx ai-memory list

# Show conversation
npx ai-memory show conv-123

# Add message
npx ai-memory add conv-123 user "Hello!"

# Search messages
npx ai-memory search "TypeScript"

# Clear conversation
npx ai-memory clear conv-123
```

## Programmatic Usage

```typescript
import {
  MemoryManager,
  FileStore,
  SlidingWindowMemory,
  TokenWindowMemory,
  createFileManager,
} from 'ai-memory';

// Simple sliding window
const memory = new SlidingWindowMemory(20);
memory.add('user', 'Hello!');
memory.add('assistant', 'Hi there!');
const messages = memory.toArray();

// Token-based window
const tokenMemory = new TokenWindowMemory(4000);
tokenMemory.add('user', 'Long message...');

// Persistent memory with file store
const manager = createFileManager('./.ai-memory');
const convId = manager.generateId();

await manager.addMessage(convId, 'user', 'Hello!');
await manager.addMessage(convId, 'assistant', 'Hi!');

// Get messages for API
const formatted = await manager.getFormattedMessages(
  convId,
  'You are a helpful assistant.',
  { limit: 10 }
);
```

## Memory Types

| Type | Use Case |
|------|----------|
| SlidingWindowMemory | Keep last N messages |
| TokenWindowMemory | Stay within token budget |
| MemoryManager | Full conversation state |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
