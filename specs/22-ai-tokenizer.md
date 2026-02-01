# ai-tokenizer

## Purpose
Token counting and management for LLM applications. Accurate token estimation, text truncation, and budget management across providers.

## Usage
```bash
npx ai-tokenizer
npx ai-tokenizer --providers openai,anthropic,llama
```

## What It Generates

### 1. Token Counter
```typescript
// lib/tokenizer/count.ts
import { encoding_for_model, get_encoding, Tiktoken } from 'tiktoken';

// Cache encodings for performance
const encodingCache = new Map<string, Tiktoken>();

function getEncoding(model: string): Tiktoken {
  if (encodingCache.has(model)) {
    return encodingCache.get(model)!;
  }

  try {
    const encoding = encoding_for_model(model as any);
    encodingCache.set(model, encoding);
    return encoding;
  } catch {
    // Fallback to cl100k_base for unknown models
    const encoding = get_encoding('cl100k_base');
    encodingCache.set(model, encoding);
    return encoding;
  }
}

export function countTokens(text: string, model = 'gpt-4'): number {
  const encoding = getEncoding(model);
  return encoding.encode(text).length;
}

export function countMessageTokens(
  messages: Array<{ role: string; content: string }>,
  model = 'gpt-4'
): number {
  const encoding = getEncoding(model);
  
  // OpenAI message format overhead
  // Every message has ~4 tokens overhead
  let tokens = 0;
  
  for (const message of messages) {
    tokens += 4; // message overhead
    tokens += encoding.encode(message.role).length;
    tokens += encoding.encode(message.content).length;
  }
  
  tokens += 2; // priming tokens
  return tokens;
}

export function tokenize(text: string, model = 'gpt-4'): number[] {
  const encoding = getEncoding(model);
  return Array.from(encoding.encode(text));
}

export function detokenize(tokens: number[], model = 'gpt-4'): string {
  const encoding = getEncoding(model);
  return encoding.decode(new Uint32Array(tokens));
}
```

### 2. Provider-Specific Counting
```typescript
// lib/tokenizer/providers.ts
import Anthropic from '@anthropic-ai/sdk';
import { countTokens as countTiktoken } from './count';

// Anthropic token counting
const anthropic = new Anthropic();

export async function countTokensAnthropic(
  messages: Anthropic.MessageParam[],
  model = 'claude-3-sonnet-20240229'
): Promise<number> {
  const response = await anthropic.messages.count_tokens({
    model,
    messages,
  });
  return response.input_tokens;
}

// Model mappings
const MODEL_ENCODINGS: Record<string, string> = {
  // OpenAI
  'gpt-4': 'cl100k_base',
  'gpt-4-turbo': 'cl100k_base',
  'gpt-4-turbo-preview': 'cl100k_base',
  'gpt-3.5-turbo': 'cl100k_base',
  'text-embedding-3-small': 'cl100k_base',
  'text-embedding-3-large': 'cl100k_base',
  
  // Anthropic (approximate with cl100k)
  'claude-3-opus': 'cl100k_base',
  'claude-3-sonnet': 'cl100k_base',
  'claude-3-haiku': 'cl100k_base',
  
  // Open source (approximate)
  'llama-2': 'cl100k_base',
  'mistral': 'cl100k_base',
};

export function getEncodingForModel(model: string): string {
  // Find matching encoding
  for (const [key, encoding] of Object.entries(MODEL_ENCODINGS)) {
    if (model.includes(key)) return encoding;
  }
  return 'cl100k_base'; // default
}

export function countTokensForProvider(
  text: string,
  provider: 'openai' | 'anthropic' | 'llama',
  model?: string
): number {
  // All use similar tokenization, slight variations
  // For production, use provider-specific APIs when available
  return countTiktoken(text, model || 'gpt-4');
}
```

### 3. Text Truncation
```typescript
// lib/tokenizer/truncate.ts
import { countTokens, tokenize, detokenize } from './count';

export interface TruncateOptions {
  maxTokens: number;
  model?: string;
  strategy?: 'end' | 'start' | 'middle';
  ellipsis?: string;
}

export function truncateToTokens(text: string, options: TruncateOptions): string {
  const { maxTokens, model = 'gpt-4', strategy = 'end', ellipsis = '...' } = options;
  
  const tokens = tokenize(text, model);
  if (tokens.length <= maxTokens) return text;

  const ellipsisTokens = tokenize(ellipsis, model);
  const availableTokens = maxTokens - ellipsisTokens.length;

  switch (strategy) {
    case 'end':
      return detokenize(tokens.slice(0, availableTokens), model) + ellipsis;
    
    case 'start':
      return ellipsis + detokenize(tokens.slice(-availableTokens), model);
    
    case 'middle': {
      const halfTokens = Math.floor(availableTokens / 2);
      const start = detokenize(tokens.slice(0, halfTokens), model);
      const end = detokenize(tokens.slice(-halfTokens), model);
      return start + ellipsis + end;
    }
  }
}

export function truncateMessages(
  messages: Array<{ role: string; content: string }>,
  maxTokens: number,
  model = 'gpt-4'
): Array<{ role: string; content: string }> {
  const result: Array<{ role: string; content: string }> = [];
  let totalTokens = 0;

  // Always keep system message
  const systemMessage = messages.find(m => m.role === 'system');
  if (systemMessage) {
    totalTokens += countTokens(systemMessage.content, model) + 4;
    result.push(systemMessage);
  }

  // Add messages from most recent, stop when limit reached
  const nonSystemMessages = messages.filter(m => m.role !== 'system').reverse();
  const toAdd: Array<{ role: string; content: string }> = [];

  for (const message of nonSystemMessages) {
    const messageTokens = countTokens(message.content, model) + 4;
    if (totalTokens + messageTokens > maxTokens) break;
    totalTokens += messageTokens;
    toAdd.unshift(message);
  }

  return [...result, ...toAdd];
}
```

### 4. Token Budget Manager
```typescript
// lib/tokenizer/budget.ts
import { countTokens, countMessageTokens } from './count';

export interface TokenBudget {
  total: number;
  system: number;
  context: number;
  response: number;
}

export interface BudgetAllocation {
  systemTokens: number;
  contextTokens: number;
  responseTokens: number;
  remaining: number;
}

export function allocateBudget(
  totalBudget: number,
  options?: {
    systemRatio?: number;
    contextRatio?: number;
    responseRatio?: number;
    minResponse?: number;
  }
): TokenBudget {
  const {
    systemRatio = 0.1,
    contextRatio = 0.6,
    responseRatio = 0.3,
    minResponse = 500,
  } = options || {};

  const total = Math.floor(totalBudget);
  const system = Math.floor(total * systemRatio);
  const response = Math.max(Math.floor(total * responseRatio), minResponse);
  const context = total - system - response;

  return { total, system, context, response };
}

export class BudgetManager {
  private budget: TokenBudget;
  private used: { system: number; context: number } = { system: 0, context: 0 };
  private model: string;

  constructor(totalBudget: number, model = 'gpt-4') {
    this.budget = allocateBudget(totalBudget);
    this.model = model;
  }

  addSystemPrompt(text: string): boolean {
    const tokens = countTokens(text, this.model);
    if (this.used.system + tokens > this.budget.system) return false;
    this.used.system += tokens;
    return true;
  }

  addContext(text: string): boolean {
    const tokens = countTokens(text, this.model);
    if (this.used.context + tokens > this.budget.context) return false;
    this.used.context += tokens;
    return true;
  }

  getRemainingContext(): number {
    return this.budget.context - this.used.context;
  }

  getMaxResponseTokens(): number {
    return this.budget.response;
  }

  getUsage(): {
    budget: TokenBudget;
    used: { system: number; context: number };
    remaining: { system: number; context: number; response: number };
  } {
    return {
      budget: this.budget,
      used: this.used,
      remaining: {
        system: this.budget.system - this.used.system,
        context: this.budget.context - this.used.context,
        response: this.budget.response,
      },
    };
  }
}
```

### 5. Chunking Utilities
```typescript
// lib/tokenizer/chunk.ts
import { countTokens, tokenize, detokenize } from './count';

export interface ChunkOptions {
  maxTokens: number;
  model?: string;
  overlap?: number;
  separator?: string | RegExp;
}

export function chunkText(text: string, options: ChunkOptions): string[] {
  const { maxTokens, model = 'gpt-4', overlap = 0, separator } = options;
  
  // If separator provided, split by it first
  if (separator) {
    const parts = text.split(separator);
    return chunkParts(parts, maxTokens, model, overlap);
  }

  // Token-based chunking
  const tokens = tokenize(text, model);
  const chunks: string[] = [];
  
  for (let i = 0; i < tokens.length; i += maxTokens - overlap) {
    const chunkTokens = tokens.slice(i, i + maxTokens);
    chunks.push(detokenize(chunkTokens, model));
  }

  return chunks;
}

function chunkParts(
  parts: string[],
  maxTokens: number,
  model: string,
  overlap: number
): string[] {
  const chunks: string[] = [];
  let currentChunk = '';
  let currentTokens = 0;

  for (const part of parts) {
    const partTokens = countTokens(part, model);
    
    if (currentTokens + partTokens > maxTokens && currentChunk) {
      chunks.push(currentChunk.trim());
      // Keep overlap from end of previous chunk
      if (overlap > 0) {
        const overlapText = currentChunk.slice(-overlap * 4); // approximate
        currentChunk = overlapText + part;
        currentTokens = countTokens(currentChunk, model);
      } else {
        currentChunk = part;
        currentTokens = partTokens;
      }
    } else {
      currentChunk += part;
      currentTokens += partTokens;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

// Smart sentence-aware chunking
export function chunkBySentence(text: string, maxTokens: number, model = 'gpt-4'): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  return chunkParts(sentences, maxTokens, model, 0);
}

// Paragraph-aware chunking
export function chunkByParagraph(text: string, maxTokens: number, model = 'gpt-4'): string[] {
  const paragraphs = text.split(/\n\n+/);
  return chunkParts(paragraphs, maxTokens, model, 0);
}
```

### 6. Token Statistics
```typescript
// lib/tokenizer/stats.ts
import { countTokens, tokenize } from './count';

export interface TokenStats {
  totalTokens: number;
  uniqueTokens: number;
  avgTokenLength: number;
  compressionRatio: number;
  estimatedCost: {
    input: number;
    output: number;
  };
}

export function analyzeText(text: string, model = 'gpt-4'): TokenStats {
  const tokens = tokenize(text, model);
  const uniqueTokens = new Set(tokens).size;
  
  // Average characters per token
  const avgTokenLength = text.length / tokens.length;
  
  // Compression ratio (chars to tokens)
  const compressionRatio = tokens.length / text.length;

  return {
    totalTokens: tokens.length,
    uniqueTokens,
    avgTokenLength,
    compressionRatio,
    estimatedCost: {
      input: tokens.length * 0.00001, // $0.01 per 1K (approximate)
      output: 0,
    },
  };
}

export function compareTokenization(
  text: string,
  models: string[]
): Record<string, number> {
  const result: Record<string, number> = {};
  
  for (const model of models) {
    result[model] = countTokens(text, model);
  }
  
  return result;
}
```

## Interactive Prompts
1. Which providers? (multi-select: openai, anthropic, llama)
2. Include budget manager? (y/n)
3. Include chunking utilities? (y/n)
4. Include statistics? (y/n)

## Dependencies
- `tiktoken`

## Output Structure
```
lib/tokenizer/
  count.ts     # Core counting
  providers.ts # Provider-specific
  truncate.ts  # Truncation
  budget.ts    # Budget management
  chunk.ts     # Chunking
  stats.ts     # Statistics
  index.ts     # Exports
```

## Success Message
```
✅ Tokenizer utilities created!

Features:
  ✓ Accurate token counting
  ✓ Multi-provider support
  ✓ Text truncation (end/start/middle)
  ✓ Token budget management
  ✓ Smart chunking (sentence/paragraph)
  ✓ Token statistics

Usage:
  import { countTokens, truncateToTokens, BudgetManager } from '@/lib/tokenizer';

  const tokens = countTokens("Hello world", "gpt-4");
  const truncated = truncateToTokens(longText, { maxTokens: 1000 });
  
  const budget = new BudgetManager(8000);
  budget.addSystemPrompt(systemPrompt);
```
