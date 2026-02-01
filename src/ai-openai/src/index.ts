/**
 * ai-openai
 * OpenAI integration with streaming, function calling, vision, and cost tracking
 * 
 * @packageDocumentation
 */

import OpenAI from 'openai';
import pLimit from 'p-limit';

// ============================================================================
// Client Setup
// ============================================================================

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================================================
// Types
// ============================================================================

export type ChatModel =
  | 'gpt-4-turbo-preview'
  | 'gpt-4-turbo'
  | 'gpt-4'
  | 'gpt-4-32k'
  | 'gpt-3.5-turbo'
  | 'gpt-4-vision-preview'
  | 'gpt-4o'
  | 'gpt-4o-mini';

export type EmbeddingModel =
  | 'text-embedding-3-small'
  | 'text-embedding-3-large'
  | 'text-embedding-ada-002';

export interface ChatOptions {
  model?: ChatModel;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  responseFormat?: 'text' | 'json';
  stop?: string | string[];
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface FunctionDef {
  name: string;
  description: string;
  parameters: Record<string, any>;
  handler: (args: any) => Promise<string>;
}

export interface UsageRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  timestamp: Date;
}

// ============================================================================
// Constants
// ============================================================================

export const MODELS = {
  chat: {
    default: 'gpt-4-turbo' as ChatModel,
    fast: 'gpt-3.5-turbo' as ChatModel,
    vision: 'gpt-4-vision-preview' as ChatModel,
    latest: 'gpt-4o' as ChatModel,
  },
  embedding: {
    default: 'text-embedding-3-small' as EmbeddingModel,
    large: 'text-embedding-3-large' as EmbeddingModel,
  },
} as const;

export const PRICING: Record<string, { input: number; output: number }> = {
  'gpt-4-turbo': { input: 0.01, output: 0.03 },
  'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
  'gpt-4': { input: 0.03, output: 0.06 },
  'gpt-4-32k': { input: 0.06, output: 0.12 },
  'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
  'gpt-4o': { input: 0.005, output: 0.015 },
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'text-embedding-3-small': { input: 0.00002, output: 0 },
  'text-embedding-3-large': { input: 0.00013, output: 0 },
};

// ============================================================================
// Chat
// ============================================================================

/**
 * Simple chat completion
 */
export async function chat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const {
    model = MODELS.chat.default,
    temperature = 0.7,
    maxTokens = 4096,
    systemPrompt,
    responseFormat = 'text',
    stop,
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
    stop,
    ...(responseFormat === 'json' && { response_format: { type: 'json_object' } }),
  });

  // Track usage
  if (response.usage) {
    costTracker.record(model, response.usage);
  }

  return response.choices[0].message.content || '';
}

/**
 * Chat with JSON response
 */
export async function chatJson<T>(
  prompt: string,
  options: ChatOptions = {}
): Promise<T> {
  const response = await chat(prompt, { ...options, responseFormat: 'json' });
  return JSON.parse(response);
}

/**
 * Multi-turn conversation
 */
export async function conversation(
  messages: Message[],
  options: ChatOptions = {}
): Promise<string> {
  const {
    model = MODELS.chat.default,
    temperature = 0.7,
    maxTokens = 4096,
    systemPrompt,
  } = options;

  const apiMessages: OpenAI.ChatCompletionMessageParam[] = [];

  if (systemPrompt) {
    apiMessages.push({ role: 'system', content: systemPrompt });
  }

  apiMessages.push(...messages.map(m => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  })));

  const response = await openai.chat.completions.create({
    model,
    messages: apiMessages,
    temperature,
    max_tokens: maxTokens,
  });

  if (response.usage) {
    costTracker.record(model, response.usage);
  }

  return response.choices[0].message.content || '';
}

// ============================================================================
// Streaming
// ============================================================================

/**
 * Stream chat completion
 */
export async function* streamChat(
  prompt: string,
  options: ChatOptions = {}
): AsyncGenerator<string> {
  const {
    model = MODELS.chat.default,
    temperature = 0.7,
    maxTokens = 4096,
    systemPrompt,
  } = options;

  const messages: OpenAI.ChatCompletionMessageParam[] = [];

  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const stream = await openai.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) yield content;
  }
}

/**
 * Stream with callback
 */
export async function streamChatCallback(
  prompt: string,
  onChunk: (chunk: string) => void,
  options: ChatOptions = {}
): Promise<string> {
  let fullResponse = '';

  for await (const chunk of streamChat(prompt, options)) {
    fullResponse += chunk;
    onChunk(chunk);
  }

  return fullResponse;
}

// ============================================================================
// Function Calling
// ============================================================================

/**
 * Chat with function calling
 */
export async function chatWithFunctions(
  prompt: string,
  functions: FunctionDef[],
  options: ChatOptions = {}
): Promise<{ response: string; functionCalls: Array<{ name: string; result: string }> }> {
  const { model = MODELS.chat.default, maxIterations = 10 } = options as ChatOptions & { maxIterations?: number };

  const tools: OpenAI.ChatCompletionTool[] = functions.map(fn => ({
    type: 'function',
    function: {
      name: fn.name,
      description: fn.description,
      parameters: fn.parameters,
    },
  }));

  const functionMap = new Map(functions.map(f => [f.name, f]));
  const allFunctionCalls: Array<{ name: string; result: string }> = [];

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'user', content: prompt },
  ];

  for (let i = 0; i < maxIterations; i++) {
    const response = await openai.chat.completions.create({
      model,
      messages,
      tools,
      tool_choice: 'auto',
    });

    if (response.usage) {
      costTracker.record(model, response.usage);
    }

    const choice = response.choices[0];

    // If no tool calls, return the response
    if (choice.finish_reason === 'stop' || !choice.message.tool_calls?.length) {
      return {
        response: choice.message.content || '',
        functionCalls: allFunctionCalls,
      };
    }

    // Process tool calls
    messages.push(choice.message);

    for (const toolCall of choice.message.tool_calls) {
      const fn = functionMap.get(toolCall.function.name);
      if (!fn) {
        throw new Error(`Unknown function: ${toolCall.function.name}`);
      }

      const args = JSON.parse(toolCall.function.arguments);
      const result = await fn.handler(args);

      allFunctionCalls.push({ name: fn.name, result });

      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result,
      });
    }
  }

  throw new Error('Max iterations reached');
}

// ============================================================================
// Vision
// ============================================================================

/**
 * Analyze an image
 */
export async function analyzeImage(
  imageUrl: string,
  prompt: string,
  options?: { model?: ChatModel; detail?: 'low' | 'high' | 'auto' }
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: options?.model || 'gpt-4-vision-preview',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: imageUrl,
              detail: options?.detail || 'auto',
            },
          },
        ],
      },
    ],
    max_tokens: 4096,
  });

  return response.choices[0].message.content || '';
}

/**
 * Analyze image from base64
 */
export async function analyzeImageBase64(
  base64: string,
  mimeType: string,
  prompt: string,
  options?: { model?: ChatModel; detail?: 'low' | 'high' | 'auto' }
): Promise<string> {
  return analyzeImage(`data:${mimeType};base64,${base64}`, prompt, options);
}

/**
 * Compare multiple images
 */
export async function compareImages(
  imageUrls: string[],
  prompt: string,
  options?: { model?: ChatModel }
): Promise<string> {
  const content: OpenAI.ChatCompletionContentPart[] = [
    { type: 'text', text: prompt },
    ...imageUrls.map(url => ({
      type: 'image_url' as const,
      image_url: { url },
    })),
  ];

  const response = await openai.chat.completions.create({
    model: options?.model || 'gpt-4-vision-preview',
    messages: [{ role: 'user', content }],
    max_tokens: 4096,
  });

  return response.choices[0].message.content || '';
}

// ============================================================================
// Embeddings
// ============================================================================

/**
 * Generate embedding for text
 */
export async function embed(
  text: string,
  model: EmbeddingModel = MODELS.embedding.default
): Promise<number[]> {
  const response = await openai.embeddings.create({
    model,
    input: text,
  });

  if (response.usage) {
    costTracker.record(model, { prompt_tokens: response.usage.total_tokens, completion_tokens: 0 });
  }

  return response.data[0].embedding;
}

/**
 * Generate embeddings for multiple texts
 */
export async function embedBatch(
  texts: string[],
  model: EmbeddingModel = MODELS.embedding.default
): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model,
    input: texts,
  });

  if (response.usage) {
    costTracker.record(model, { prompt_tokens: response.usage.total_tokens, completion_tokens: 0 });
  }

  return response.data.map(d => d.embedding);
}

// ============================================================================
// Rate Limiting
// ============================================================================

const RATE_LIMITS: Record<string, number> = {
  'gpt-4-turbo': 500,
  'gpt-4': 200,
  'gpt-3.5-turbo': 3500,
  'gpt-4o': 500,
  'gpt-4o-mini': 3500,
};

const limiters = new Map<string, ReturnType<typeof pLimit>>();

function getRateLimiter(model: string) {
  if (!limiters.has(model)) {
    const rpm = RATE_LIMITS[model] || 100;
    limiters.set(model, pLimit(Math.floor(rpm / 60))); // Per second
  }
  return limiters.get(model)!;
}

/**
 * Rate-limited chat
 */
export async function rateLimitedChat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const model = options.model || MODELS.chat.default;
  const limiter = getRateLimiter(model);
  return limiter(() => chat(prompt, options));
}

// ============================================================================
// Cost Tracking
// ============================================================================

class CostTracker {
  private records: UsageRecord[] = [];

  record(model: string, usage: { prompt_tokens: number; completion_tokens: number }): void {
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

  getTotalTokens(): { input: number; output: number } {
    return {
      input: this.records.reduce((sum, r) => sum + r.inputTokens, 0),
      output: this.records.reduce((sum, r) => sum + r.outputTokens, 0),
    };
  }

  getReport(): {
    totalCost: number;
    totalTokens: { input: number; output: number };
    byModel: Record<string, { cost: number; requests: number }>;
  } {
    const byModel: Record<string, { cost: number; requests: number }> = {};

    for (const record of this.records) {
      if (!byModel[record.model]) {
        byModel[record.model] = { cost: 0, requests: 0 };
      }
      byModel[record.model].cost += record.cost;
      byModel[record.model].requests += 1;
    }

    return {
      totalCost: this.getTotalCost(),
      totalTokens: this.getTotalTokens(),
      byModel,
    };
  }

  getRecords(): UsageRecord[] {
    return [...this.records];
  }

  clear(): void {
    this.records = [];
  }
}

export const costTracker = new CostTracker();

// ============================================================================
// Error Handling
// ============================================================================

/**
 * Retry with exponential backoff
 */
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

      // Check if retryable
      if (error instanceof OpenAI.APIError) {
        if (error.status === 429 || error.status === 500 || error.status === 503) {
          await new Promise(r => setTimeout(r, delay * Math.pow(2, i)));
          continue;
        }
      }

      throw error;
    }
  }

  throw lastError;
}

/**
 * Handle OpenAI errors with friendly messages
 */
export function handleError(error: unknown): never {
  if (error instanceof OpenAI.APIError) {
    switch (error.status) {
      case 429:
        throw new Error('Rate limit exceeded. Please try again later.');
      case 401:
        throw new Error('Invalid API key. Check OPENAI_API_KEY environment variable.');
      case 403:
        throw new Error('Access forbidden. Check your API key permissions.');
      case 500:
      case 503:
        throw new Error('OpenAI server error. Please try again.');
      default:
        throw new Error(`OpenAI error: ${error.message}`);
    }
  }
  throw error;
}
