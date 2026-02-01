# ai-context-window

## Purpose
Manage LLM context windows effectively. Automatic context fitting, priority-based content selection, and context compression strategies.

## Usage
```bash
npx ai-context-window
npx ai-context-window --provider openai --strategy priority
```

## What It Generates

### 1. Context Window Configuration
```typescript
// lib/context/config.ts
export interface ContextWindowConfig {
  maxTokens: number;
  reserveForResponse: number;
  reserveForSystem: number;
}

export const CONTEXT_WINDOWS: Record<string, ContextWindowConfig> = {
  // OpenAI
  'gpt-4-turbo': { maxTokens: 128000, reserveForResponse: 4096, reserveForSystem: 2000 },
  'gpt-4': { maxTokens: 8192, reserveForResponse: 2048, reserveForSystem: 1000 },
  'gpt-4-32k': { maxTokens: 32768, reserveForResponse: 4096, reserveForSystem: 2000 },
  'gpt-3.5-turbo': { maxTokens: 16385, reserveForResponse: 4096, reserveForSystem: 1000 },
  
  // Anthropic
  'claude-3-opus': { maxTokens: 200000, reserveForResponse: 4096, reserveForSystem: 4000 },
  'claude-3-sonnet': { maxTokens: 200000, reserveForResponse: 4096, reserveForSystem: 4000 },
  'claude-3-haiku': { maxTokens: 200000, reserveForResponse: 4096, reserveForSystem: 4000 },
  
  // Google
  'gemini-pro': { maxTokens: 32000, reserveForResponse: 2048, reserveForSystem: 1000 },
  'gemini-1.5-pro': { maxTokens: 1000000, reserveForResponse: 8192, reserveForSystem: 4000 },
  
  // Mistral
  'mistral-large': { maxTokens: 32000, reserveForResponse: 4096, reserveForSystem: 2000 },
};

export function getContextWindow(model: string): ContextWindowConfig {
  // Direct match
  if (CONTEXT_WINDOWS[model]) return CONTEXT_WINDOWS[model];
  
  // Partial match
  for (const [key, config] of Object.entries(CONTEXT_WINDOWS)) {
    if (model.includes(key) || key.includes(model)) return config;
  }
  
  // Default conservative estimate
  return { maxTokens: 8192, reserveForResponse: 2048, reserveForSystem: 1000 };
}

export function getAvailableContextTokens(model: string): number {
  const config = getContextWindow(model);
  return config.maxTokens - config.reserveForResponse - config.reserveForSystem;
}
```

### 2. Context Manager
```typescript
// lib/context/manager.ts
import { getContextWindow, getAvailableContextTokens } from './config';
import { countTokens } from '@/lib/tokenizer';

export interface ContextItem {
  id: string;
  content: string;
  tokens?: number;
  priority: number; // Higher = more important
  required?: boolean; // Must be included
  metadata?: Record<string, any>;
}

export interface ContextBuild {
  items: ContextItem[];
  totalTokens: number;
  availableTokens: number;
  included: string[];
  excluded: string[];
}

export class ContextManager {
  private model: string;
  private systemPrompt: string = '';
  private items: Map<string, ContextItem> = new Map();

  constructor(model: string) {
    this.model = model;
  }

  setSystemPrompt(prompt: string): void {
    this.systemPrompt = prompt;
  }

  addItem(item: Omit<ContextItem, 'tokens'>): void {
    const tokens = countTokens(item.content, this.model);
    this.items.set(item.id, { ...item, tokens });
  }

  removeItem(id: string): void {
    this.items.delete(id);
  }

  updatePriority(id: string, priority: number): void {
    const item = this.items.get(id);
    if (item) {
      item.priority = priority;
    }
  }

  build(): ContextBuild {
    const config = getContextWindow(this.model);
    const systemTokens = countTokens(this.systemPrompt, this.model);
    let availableTokens = config.maxTokens - config.reserveForResponse - systemTokens;

    const included: ContextItem[] = [];
    const excluded: string[] = [];
    let totalTokens = systemTokens;

    // Sort by priority (required first, then by priority score)
    const sortedItems = Array.from(this.items.values()).sort((a, b) => {
      if (a.required && !b.required) return -1;
      if (!a.required && b.required) return 1;
      return b.priority - a.priority;
    });

    for (const item of sortedItems) {
      if (item.tokens! <= availableTokens) {
        included.push(item);
        totalTokens += item.tokens!;
        availableTokens -= item.tokens!;
      } else if (item.required) {
        throw new Error(`Required item "${item.id}" exceeds available context`);
      } else {
        excluded.push(item.id);
      }
    }

    return {
      items: included,
      totalTokens,
      availableTokens,
      included: included.map(i => i.id),
      excluded,
    };
  }

  buildMessages(): Array<{ role: string; content: string }> {
    const { items } = this.build();
    
    const messages: Array<{ role: string; content: string }> = [];
    
    if (this.systemPrompt) {
      messages.push({ role: 'system', content: this.systemPrompt });
    }
    
    // Combine context items
    const context = items.map(i => i.content).join('\n\n');
    if (context) {
      messages.push({ role: 'system', content: `Context:\n${context}` });
    }
    
    return messages;
  }
}
```

### 3. Context Compression
```typescript
// lib/context/compress.ts
import { countTokens } from '@/lib/tokenizer';

export interface CompressionOptions {
  targetTokens: number;
  model: string;
  strategy: 'summarize' | 'extract' | 'truncate';
}

// LLM-based summarization
export async function summarizeContext(
  content: string,
  options: CompressionOptions
): Promise<string> {
  const currentTokens = countTokens(content, options.model);
  
  if (currentTokens <= options.targetTokens) {
    return content;
  }
  
  const compressionRatio = options.targetTokens / currentTokens;
  
  // Use LLM to summarize
  const response = await llm.chat({
    messages: [{
      role: 'user',
      content: `Summarize the following content to approximately ${Math.floor(compressionRatio * 100)}% of its length while preserving key information:

${content}

Summarized version:`,
    }],
  });
  
  return response;
}

// Extract key information
export async function extractKeyInfo(
  content: string,
  options: CompressionOptions
): Promise<string> {
  const response = await llm.chat({
    messages: [{
      role: 'user',
      content: `Extract the most important information from the following content. Keep only essential facts, names, dates, and key points:

${content}

Key information:`,
    }],
  });
  
  return response;
}

// Smart truncation (sentence-aware)
export function smartTruncate(
  content: string,
  targetTokens: number,
  model: string
): string {
  const sentences = content.match(/[^.!?]+[.!?]+/g) || [content];
  let result = '';
  let tokens = 0;
  
  for (const sentence of sentences) {
    const sentenceTokens = countTokens(sentence, model);
    if (tokens + sentenceTokens > targetTokens) break;
    result += sentence;
    tokens += sentenceTokens;
  }
  
  return result || sentences[0]; // At least return first sentence
}

// Compress with fallback strategies
export async function compressContext(
  content: string,
  options: CompressionOptions
): Promise<string> {
  switch (options.strategy) {
    case 'summarize':
      return summarizeContext(content, options);
    case 'extract':
      return extractKeyInfo(content, options);
    case 'truncate':
      return smartTruncate(content, options.targetTokens, options.model);
    default:
      return smartTruncate(content, options.targetTokens, options.model);
  }
}
```

### 4. Sliding Window
```typescript
// lib/context/sliding-window.ts
import { countTokens } from '@/lib/tokenizer';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  tokens?: number;
}

export class SlidingWindow {
  private messages: Message[] = [];
  private model: string;
  private maxTokens: number;
  private systemPrompt?: Message;

  constructor(model: string, maxTokens: number) {
    this.model = model;
    this.maxTokens = maxTokens;
  }

  setSystemPrompt(content: string): void {
    this.systemPrompt = {
      role: 'system',
      content,
      tokens: countTokens(content, this.model),
    };
  }

  addMessage(message: Omit<Message, 'tokens'>): void {
    const tokens = countTokens(message.content, this.model);
    this.messages.push({ ...message, tokens });
    this.trim();
  }

  private trim(): void {
    let totalTokens = this.systemPrompt?.tokens || 0;
    totalTokens += this.messages.reduce((sum, m) => sum + (m.tokens || 0), 0);

    // Remove oldest messages until we fit
    while (totalTokens > this.maxTokens && this.messages.length > 1) {
      const removed = this.messages.shift();
      totalTokens -= removed?.tokens || 0;
    }
  }

  getMessages(): Message[] {
    const result: Message[] = [];
    
    if (this.systemPrompt) {
      result.push(this.systemPrompt);
    }
    
    result.push(...this.messages);
    return result;
  }

  getTotalTokens(): number {
    let total = this.systemPrompt?.tokens || 0;
    total += this.messages.reduce((sum, m) => sum + (m.tokens || 0), 0);
    return total;
  }

  clear(): void {
    this.messages = [];
  }
}
```

### 5. Context Chunking for Long Documents
```typescript
// lib/context/chunking.ts
import { countTokens } from '@/lib/tokenizer';
import { getAvailableContextTokens } from './config';

export interface Chunk {
  id: string;
  content: string;
  tokens: number;
  index: number;
  metadata?: {
    source?: string;
    section?: string;
  };
}

export interface ChunkingOptions {
  model: string;
  chunkSize?: number; // Tokens per chunk
  overlap?: number; // Token overlap between chunks
  separator?: string;
}

export function chunkDocument(
  content: string,
  options: ChunkingOptions
): Chunk[] {
  const {
    model,
    chunkSize = Math.floor(getAvailableContextTokens(model) * 0.8),
    overlap = 100,
    separator,
  } = options;

  const chunks: Chunk[] = [];
  
  if (separator) {
    // Split by separator (e.g., paragraphs, sections)
    const parts = content.split(separator);
    let currentChunk = '';
    let currentTokens = 0;
    
    for (const part of parts) {
      const partTokens = countTokens(part, model);
      
      if (currentTokens + partTokens > chunkSize && currentChunk) {
        chunks.push({
          id: `chunk-${chunks.length}`,
          content: currentChunk.trim(),
          tokens: currentTokens,
          index: chunks.length,
        });
        
        // Start new chunk with overlap
        const overlapContent = currentChunk.slice(-overlap * 4); // Approximate
        currentChunk = overlapContent + separator + part;
        currentTokens = countTokens(currentChunk, model);
      } else {
        currentChunk += separator + part;
        currentTokens += partTokens;
      }
    }
    
    if (currentChunk.trim()) {
      chunks.push({
        id: `chunk-${chunks.length}`,
        content: currentChunk.trim(),
        tokens: countTokens(currentChunk, model),
        index: chunks.length,
      });
    }
  } else {
    // Character-based chunking
    const charsPerToken = 4; // Approximate
    const chunkChars = chunkSize * charsPerToken;
    const overlapChars = overlap * charsPerToken;
    
    for (let i = 0; i < content.length; i += chunkChars - overlapChars) {
      const chunkContent = content.slice(i, i + chunkChars);
      chunks.push({
        id: `chunk-${chunks.length}`,
        content: chunkContent,
        tokens: countTokens(chunkContent, model),
        index: chunks.length,
      });
    }
  }
  
  return chunks;
}

// Process document in chunks with map-reduce
export async function processLongDocument<T>(
  content: string,
  options: ChunkingOptions,
  processChunk: (chunk: Chunk) => Promise<T>,
  combineResults: (results: T[]) => Promise<T>
): Promise<T> {
  const chunks = chunkDocument(content, options);
  const results = await Promise.all(chunks.map(processChunk));
  return combineResults(results);
}
```

### 6. Context Utilities
```typescript
// lib/context/utils.ts
import { countTokens } from '@/lib/tokenizer';

// Check if content fits in context
export function fitsInContext(
  content: string,
  model: string,
  reservedTokens = 0
): boolean {
  const available = getAvailableContextTokens(model) - reservedTokens;
  return countTokens(content, model) <= available;
}

// Calculate fill percentage
export function getContextFillPercent(
  content: string,
  model: string
): number {
  const used = countTokens(content, model);
  const available = getAvailableContextTokens(model);
  return (used / available) * 100;
}

// Get optimal chunk count for document
export function getOptimalChunkCount(
  content: string,
  model: string,
  targetFillPercent = 80
): number {
  const totalTokens = countTokens(content, model);
  const available = getAvailableContextTokens(model);
  const targetTokensPerChunk = available * (targetFillPercent / 100);
  return Math.ceil(totalTokens / targetTokensPerChunk);
}

// Format context for display
export function formatContextUsage(
  usedTokens: number,
  model: string
): string {
  const config = getContextWindow(model);
  const available = config.maxTokens - config.reserveForResponse;
  const percent = (usedTokens / available) * 100;
  
  return `${usedTokens.toLocaleString()} / ${available.toLocaleString()} tokens (${percent.toFixed(1)}%)`;
}
```

## Interactive Prompts
1. Which providers? (multi-select: openai, anthropic, google)
2. Include compression strategies? (y/n)
3. Include chunking utilities? (y/n)
4. Include sliding window? (y/n)

## Dependencies
- `@/lib/tokenizer` (from ai-tokenizer)

## Output Structure
```
lib/context/
  config.ts       # Window configurations
  manager.ts      # Context manager
  compress.ts     # Compression strategies
  sliding-window.ts # Sliding window
  chunking.ts     # Document chunking
  utils.ts        # Utilities
  index.ts        # Exports
```

## Success Message
```
✅ Context window management created!

Features:
  ✓ Model-specific context windows
  ✓ Priority-based content selection
  ✓ Compression (summarize/extract/truncate)
  ✓ Sliding window for conversations
  ✓ Long document chunking
  ✓ Map-reduce processing

Usage:
  import { ContextManager, SlidingWindow, chunkDocument } from '@/lib/context';

  const ctx = new ContextManager('gpt-4-turbo');
  ctx.setSystemPrompt('You are helpful...');
  ctx.addItem({ id: 'doc1', content: longDoc, priority: 10 });
  
  const { items, excluded } = ctx.build();
```
