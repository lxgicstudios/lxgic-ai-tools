/**
 * ai-memory
 * Conversation memory and context management for AI agents
 * 
 * @packageDocumentation
 */

import * as fs from 'fs';
import * as crypto from 'crypto';

// ============================================================================
// Types
// ============================================================================

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
  metadata?: Record<string, any>;
}

export interface ConversationState {
  id: string;
  messages: Message[];
  summary?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemoryStore {
  get(conversationId: string): Promise<ConversationState | null>;
  set(conversationId: string, state: ConversationState): Promise<void>;
  delete(conversationId: string): Promise<void>;
  list(): Promise<string[]>;
  clear(): Promise<void>;
}

export interface MemoryOptions {
  maxMessages?: number;
  maxTokens?: number;
  summarizeAfter?: number;
  summarizer?: (messages: Message[]) => Promise<string>;
}

// ============================================================================
// In-Memory Store
// ============================================================================

export class InMemoryStore implements MemoryStore {
  private store = new Map<string, ConversationState>();

  async get(conversationId: string): Promise<ConversationState | null> {
    return this.store.get(conversationId) || null;
  }

  async set(conversationId: string, state: ConversationState): Promise<void> {
    this.store.set(conversationId, state);
  }

  async delete(conversationId: string): Promise<void> {
    this.store.delete(conversationId);
  }

  async list(): Promise<string[]> {
    return Array.from(this.store.keys());
  }

  async clear(): Promise<void> {
    this.store.clear();
  }
}

// ============================================================================
// File Store
// ============================================================================

export class FileStore implements MemoryStore {
  private dir: string;

  constructor(dir: string = './.ai-memory') {
    this.dir = dir;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private getPath(conversationId: string): string {
    const safe = conversationId.replace(/[^a-zA-Z0-9-_]/g, '_');
    return `${this.dir}/${safe}.json`;
  }

  async get(conversationId: string): Promise<ConversationState | null> {
    const path = this.getPath(conversationId);
    if (!fs.existsSync(path)) return null;

    const data = JSON.parse(fs.readFileSync(path, 'utf-8'));
    return {
      ...data,
      createdAt: new Date(data.createdAt),
      updatedAt: new Date(data.updatedAt),
      messages: data.messages.map((m: any) => ({
        ...m,
        timestamp: m.timestamp ? new Date(m.timestamp) : undefined,
      })),
    };
  }

  async set(conversationId: string, state: ConversationState): Promise<void> {
    const path = this.getPath(conversationId);
    fs.writeFileSync(path, JSON.stringify(state, null, 2));
  }

  async delete(conversationId: string): Promise<void> {
    const path = this.getPath(conversationId);
    if (fs.existsSync(path)) {
      fs.unlinkSync(path);
    }
  }

  async list(): Promise<string[]> {
    if (!fs.existsSync(this.dir)) return [];
    return fs
      .readdirSync(this.dir)
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''));
  }

  async clear(): Promise<void> {
    const files = await this.list();
    for (const file of files) {
      await this.delete(file);
    }
  }
}

// ============================================================================
// Memory Manager
// ============================================================================

export class MemoryManager {
  private store: MemoryStore;
  private options: MemoryOptions;

  constructor(store: MemoryStore = new InMemoryStore(), options: MemoryOptions = {}) {
    this.store = store;
    this.options = {
      maxMessages: options.maxMessages || 100,
      maxTokens: options.maxTokens,
      summarizeAfter: options.summarizeAfter,
      summarizer: options.summarizer,
    };
  }

  /**
   * Generate a new conversation ID
   */
  generateId(): string {
    return crypto.randomUUID();
  }

  /**
   * Get or create a conversation
   */
  async getConversation(conversationId: string): Promise<ConversationState> {
    const existing = await this.store.get(conversationId);
    if (existing) return existing;

    const newState: ConversationState = {
      id: conversationId,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.store.set(conversationId, newState);
    return newState;
  }

  /**
   * Add a message to a conversation
   */
  async addMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    metadata?: Record<string, any>
  ): Promise<ConversationState> {
    const state = await this.getConversation(conversationId);

    state.messages.push({
      role,
      content,
      timestamp: new Date(),
      metadata,
    });

    // Trim messages if over limit
    if (this.options.maxMessages && state.messages.length > this.options.maxMessages) {
      const trimCount = state.messages.length - this.options.maxMessages;
      state.messages = state.messages.slice(trimCount);
    }

    // Summarize if needed
    if (
      this.options.summarizeAfter &&
      this.options.summarizer &&
      state.messages.length >= this.options.summarizeAfter
    ) {
      const toSummarize = state.messages.slice(0, -10);
      if (toSummarize.length > 0) {
        const summary = await this.options.summarizer(toSummarize);
        state.summary = state.summary ? `${state.summary}\n\n${summary}` : summary;
        state.messages = state.messages.slice(-10);
      }
    }

    state.updatedAt = new Date();
    await this.store.set(conversationId, state);
    return state;
  }

  /**
   * Get messages for context
   */
  async getMessages(
    conversationId: string,
    options: { limit?: number; includeSummary?: boolean } = {}
  ): Promise<Message[]> {
    const state = await this.getConversation(conversationId);
    let messages = [...state.messages];

    if (options.limit && messages.length > options.limit) {
      messages = messages.slice(-options.limit);
    }

    if (options.includeSummary && state.summary) {
      messages = [
        { role: 'system', content: `Previous conversation summary:\n${state.summary}` },
        ...messages,
      ];
    }

    return messages;
  }

  /**
   * Get formatted messages for API
   */
  async getFormattedMessages(
    conversationId: string,
    systemPrompt?: string,
    options: { limit?: number; includeSummary?: boolean } = {}
  ): Promise<Array<{ role: string; content: string }>> {
    const messages = await this.getMessages(conversationId, options);
    const formatted: Array<{ role: string; content: string }> = [];

    if (systemPrompt) {
      formatted.push({ role: 'system', content: systemPrompt });
    }

    for (const msg of messages) {
      formatted.push({ role: msg.role, content: msg.content });
    }

    return formatted;
  }

  /**
   * Clear a conversation
   */
  async clearConversation(conversationId: string): Promise<void> {
    await this.store.delete(conversationId);
  }

  /**
   * List all conversations
   */
  async listConversations(): Promise<string[]> {
    return this.store.list();
  }

  /**
   * Update conversation metadata
   */
  async updateMetadata(
    conversationId: string,
    metadata: Record<string, any>
  ): Promise<void> {
    const state = await this.getConversation(conversationId);
    state.metadata = { ...state.metadata, ...metadata };
    state.updatedAt = new Date();
    await this.store.set(conversationId, state);
  }

  /**
   * Search messages (simple text search)
   */
  async searchMessages(
    query: string,
    options: { conversationId?: string; limit?: number } = {}
  ): Promise<Array<{ conversationId: string; message: Message; score: number }>> {
    const results: Array<{ conversationId: string; message: Message; score: number }> = [];
    const queryLower = query.toLowerCase();

    const conversationIds = options.conversationId
      ? [options.conversationId]
      : await this.store.list();

    for (const convId of conversationIds) {
      const state = await this.store.get(convId);
      if (!state) continue;

      for (const message of state.messages) {
        const contentLower = message.content.toLowerCase();
        if (contentLower.includes(queryLower)) {
          const score = contentLower.split(queryLower).length - 1;
          results.push({ conversationId: convId, message, score });
        }
      }
    }

    results.sort((a, b) => b.score - a.score);

    if (options.limit) {
      return results.slice(0, options.limit);
    }

    return results;
  }
}

// ============================================================================
// Sliding Window Memory
// ============================================================================

export class SlidingWindowMemory {
  private messages: Message[] = [];
  private maxMessages: number;

  constructor(maxMessages: number = 20) {
    this.maxMessages = maxMessages;
  }

  add(role: 'user' | 'assistant' | 'system', content: string): void {
    this.messages.push({ role, content, timestamp: new Date() });
    if (this.messages.length > this.maxMessages) {
      this.messages.shift();
    }
  }

  getMessages(): Message[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages = [];
  }

  toArray(): Array<{ role: string; content: string }> {
    return this.messages.map(m => ({ role: m.role, content: m.content }));
  }
}

// ============================================================================
// Token-Based Memory
// ============================================================================

export class TokenWindowMemory {
  private messages: Message[] = [];
  private maxTokens: number;
  private tokenCounter: (text: string) => number;

  constructor(
    maxTokens: number = 4000,
    tokenCounter: (text: string) => number = text => Math.ceil(text.length / 4)
  ) {
    this.maxTokens = maxTokens;
    this.tokenCounter = tokenCounter;
  }

  add(role: 'user' | 'assistant' | 'system', content: string): void {
    this.messages.push({ role, content, timestamp: new Date() });
    this.trim();
  }

  private trim(): void {
    let totalTokens = this.messages.reduce(
      (sum, m) => sum + this.tokenCounter(m.content),
      0
    );

    while (totalTokens > this.maxTokens && this.messages.length > 1) {
      const removed = this.messages.shift();
      if (removed) {
        totalTokens -= this.tokenCounter(removed.content);
      }
    }
  }

  getMessages(): Message[] {
    return [...this.messages];
  }

  getCurrentTokens(): number {
    return this.messages.reduce(
      (sum, m) => sum + this.tokenCounter(m.content),
      0
    );
  }

  clear(): void {
    this.messages = [];
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create memory manager with in-memory store
 */
export function createInMemoryManager(options?: MemoryOptions): MemoryManager {
  return new MemoryManager(new InMemoryStore(), options);
}

/**
 * Create memory manager with file store
 */
export function createFileManager(dir?: string, options?: MemoryOptions): MemoryManager {
  return new MemoryManager(new FileStore(dir), options);
}

/**
 * Create sliding window memory
 */
export function createSlidingWindow(maxMessages?: number): SlidingWindowMemory {
  return new SlidingWindowMemory(maxMessages);
}

/**
 * Create token-based memory
 */
export function createTokenWindow(
  maxTokens?: number,
  tokenCounter?: (text: string) => number
): TokenWindowMemory {
  return new TokenWindowMemory(maxTokens, tokenCounter);
}
