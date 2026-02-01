# ai-openai

## Purpose
Set up OpenAI integration with best practices - typed client, error handling, rate limiting, cost tracking, and streaming helpers.

## Usage
```bash
npx ai-openai
npx ai-openai --features streaming,functions,vision
```

## What It Generates

### 1. Typed Client Wrapper
```typescript
// lib/openai/client.ts
import OpenAI from 'openai';

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Type-safe model selection
export type ChatModel = 
  | 'gpt-4-turbo-preview'
  | 'gpt-4'
  | 'gpt-3.5-turbo'
  | 'gpt-4-vision-preview';

export type EmbeddingModel =
  | 'text-embedding-3-small'
  | 'text-embedding-3-large'
  | 'text-embedding-ada-002';

export const MODELS = {
  chat: {
    default: 'gpt-4-turbo-preview' as ChatModel,
    fast: 'gpt-3.5-turbo' as ChatModel,
    vision: 'gpt-4-vision-preview' as ChatModel,
  },
  embedding: {
    default: 'text-embedding-3-small' as EmbeddingModel,
    large: 'text-embedding-3-large' as EmbeddingModel,
  },
} as const;
```

### 2. Chat Completion Helper
```typescript
// lib/openai/chat.ts
import { openai, ChatModel, MODELS } from './client';

export interface ChatOptions {
  model?: ChatModel;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  responseFormat?: 'text' | 'json';
}

export async function chat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const {
    model = MODELS.chat.default,
    temperature = 0.7,
    maxTokens = 1024,
    systemPrompt,
    responseFormat = 'text',
  } = options;

  const messages: OpenAI.ChatCompletionMessageParam[] = [];
  
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const response = await openai.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    ...(responseFormat === 'json' && { response_format: { type: 'json_object' } }),
  });

  return response.choices[0].message.content || '';
}

export async function chatJson<T>(prompt: string, options?: ChatOptions): Promise<T> {
  const response = await chat(prompt, { ...options, responseFormat: 'json' });
  return JSON.parse(response);
}
```

### 3. Streaming Helper
```typescript
// lib/openai/stream.ts
import { openai, ChatModel, MODELS } from './client';

export async function* streamChat(
  prompt: string,
  options: ChatOptions = {}
): AsyncGenerator<string> {
  const messages: OpenAI.ChatCompletionMessageParam[] = [];
  
  if (options.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const stream = await openai.chat.completions.create({
    model: options.model || MODELS.chat.default,
    messages,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) yield content;
  }
}

// React-friendly hook
export function useStreamChat() {
  const [content, setContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const stream = useCallback(async (prompt: string, options?: ChatOptions) => {
    setContent('');
    setIsStreaming(true);
    
    try {
      for await (const chunk of streamChat(prompt, options)) {
        setContent(prev => prev + chunk);
      }
    } finally {
      setIsStreaming(false);
    }
  }, []);

  return { content, isStreaming, stream };
}
```

### 4. Function Calling
```typescript
// lib/openai/functions.ts
import { openai } from './client';

export interface FunctionDefinition {
  name: string;
  description: string;
  parameters: Record<string, any>;
  handler: (args: any) => Promise<string>;
}

export async function chatWithFunctions(
  prompt: string,
  functions: FunctionDefinition[],
  options: ChatOptions = {}
): Promise<string> {
  const tools = functions.map(fn => ({
    type: 'function' as const,
    function: {
      name: fn.name,
      description: fn.description,
      parameters: fn.parameters,
    },
  }));

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'user', content: prompt },
  ];

  let response = await openai.chat.completions.create({
    model: options.model || MODELS.chat.default,
    messages,
    tools,
    tool_choice: 'auto',
  });

  // Handle tool calls
  while (response.choices[0].finish_reason === 'tool_calls') {
    const toolCalls = response.choices[0].message.tool_calls || [];
    
    messages.push(response.choices[0].message);
    
    for (const toolCall of toolCalls) {
      const fn = functions.find(f => f.name === toolCall.function.name);
      if (!fn) throw new Error(`Unknown function: ${toolCall.function.name}`);
      
      const args = JSON.parse(toolCall.function.arguments);
      const result = await fn.handler(args);
      
      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result,
      });
    }
    
    response = await openai.chat.completions.create({
      model: options.model || MODELS.chat.default,
      messages,
      tools,
    });
  }

  return response.choices[0].message.content || '';
}
```

### 5. Vision Helper
```typescript
// lib/openai/vision.ts
import { openai, MODELS } from './client';

export async function analyzeImage(
  imageUrl: string,
  prompt: string,
  options?: { detail?: 'low' | 'high' }
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: MODELS.chat.vision,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: { url: imageUrl, detail: options?.detail || 'auto' },
          },
        ],
      },
    ],
  });

  return response.choices[0].message.content || '';
}

// Base64 support
export async function analyzeImageBase64(
  base64: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  return analyzeImage(`data:${mimeType};base64,${base64}`, prompt);
}
```

### 6. Rate Limiter
```typescript
// lib/openai/rate-limit.ts
import pLimit from 'p-limit';

// RPM limits by model
const RATE_LIMITS: Record<string, number> = {
  'gpt-4-turbo-preview': 500,
  'gpt-4': 200,
  'gpt-3.5-turbo': 3500,
};

const limiters = new Map<string, ReturnType<typeof pLimit>>();

export function getRateLimiter(model: string) {
  if (!limiters.has(model)) {
    const rpm = RATE_LIMITS[model] || 100;
    limiters.set(model, pLimit(Math.floor(rpm / 60))); // Per second
  }
  return limiters.get(model)!;
}

export async function rateLimitedChat(prompt: string, options: ChatOptions = {}) {
  const model = options.model || MODELS.chat.default;
  const limiter = getRateLimiter(model);
  return limiter(() => chat(prompt, options));
}
```

### 7. Cost Tracker
```typescript
// lib/openai/cost.ts
const PRICING: Record<string, { input: number; output: number }> = {
  'gpt-4-turbo-preview': { input: 0.01, output: 0.03 }, // per 1K tokens
  'gpt-4': { input: 0.03, output: 0.06 },
  'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
  'text-embedding-3-small': { input: 0.00002, output: 0 },
};

export interface UsageRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  timestamp: Date;
}

class CostTracker {
  private records: UsageRecord[] = [];
  
  record(model: string, usage: { prompt_tokens: number; completion_tokens: number }) {
    const pricing = PRICING[model] || { input: 0, output: 0 };
    const cost = 
      (usage.prompt_tokens / 1000) * pricing.input +
      (usage.completion_tokens / 1000) * pricing.output;
    
    this.records.push({
      model,
      inputTokens: usage.prompt_tokens,
      outputTokens: usage.completion_tokens,
      cost,
      timestamp: new Date(),
    });
  }
  
  getTotalCost(): number {
    return this.records.reduce((sum, r) => sum + r.cost, 0);
  }
  
  getReport(): { total: number; byModel: Record<string, number> } {
    const byModel: Record<string, number> = {};
    for (const record of this.records) {
      byModel[record.model] = (byModel[record.model] || 0) + record.cost;
    }
    return { total: this.getTotalCost(), byModel };
  }
}

export const costTracker = new CostTracker();
```

### 8. Error Handling
```typescript
// lib/openai/errors.ts
import { OpenAIError } from 'openai';

export function handleOpenAIError(error: unknown): never {
  if (error instanceof OpenAI.APIError) {
    switch (error.status) {
      case 429:
        throw new Error('Rate limit exceeded. Please try again later.');
      case 401:
        throw new Error('Invalid API key. Check OPENAI_API_KEY.');
      case 500:
        throw new Error('OpenAI server error. Please try again.');
      default:
        throw new Error(`OpenAI error: ${error.message}`);
    }
  }
  throw error;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delay = 1000
): Promise<T> {
  let lastError: unknown;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (error instanceof OpenAI.APIError && error.status === 429) {
        await new Promise(r => setTimeout(r, delay * (i + 1)));
        continue;
      }
      throw error;
    }
  }
  
  throw lastError;
}
```

## Interactive Prompts
1. Which features? (multi-select: streaming, functions, vision, embeddings)
2. Include rate limiting? (y/n)
3. Include cost tracking? (y/n)
4. TypeScript or JavaScript?

## Dependencies
- `openai`
- `p-limit` (if rate limiting)

## Output Structure
```
lib/openai/
  client.ts     # Base client
  chat.ts       # Chat helpers
  stream.ts     # Streaming
  functions.ts  # Function calling
  vision.ts     # Vision API
  embeddings.ts # Embeddings
  rate-limit.ts # Rate limiting
  cost.ts       # Cost tracking
  errors.ts     # Error handling
  index.ts      # Unified export
```

## Success Message
```
✅ OpenAI integration ready!

Features:
  ✓ Typed client wrapper
  ✓ Streaming support
  ✓ Function calling
  ✓ Vision API
  ✓ Rate limiting
  ✓ Cost tracking

Usage:
  import { chat, streamChat, analyzeImage } from '@/lib/openai';
  
  const response = await chat("Hello!");
  
  for await (const chunk of streamChat("Tell me a story")) {
    process.stdout.write(chunk);
  }

Set OPENAI_API_KEY in your .env file.
```
