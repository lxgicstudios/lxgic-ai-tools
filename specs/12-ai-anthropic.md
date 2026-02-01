# ai-anthropic

## Purpose
Set up Anthropic Claude integration with typed client, streaming, tool use, vision, and long-context handling.

## Usage
```bash
npx ai-anthropic
npx ai-anthropic --features streaming,tools,vision
```

## What It Generates

### 1. Typed Client
```typescript
// lib/anthropic/client.ts
import Anthropic from '@anthropic-ai/sdk';

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export type ClaudeModel =
  | 'claude-3-opus-20240229'
  | 'claude-3-sonnet-20240229'
  | 'claude-3-haiku-20240307'
  | 'claude-3-5-sonnet-20241022';

export const MODELS = {
  opus: 'claude-3-opus-20240229' as ClaudeModel,
  sonnet: 'claude-3-5-sonnet-20241022' as ClaudeModel,
  haiku: 'claude-3-haiku-20240307' as ClaudeModel,
  default: 'claude-3-5-sonnet-20241022' as ClaudeModel,
} as const;

// Context window sizes
export const CONTEXT_WINDOWS: Record<ClaudeModel, number> = {
  'claude-3-opus-20240229': 200000,
  'claude-3-sonnet-20240229': 200000,
  'claude-3-haiku-20240307': 200000,
  'claude-3-5-sonnet-20241022': 200000,
};
```

### 2. Chat Helper
```typescript
// lib/anthropic/chat.ts
import { anthropic, ClaudeModel, MODELS } from './client';

export interface ChatOptions {
  model?: ClaudeModel;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  stopSequences?: string[];
}

export async function chat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const {
    model = MODELS.default,
    maxTokens = 4096,
    temperature = 0.7,
    systemPrompt,
    stopSequences,
  } = options;

  const response = await anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    temperature,
    ...(systemPrompt && { system: systemPrompt }),
    ...(stopSequences && { stop_sequences: stopSequences }),
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock?.text || '';
}

// Multi-turn conversation
export async function conversation(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  options: ChatOptions = {}
): Promise<string> {
  const response = await anthropic.messages.create({
    model: options.model || MODELS.default,
    max_tokens: options.maxTokens || 4096,
    ...(options.systemPrompt && { system: options.systemPrompt }),
    messages,
  });

  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock?.text || '';
}
```

### 3. Streaming
```typescript
// lib/anthropic/stream.ts
import { anthropic, MODELS, ChatOptions } from './client';

export async function* streamChat(
  prompt: string,
  options: ChatOptions = {}
): AsyncGenerator<string> {
  const stream = await anthropic.messages.stream({
    model: options.model || MODELS.default,
    max_tokens: options.maxTokens || 4096,
    ...(options.systemPrompt && { system: options.systemPrompt }),
    messages: [{ role: 'user', content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text;
    }
  }
}

// With full response metadata
export async function streamChatWithMeta(
  prompt: string,
  options: ChatOptions = {}
): Promise<{ text: string; usage: { input: number; output: number } }> {
  let text = '';
  let usage = { input: 0, output: 0 };

  const stream = await anthropic.messages.stream({
    model: options.model || MODELS.default,
    max_tokens: options.maxTokens || 4096,
    messages: [{ role: 'user', content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      text += event.delta.text;
    }
    if (event.type === 'message_delta' && event.usage) {
      usage.output = event.usage.output_tokens;
    }
    if (event.type === 'message_start' && event.message.usage) {
      usage.input = event.message.usage.input_tokens;
    }
  }

  return { text, usage };
}
```

### 4. Tool Use
```typescript
// lib/anthropic/tools.ts
import { anthropic, MODELS, ChatOptions } from './client';

export interface Tool {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
  handler: (input: any) => Promise<string>;
}

export async function chatWithTools(
  prompt: string,
  tools: Tool[],
  options: ChatOptions = {}
): Promise<string> {
  const toolDefinitions = tools.map(({ name, description, input_schema }) => ({
    name,
    description,
    input_schema,
  }));

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: prompt }];

  while (true) {
    const response = await anthropic.messages.create({
      model: options.model || MODELS.default,
      max_tokens: options.maxTokens || 4096,
      tools: toolDefinitions,
      messages,
    });

    // Check if we have a final text response
    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find(b => b.type === 'text');
      return textBlock?.text || '';
    }

    // Handle tool use
    if (response.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      
      for (const block of response.content) {
        if (block.type === 'tool_use') {
          const tool = tools.find(t => t.name === block.name);
          if (!tool) throw new Error(`Unknown tool: ${block.name}`);
          
          const result = await tool.handler(block.input);
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      messages.push({ role: 'user', content: toolResults });
    }
  }
}
```

### 5. Vision
```typescript
// lib/anthropic/vision.ts
import { anthropic, MODELS, ChatOptions } from './client';

export async function analyzeImage(
  imageSource: { url: string } | { base64: string; mediaType: string },
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  let imageContent: Anthropic.ImageBlockParam;

  if ('url' in imageSource) {
    // Fetch and convert to base64
    const response = await fetch(imageSource.url);
    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    
    imageContent = {
      type: 'image',
      source: {
        type: 'base64',
        media_type: contentType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
        data: base64,
      },
    };
  } else {
    imageContent = {
      type: 'image',
      source: {
        type: 'base64',
        media_type: imageSource.mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
        data: imageSource.base64,
      },
    };
  }

  const response = await anthropic.messages.create({
    model: options.model || MODELS.default,
    max_tokens: options.maxTokens || 4096,
    messages: [
      {
        role: 'user',
        content: [
          imageContent,
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  const textBlock = response.content.find(b => b.type === 'text');
  return textBlock?.text || '';
}

// Multiple images
export async function analyzeImages(
  images: Array<{ url?: string; base64?: string; mediaType?: string }>,
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  // Implementation for multiple images
}
```

### 6. Long Context Handling
```typescript
// lib/anthropic/context.ts
import { CONTEXT_WINDOWS, ClaudeModel, MODELS } from './client';

// Rough token estimation (Claude uses ~4 chars per token for English)
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function canFitInContext(
  text: string,
  model: ClaudeModel = MODELS.default,
  reserveForResponse = 4096
): boolean {
  const tokens = estimateTokens(text);
  const maxContext = CONTEXT_WINDOWS[model];
  return tokens + reserveForResponse <= maxContext;
}

export function truncateToFit(
  text: string,
  model: ClaudeModel = MODELS.default,
  reserveForResponse = 4096
): string {
  const maxTokens = CONTEXT_WINDOWS[model] - reserveForResponse;
  const maxChars = maxTokens * 4;
  
  if (text.length <= maxChars) return text;
  
  // Truncate with indicator
  return text.slice(0, maxChars - 50) + '\n\n[Content truncated...]';
}

// Chunk large documents
export function chunkDocument(
  text: string,
  maxTokensPerChunk = 50000,
  overlap = 500
): string[] {
  const maxChars = maxTokensPerChunk * 4;
  const overlapChars = overlap * 4;
  const chunks: string[] = [];
  
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + maxChars, text.length);
    chunks.push(text.slice(start, end));
    start = end - overlapChars;
  }
  
  return chunks;
}
```

### 7. Prompt Caching
```typescript
// lib/anthropic/cache.ts
import { anthropic, MODELS, ChatOptions } from './client';

// Use system prompt caching for repeated contexts
export async function chatWithCachedContext(
  prompt: string,
  context: string,
  options: ChatOptions = {}
): Promise<string> {
  const response = await anthropic.messages.create({
    model: options.model || MODELS.default,
    max_tokens: options.maxTokens || 4096,
    system: [
      {
        type: 'text',
        text: context,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find(b => b.type === 'text');
  return textBlock?.text || '';
}
```

## Interactive Prompts
1. Which features? (multi-select: streaming, tools, vision)
2. Include long-context utilities? (y/n)
3. Include prompt caching? (y/n)
4. TypeScript or JavaScript?

## Dependencies
- `@anthropic-ai/sdk`

## Output Structure
```
lib/anthropic/
  client.ts    # Base client
  chat.ts      # Chat helpers
  stream.ts    # Streaming
  tools.ts     # Tool use
  vision.ts    # Vision API
  context.ts   # Long context
  cache.ts     # Prompt caching
  index.ts     # Unified export
```

## Success Message
```
✅ Anthropic Claude integration ready!

Features:
  ✓ Typed client (Opus, Sonnet, Haiku)
  ✓ Streaming support
  ✓ Tool use
  ✓ Vision API
  ✓ Long context utilities
  ✓ Prompt caching

Usage:
  import { chat, streamChat, chatWithTools } from '@/lib/anthropic';
  
  const response = await chat("Explain quantum computing");
  
  for await (const chunk of streamChat("Tell me a story")) {
    process.stdout.write(chunk);
  }

Set ANTHROPIC_API_KEY in your .env file.
```
