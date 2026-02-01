/**
 * ai-context-window
 * Context window management for LLMs
 * 
 * @packageDocumentation
 */

// ============================================================================
// Types
// ============================================================================

export interface ContextItem {
  content: string;
  priority: number;
  tokens?: number;
  metadata?: Record<string, any>;
}

export interface ChunkOptions {
  maxTokens?: number;
  overlap?: number;
  separator?: string;
  preserveSentences?: boolean;
}

export interface ContextWindowConfig {
  maxTokens: number;
  reserveForResponse?: number;
  reserveForSystem?: number;
}

// ============================================================================
// Constants
// ============================================================================

export const CONTEXT_WINDOWS: Record<string, number> = {
  // OpenAI
  'gpt-4-turbo': 128000,
  'gpt-4': 8192,
  'gpt-4-32k': 32768,
  'gpt-3.5-turbo': 16385,
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'o1-preview': 128000,
  'o1-mini': 128000,
  
  // Anthropic
  'claude-3-opus': 200000,
  'claude-3-sonnet': 200000,
  'claude-3-haiku': 200000,
  'claude-3.5-sonnet': 200000,
  'claude-3.5-haiku': 200000,
  
  // Embeddings
  'text-embedding-3-small': 8191,
  'text-embedding-3-large': 8191,
};

// ============================================================================
// Token Estimation
// ============================================================================

/**
 * Estimate tokens from text (rough, ~4 chars per token for English)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Estimate tokens with word-based heuristic
 */
export function estimateTokensAccurate(text: string): number {
  const words = text.split(/\s+/).length;
  const punctuation = (text.match(/[.,!?;:'"()\[\]{}]/g) || []).length;
  return Math.ceil(words * 1.3 + punctuation * 0.5);
}

// ============================================================================
// Text Chunking
// ============================================================================

/**
 * Split text into chunks that fit within token limits
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const {
    maxTokens = 1000,
    overlap = 100,
    separator = '\n\n',
    preserveSentences = true,
  } = options;

  const maxChars = maxTokens * 4;
  const overlapChars = overlap * 4;
  const chunks: string[] = [];

  // Split by separator first
  const sections = text.split(separator);
  let currentChunk = '';

  for (const section of sections) {
    const potentialChunk = currentChunk ? `${currentChunk}${separator}${section}` : section;

    if (potentialChunk.length <= maxChars) {
      currentChunk = potentialChunk;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
      }

      if (section.length <= maxChars) {
        currentChunk = section;
      } else {
        // Section too long, split by sentences or characters
        const subChunks = preserveSentences
          ? chunkBySentences(section, maxChars, overlapChars)
          : chunkByChars(section, maxChars, overlapChars);

        chunks.push(...subChunks.slice(0, -1));
        currentChunk = subChunks[subChunks.length - 1] || '';
      }
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks;
}

function chunkBySentences(text: string, maxChars: number, overlapChars: number): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    if ((currentChunk + sentence).length <= maxChars) {
      currentChunk += sentence;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
      }
      currentChunk = sentence;
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }

  // Add overlap
  if (overlapChars > 0 && chunks.length > 1) {
    for (let i = 1; i < chunks.length; i++) {
      const prevChunk = chunks[i - 1];
      const overlap = prevChunk.slice(-overlapChars);
      chunks[i] = overlap + chunks[i];
    }
  }

  return chunks;
}

function chunkByChars(text: string, maxChars: number, overlapChars: number): string[] {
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
// Context Window Manager
// ============================================================================

export class ContextWindow {
  private items: ContextItem[] = [];
  private config: ContextWindowConfig;
  private tokenCounter: (text: string) => number;

  constructor(
    config: ContextWindowConfig,
    tokenCounter: (text: string) => number = estimateTokens
  ) {
    this.config = config;
    this.tokenCounter = tokenCounter;
  }

  /**
   * Add item to context
   */
  add(content: string, priority: number = 5, metadata?: Record<string, any>): void {
    const tokens = this.tokenCounter(content);
    this.items.push({ content, priority, tokens, metadata });
  }

  /**
   * Get available tokens
   */
  getAvailableTokens(): number {
    const reserved = (this.config.reserveForResponse || 1000) + (this.config.reserveForSystem || 500);
    return this.config.maxTokens - reserved;
  }

  /**
   * Get optimized context that fits within window
   */
  getOptimizedContext(): string[] {
    const available = this.getAvailableTokens();
    
    // Sort by priority (higher first)
    const sorted = [...this.items].sort((a, b) => b.priority - a.priority);

    const selected: ContextItem[] = [];
    let usedTokens = 0;

    for (const item of sorted) {
      const tokens = item.tokens || this.tokenCounter(item.content);
      if (usedTokens + tokens <= available) {
        selected.push(item);
        usedTokens += tokens;
      }
    }

    return selected.map(item => item.content);
  }

  /**
   * Get context stats
   */
  getStats(): {
    itemCount: number;
    totalTokens: number;
    availableTokens: number;
    utilizationPercent: number;
  } {
    const totalTokens = this.items.reduce(
      (sum, item) => sum + (item.tokens || this.tokenCounter(item.content)),
      0
    );
    const available = this.getAvailableTokens();

    return {
      itemCount: this.items.length,
      totalTokens,
      availableTokens: available,
      utilizationPercent: Math.round((totalTokens / available) * 100),
    };
  }

  /**
   * Clear all items
   */
  clear(): void {
    this.items = [];
  }

  /**
   * Check if content fits
   */
  canFit(content: string): boolean {
    const tokens = this.tokenCounter(content);
    const currentTotal = this.items.reduce(
      (sum, item) => sum + (item.tokens || this.tokenCounter(item.content)),
      0
    );
    return currentTotal + tokens <= this.getAvailableTokens();
  }
}

// ============================================================================
// Utilities
// ============================================================================

/**
 * Get context window size for a model
 */
export function getContextWindow(model: string): number {
  return CONTEXT_WINDOWS[model] || 4096;
}

/**
 * Check if text fits in context
 */
export function fitsInContext(
  text: string,
  model: string,
  reserveTokens: number = 2000
): boolean {
  const tokens = estimateTokens(text);
  const available = getContextWindow(model) - reserveTokens;
  return tokens <= available;
}

/**
 * Truncate text to fit context
 */
export function truncateToFit(
  text: string,
  model: string,
  reserveTokens: number = 2000,
  suffix: string = '\n\n[Truncated...]'
): string {
  const available = getContextWindow(model) - reserveTokens;
  const maxChars = available * 4;

  if (text.length <= maxChars) return text;

  return text.slice(0, maxChars - suffix.length) + suffix;
}

/**
 * Create context window for model
 */
export function createContextWindow(
  model: string,
  options?: Partial<ContextWindowConfig>
): ContextWindow {
  return new ContextWindow({
    maxTokens: getContextWindow(model),
    reserveForResponse: options?.reserveForResponse || 1000,
    reserveForSystem: options?.reserveForSystem || 500,
  });
}
