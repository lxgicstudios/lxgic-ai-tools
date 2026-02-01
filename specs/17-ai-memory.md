# ai-memory

## Purpose
Implement conversation memory and context management for AI applications. Supports sliding window, summary, vector-based, and hybrid memory strategies.

## Usage
```bash
npx ai-memory
npx ai-memory --strategy vector --provider redis
npx ai-memory --strategy hybrid
```

## Memory Strategies
- **Buffer** - Keep all messages (simple but grows unbounded)
- **Window** - Keep last N messages
- **Summary** - Summarize old messages to save tokens
- **Vector** - Store in vector DB, retrieve relevant context
- **Hybrid** - Combine window + vector for best of both

## What It Generates

### 1. Memory Interface
```typescript
// lib/memory/types.ts
export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
  metadata?: Record<string, any>;
}

export interface Memory {
  add(message: Message): Promise<void>;
  getContext(query?: string): Promise<Message[]>;
  clear(): Promise<void>;
  getTokenCount(): Promise<number>;
}

export interface MemoryConfig {
  maxTokens?: number;
  maxMessages?: number;
  sessionId?: string;
}
```

### 2. Buffer Memory
```typescript
// lib/memory/buffer.ts
import { Memory, Message, MemoryConfig } from './types';
import { countTokens } from './utils';

export class BufferMemory implements Memory {
  private messages: Message[] = [];
  private config: MemoryConfig;

  constructor(config: MemoryConfig = {}) {
    this.config = config;
  }

  async add(message: Message): Promise<void> {
    this.messages.push({
      ...message,
      timestamp: message.timestamp || new Date(),
    });
  }

  async getContext(): Promise<Message[]> {
    return [...this.messages];
  }

  async clear(): Promise<void> {
    this.messages = [];
  }

  async getTokenCount(): Promise<number> {
    return countTokens(this.messages.map(m => m.content).join('\n'));
  }
}
```

### 3. Window Memory
```typescript
// lib/memory/window.ts
import { Memory, Message, MemoryConfig } from './types';

export class WindowMemory implements Memory {
  private messages: Message[] = [];
  private windowSize: number;

  constructor(config: MemoryConfig & { windowSize?: number } = {}) {
    this.windowSize = config.windowSize || 10;
  }

  async add(message: Message): Promise<void> {
    this.messages.push(message);
    
    // Trim to window size
    if (this.messages.length > this.windowSize) {
      this.messages = this.messages.slice(-this.windowSize);
    }
  }

  async getContext(): Promise<Message[]> {
    return [...this.messages];
  }

  async clear(): Promise<void> {
    this.messages = [];
  }

  async getTokenCount(): Promise<number> {
    return countTokens(this.messages.map(m => m.content).join('\n'));
  }
}
```

### 4. Summary Memory
```typescript
// lib/memory/summary.ts
import { Memory, Message, MemoryConfig } from './types';
import { summarizeMessages } from './utils';

export class SummaryMemory implements Memory {
  private summary: string = '';
  private recentMessages: Message[] = [];
  private recentWindowSize: number;
  private summarizeThreshold: number;

  constructor(config: MemoryConfig & {
    recentWindowSize?: number;
    summarizeThreshold?: number;
  } = {}) {
    this.recentWindowSize = config.recentWindowSize || 5;
    this.summarizeThreshold = config.summarizeThreshold || 10;
  }

  async add(message: Message): Promise<void> {
    this.recentMessages.push(message);
    
    // Summarize when threshold reached
    if (this.recentMessages.length > this.summarizeThreshold) {
      const toSummarize = this.recentMessages.slice(0, -this.recentWindowSize);
      const newSummary = await summarizeMessages(toSummarize, this.summary);
      
      this.summary = newSummary;
      this.recentMessages = this.recentMessages.slice(-this.recentWindowSize);
    }
  }

  async getContext(): Promise<Message[]> {
    const context: Message[] = [];
    
    if (this.summary) {
      context.push({
        role: 'system',
        content: `Previous conversation summary:\n${this.summary}`,
      });
    }
    
    context.push(...this.recentMessages);
    return context;
  }

  async clear(): Promise<void> {
    this.summary = '';
    this.recentMessages = [];
  }

  async getTokenCount(): Promise<number> {
    const content = this.summary + this.recentMessages.map(m => m.content).join('\n');
    return countTokens(content);
  }
}
```

### 5. Vector Memory
```typescript
// lib/memory/vector.ts
import { Memory, Message, MemoryConfig } from './types';
import { generateEmbedding, vectorStore } from './utils';

export class VectorMemory implements Memory {
  private sessionId: string;
  private topK: number;

  constructor(config: MemoryConfig & { topK?: number } = {}) {
    this.sessionId = config.sessionId || 'default';
    this.topK = config.topK || 5;
  }

  async add(message: Message): Promise<void> {
    const embedding = await generateEmbedding(message.content);
    
    await vectorStore.upsert({
      id: `${this.sessionId}-${Date.now()}`,
      values: embedding,
      metadata: {
        sessionId: this.sessionId,
        role: message.role,
        content: message.content,
        timestamp: message.timestamp?.toISOString() || new Date().toISOString(),
        ...message.metadata,
      },
    });
  }

  async getContext(query?: string): Promise<Message[]> {
    if (!query) {
      // Return most recent messages
      const results = await vectorStore.query({
        filter: { sessionId: this.sessionId },
        topK: this.topK,
      });
      
      return results.map(r => ({
        role: r.metadata.role as 'user' | 'assistant',
        content: r.metadata.content,
        timestamp: new Date(r.metadata.timestamp),
      }));
    }
    
    // Semantic search for relevant context
    const queryEmbedding = await generateEmbedding(query);
    const results = await vectorStore.query({
      vector: queryEmbedding,
      filter: { sessionId: this.sessionId },
      topK: this.topK,
    });
    
    return results.map(r => ({
      role: r.metadata.role as 'user' | 'assistant',
      content: r.metadata.content,
      timestamp: new Date(r.metadata.timestamp),
      metadata: { score: r.score },
    }));
  }

  async clear(): Promise<void> {
    await vectorStore.deleteByFilter({ sessionId: this.sessionId });
  }

  async getTokenCount(): Promise<number> {
    const context = await this.getContext();
    return countTokens(context.map(m => m.content).join('\n'));
  }
}
```

### 6. Hybrid Memory
```typescript
// lib/memory/hybrid.ts
import { Memory, Message, MemoryConfig } from './types';
import { WindowMemory } from './window';
import { VectorMemory } from './vector';

export class HybridMemory implements Memory {
  private windowMemory: WindowMemory;
  private vectorMemory: VectorMemory;
  private config: MemoryConfig;

  constructor(config: MemoryConfig & {
    windowSize?: number;
    vectorTopK?: number;
  } = {}) {
    this.config = config;
    this.windowMemory = new WindowMemory({ windowSize: config.windowSize || 5 });
    this.vectorMemory = new VectorMemory({
      sessionId: config.sessionId,
      topK: config.vectorTopK || 3,
    });
  }

  async add(message: Message): Promise<void> {
    await Promise.all([
      this.windowMemory.add(message),
      this.vectorMemory.add(message),
    ]);
  }

  async getContext(query?: string): Promise<Message[]> {
    // Get recent messages from window
    const recentMessages = await this.windowMemory.getContext();
    
    // Get relevant past context from vector store
    const relevantContext = query
      ? await this.vectorMemory.getContext(query)
      : [];
    
    // Deduplicate and combine
    const recentIds = new Set(recentMessages.map(m => m.content));
    const uniqueContext = relevantContext.filter(m => !recentIds.has(m.content));
    
    // Return relevant context first, then recent
    return [
      ...(uniqueContext.length > 0 ? [{
        role: 'system' as const,
        content: `Relevant context from earlier:\n${uniqueContext.map(m => `${m.role}: ${m.content}`).join('\n')}`,
      }] : []),
      ...recentMessages,
    ];
  }

  async clear(): Promise<void> {
    await Promise.all([
      this.windowMemory.clear(),
      this.vectorMemory.clear(),
    ]);
  }

  async getTokenCount(): Promise<number> {
    const context = await this.getContext();
    return countTokens(context.map(m => m.content).join('\n'));
  }
}
```

### 7. Persistent Memory (Redis)
```typescript
// lib/memory/redis.ts
import { Redis } from 'ioredis';
import { Memory, Message, MemoryConfig } from './types';

export class RedisMemory implements Memory {
  private redis: Redis;
  private sessionId: string;
  private ttl: number;

  constructor(config: MemoryConfig & { ttl?: number } = {}) {
    this.redis = new Redis(process.env.REDIS_URL);
    this.sessionId = config.sessionId || 'default';
    this.ttl = config.ttl || 60 * 60 * 24; // 24 hours default
  }

  private get key() {
    return `memory:${this.sessionId}`;
  }

  async add(message: Message): Promise<void> {
    const msg = { ...message, timestamp: new Date().toISOString() };
    await this.redis.rpush(this.key, JSON.stringify(msg));
    await this.redis.expire(this.key, this.ttl);
  }

  async getContext(): Promise<Message[]> {
    const messages = await this.redis.lrange(this.key, 0, -1);
    return messages.map(m => {
      const parsed = JSON.parse(m);
      return { ...parsed, timestamp: new Date(parsed.timestamp) };
    });
  }

  async clear(): Promise<void> {
    await this.redis.del(this.key);
  }

  async getTokenCount(): Promise<number> {
    const context = await this.getContext();
    return countTokens(context.map(m => m.content).join('\n'));
  }
}
```

### 8. Memory Factory
```typescript
// lib/memory/index.ts
import { Memory, MemoryConfig } from './types';
import { BufferMemory } from './buffer';
import { WindowMemory } from './window';
import { SummaryMemory } from './summary';
import { VectorMemory } from './vector';
import { HybridMemory } from './hybrid';
import { RedisMemory } from './redis';

export type MemoryStrategy = 'buffer' | 'window' | 'summary' | 'vector' | 'hybrid' | 'redis';

export function createMemory(
  strategy: MemoryStrategy,
  config?: MemoryConfig
): Memory {
  switch (strategy) {
    case 'buffer':
      return new BufferMemory(config);
    case 'window':
      return new WindowMemory(config);
    case 'summary':
      return new SummaryMemory(config);
    case 'vector':
      return new VectorMemory(config);
    case 'hybrid':
      return new HybridMemory(config);
    case 'redis':
      return new RedisMemory(config);
    default:
      throw new Error(`Unknown memory strategy: ${strategy}`);
  }
}

// Export types and classes
export * from './types';
export { BufferMemory, WindowMemory, SummaryMemory, VectorMemory, HybridMemory, RedisMemory };
```

### 9. Integration with Chat
```typescript
// lib/memory/chat-with-memory.ts
import { Memory } from './types';
import { chat as llmChat } from '@/lib/openai'; // or anthropic

export async function chatWithMemory(
  memory: Memory,
  userMessage: string,
  options?: { systemPrompt?: string }
): Promise<string> {
  // Add user message to memory
  await memory.add({ role: 'user', content: userMessage });
  
  // Get context (pass query for vector/hybrid memory)
  const context = await memory.getContext(userMessage);
  
  // Build messages array
  const messages = [];
  if (options?.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push(...context);
  
  // Get response
  const response = await llmChat(messages);
  
  // Add assistant response to memory
  await memory.add({ role: 'assistant', content: response });
  
  return response;
}
```

## Interactive Prompts
1. Which memory strategy? (buffer/window/summary/vector/hybrid)
2. Persistence layer? (in-memory/redis/database)
3. Include vector memory? (y/n)
4. Session management? (y/n)

## Dependencies
- `tiktoken` (token counting)
- `ioredis` (if Redis)
- Vector store client (if vector memory)
- LLM client (for summary memory)

## Output Structure
```
lib/memory/
  types.ts    # Interfaces
  utils.ts    # Token counting, embeddings
  buffer.ts   # Buffer memory
  window.ts   # Window memory
  summary.ts  # Summary memory
  vector.ts   # Vector memory
  hybrid.ts   # Hybrid memory
  redis.ts    # Redis persistence
  chat-with-memory.ts
  index.ts    # Factory + exports
```

## Success Message
```
✅ Memory system created!

Strategies:
  ✓ Buffer (simple, unlimited)
  ✓ Window (last N messages)
  ✓ Summary (LLM-compressed)
  ✓ Vector (semantic retrieval)
  ✓ Hybrid (window + vector)
  ✓ Redis (persistent)

Usage:
  import { createMemory, chatWithMemory } from '@/lib/memory';
  
  const memory = createMemory('hybrid', { sessionId: 'user-123' });
  const response = await chatWithMemory(memory, "Hello!");
```
