/**
 * ai-anthropic
 * Anthropic Claude integration with streaming, tool use, vision, and long context
 * 
 * @packageDocumentation
 */

import Anthropic from '@anthropic-ai/sdk';

// ============================================================================
// Client Setup
// ============================================================================

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ============================================================================
// Types
// ============================================================================

export type ClaudeModel =
  | 'claude-3-opus-20240229'
  | 'claude-3-sonnet-20240229'
  | 'claude-3-haiku-20240307'
  | 'claude-3-5-sonnet-20241022'
  | 'claude-3-5-haiku-20241022';

export interface ChatOptions {
  model?: ClaudeModel;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  stopSequences?: string[];
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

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
  opus: 'claude-3-opus-20240229' as ClaudeModel,
  sonnet: 'claude-3-5-sonnet-20241022' as ClaudeModel,
  haiku: 'claude-3-5-haiku-20241022' as ClaudeModel,
  default: 'claude-3-5-sonnet-20241022' as ClaudeModel,
} as const;

export const CONTEXT_WINDOWS: Record<ClaudeModel, number> = {
  'claude-3-opus-20240229': 200000,
  'claude-3-sonnet-20240229': 200000,
  'claude-3-haiku-20240307': 200000,
  'claude-3-5-sonnet-20241022': 200000,
  'claude-3-5-haiku-20241022': 200000,
};

export const PRICING: Record<string, { input: number; output: number }> = {
  'claude-3-opus-20240229': { input: 0.015, output: 0.075 },
  'claude-3-sonnet-20240229': { input: 0.003, output: 0.015 },
  'claude-3-haiku-20240307': { input: 0.00025, output: 0.00125 },
  'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 },
  'claude-3-5-haiku-20241022': { input: 0.001, output: 0.005 },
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

  // Track usage
  if (response.usage) {
    costTracker.record(model, response.usage);
  }

  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock && 'text' in textBlock ? textBlock.text : '';
}

/**
 * Multi-turn conversation
 */
export async function conversation(
  messages: Message[],
  options: ChatOptions = {}
): Promise<string> {
  const {
    model = MODELS.default,
    maxTokens = 4096,
    temperature = 0.7,
    systemPrompt,
  } = options;

  const response = await anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    temperature,
    ...(systemPrompt && { system: systemPrompt }),
    messages: messages.map(m => ({
      role: m.role,
      content: m.content,
    })),
  });

  if (response.usage) {
    costTracker.record(model, response.usage);
  }

  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock && 'text' in textBlock ? textBlock.text : '';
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
    model = MODELS.default,
    maxTokens = 4096,
    systemPrompt,
  } = options;

  const stream = anthropic.messages.stream({
    model,
    max_tokens: maxTokens,
    ...(systemPrompt && { system: systemPrompt }),
    messages: [{ role: 'user', content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta') {
      const delta = event.delta;
      if ('text' in delta) {
        yield delta.text;
      }
    }
  }
}

/**
 * Stream with full response metadata
 */
export async function streamChatWithMeta(
  prompt: string,
  options: ChatOptions = {}
): Promise<{ text: string; usage: { input: number; output: number } }> {
  let text = '';
  let usage = { input: 0, output: 0 };

  const {
    model = MODELS.default,
    maxTokens = 4096,
    systemPrompt,
  } = options;

  const stream = anthropic.messages.stream({
    model,
    max_tokens: maxTokens,
    ...(systemPrompt && { system: systemPrompt }),
    messages: [{ role: 'user', content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta') {
      const delta = event.delta;
      if ('text' in delta) {
        text += delta.text;
      }
    }
    if (event.type === 'message_delta' && 'usage' in event) {
      usage.output = (event.usage as any).output_tokens || 0;
    }
    if (event.type === 'message_start' && event.message.usage) {
      usage.input = event.message.usage.input_tokens;
    }
  }

  return { text, usage };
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
// Tool Use
// ============================================================================

/**
 * Chat with tool use
 */
export async function chatWithTools(
  prompt: string,
  tools: Tool[],
  options: ChatOptions = {}
): Promise<{ response: string; toolCalls: Array<{ name: string; result: string }> }> {
  const { model = MODELS.default, maxTokens = 4096, systemPrompt } = options;

  const toolDefinitions = tools.map(({ name, description, input_schema }) => ({
    name,
    description,
    input_schema,
  }));

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: prompt }];
  const allToolCalls: Array<{ name: string; result: string }> = [];

  while (true) {
    const response = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      ...(systemPrompt && { system: systemPrompt }),
      tools: toolDefinitions,
      messages,
    });

    if (response.usage) {
      costTracker.record(model, response.usage);
    }

    // Check for final response
    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find(b => b.type === 'text');
      return {
        response: textBlock && 'text' in textBlock ? textBlock.text : '',
        toolCalls: allToolCalls,
      };
    }

    // Process tool use
    if (response.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type === 'tool_use') {
          const tool = tools.find(t => t.name === block.name);
          if (!tool) throw new Error(`Unknown tool: ${block.name}`);

          const result = await tool.handler(block.input);
          allToolCalls.push({ name: block.name, result });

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

// ============================================================================
// Vision
// ============================================================================

/**
 * Analyze an image
 */
export async function analyzeImage(
  imageSource: { url: string } | { base64: string; mediaType: string },
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const { model = MODELS.default, maxTokens = 4096 } = options;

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
    model,
    max_tokens: maxTokens,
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

  if (response.usage) {
    costTracker.record(model, response.usage);
  }

  const textBlock = response.content.find(b => b.type === 'text');
  return textBlock && 'text' in textBlock ? textBlock.text : '';
}

// ============================================================================
// Long Context Utilities
// ============================================================================

/**
 * Rough token estimation (Claude uses ~4 chars per token for English)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Check if text fits in context
 */
export function canFitInContext(
  text: string,
  model: ClaudeModel = MODELS.default,
  reserveForResponse = 4096
): boolean {
  const tokens = estimateTokens(text);
  const maxContext = CONTEXT_WINDOWS[model];
  return tokens + reserveForResponse <= maxContext;
}

/**
 * Truncate text to fit in context
 */
export function truncateToFit(
  text: string,
  model: ClaudeModel = MODELS.default,
  reserveForResponse = 4096
): string {
  const maxTokens = CONTEXT_WINDOWS[model] - reserveForResponse;
  const maxChars = maxTokens * 4;

  if (text.length <= maxChars) return text;

  return text.slice(0, maxChars - 50) + '\n\n[Content truncated...]';
}

/**
 * Chunk long document
 */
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

// ============================================================================
// Cost Tracking
// ============================================================================

class CostTracker {
  private records: UsageRecord[] = [];

  record(model: string, usage: { input_tokens: number; output_tokens: number }): void {
    const pricing = PRICING[model] || { input: 0, output: 0 };
    const cost =
      (usage.input_tokens / 1000) * pricing.input +
      (usage.output_tokens / 1000) * pricing.output;

    this.records.push({
      model,
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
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
