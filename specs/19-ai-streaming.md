# ai-streaming

## Purpose
Set up Server-Sent Events (SSE) streaming for AI responses. Framework-agnostic utilities for streaming LLM outputs to clients.

## Usage
```bash
npx ai-streaming
npx ai-streaming --framework nextjs
npx ai-streaming --framework express --provider openai
```

## What It Generates

### 1. Stream Utilities
```typescript
// lib/streaming/utils.ts
export function createSSEStream() {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array>;

  const stream = new ReadableStream({
    start(c) {
      controller = c;
    },
  });

  return {
    stream,
    write(data: string) {
      controller.enqueue(encoder.encode(`data: ${data}\n\n`));
    },
    writeJSON(data: any) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
    },
    close() {
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
    error(err: Error) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: err.message })}\n\n`));
      controller.close();
    },
  };
}

export function sseHeaders(): HeadersInit {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  };
}
```

### 2. OpenAI Streaming
```typescript
// lib/streaming/openai.ts
import OpenAI from 'openai';
import { createSSEStream, sseHeaders } from './utils';

const openai = new OpenAI();

export async function streamOpenAI(
  messages: OpenAI.ChatCompletionMessageParam[],
  options?: { model?: string; temperature?: number }
): Promise<Response> {
  const { stream, write, close, error } = createSSEStream();

  (async () => {
    try {
      const response = await openai.chat.completions.create({
        model: options?.model || 'gpt-4-turbo-preview',
        messages,
        stream: true,
      });

      for await (const chunk of response) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          write(content);
        }
      }
      close();
    } catch (e) {
      error(e instanceof Error ? e : new Error('Stream failed'));
    }
  })();

  return new Response(stream, { headers: sseHeaders() });
}
```

### 3. Anthropic Streaming
```typescript
// lib/streaming/anthropic.ts
import Anthropic from '@anthropic-ai/sdk';
import { createSSEStream, sseHeaders } from './utils';

const anthropic = new Anthropic();

export async function streamAnthropic(
  messages: Anthropic.MessageParam[],
  options?: { model?: string; system?: string }
): Promise<Response> {
  const { stream, write, close, error } = createSSEStream();

  (async () => {
    try {
      const response = await anthropic.messages.stream({
        model: options?.model || 'claude-3-sonnet-20240229',
        max_tokens: 4096,
        system: options?.system,
        messages,
      });

      for await (const event of response) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          write(event.delta.text);
        }
      }
      close();
    } catch (e) {
      error(e instanceof Error ? e : new Error('Stream failed'));
    }
  })();

  return new Response(stream, { headers: sseHeaders() });
}
```

### 4. Next.js API Route
```typescript
// app/api/stream/route.ts
import { streamOpenAI } from '@/lib/streaming/openai';

export const runtime = 'edge'; // Optional: use edge runtime

export async function POST(req: Request) {
  const { messages, model } = await req.json();
  return streamOpenAI(messages, { model });
}
```

### 5. Express Middleware
```typescript
// lib/streaming/express.ts
import { Request, Response } from 'express';
import OpenAI from 'openai';

const openai = new OpenAI();

export function streamMiddleware() {
  return async (req: Request, res: Response) => {
    const { messages, model } = req.body;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const response = await openai.chat.completions.create({
        model: model || 'gpt-4-turbo-preview',
        messages,
        stream: true,
      });

      for await (const chunk of response) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${content}\n\n`);
        }
      }
      
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      res.write(`data: ${JSON.stringify({ error: 'Stream failed' })}\n\n`);
      res.end();
    }
  };
}
```

### 6. Client-Side Consumer
```typescript
// lib/streaming/client.ts
export interface StreamOptions {
  onChunk?: (chunk: string) => void;
  onComplete?: (fullText: string) => void;
  onError?: (error: Error) => void;
}

export async function consumeStream(
  response: Response,
  options: StreamOptions = {}
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let fullText = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;
          
          try {
            // Check if it's JSON (error or structured data)
            const parsed = JSON.parse(data);
            if (parsed.error) {
              options.onError?.(new Error(parsed.error));
              return fullText;
            }
          } catch {
            // Plain text chunk
            fullText += data;
            options.onChunk?.(data);
          }
        }
      }
    }

    options.onComplete?.(fullText);
    return fullText;
  } catch (error) {
    options.onError?.(error instanceof Error ? error : new Error('Stream failed'));
    throw error;
  }
}

// React hook version
export function useStream() {
  const [content, setContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const stream = useCallback(async (url: string, body: any) => {
    setContent('');
    setIsStreaming(true);
    setError(null);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      await consumeStream(response, {
        onChunk: (chunk) => setContent(prev => prev + chunk),
        onError: setError,
      });
    } finally {
      setIsStreaming(false);
    }
  }, []);

  return { content, isStreaming, error, stream };
}
```

### 7. Backpressure Handling
```typescript
// lib/streaming/backpressure.ts
export async function streamWithBackpressure(
  generator: AsyncGenerator<string>,
  controller: ReadableStreamDefaultController<Uint8Array>,
  encoder: TextEncoder
) {
  for await (const chunk of generator) {
    const encoded = encoder.encode(`data: ${chunk}\n\n`);
    
    // Wait if buffer is getting full
    while (controller.desiredSize !== null && controller.desiredSize <= 0) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    controller.enqueue(encoded);
  }
}
```

## Interactive Prompts
1. Which framework? (nextjs/express/fastify/none)
2. Which LLM providers? (openai/anthropic/both)
3. Include client utilities? (y/n)
4. Include React hooks? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`

## Output Structure
```
lib/streaming/
  utils.ts      # Core SSE utilities
  openai.ts     # OpenAI streaming
  anthropic.ts  # Anthropic streaming
  express.ts    # Express middleware
  client.ts     # Client consumption
  index.ts      # Exports
app/api/stream/
  route.ts      # Next.js route
```

## Success Message
```
✅ Streaming utilities created!

Providers: OpenAI, Anthropic
Framework: Next.js

Files:
  - lib/streaming/* (5 files)
  - app/api/stream/route.ts

Usage (server):
  import { streamOpenAI } from '@/lib/streaming';
  return streamOpenAI(messages);

Usage (client):
  const { content, stream } = useStream();
  await stream('/api/stream', { messages });
```
