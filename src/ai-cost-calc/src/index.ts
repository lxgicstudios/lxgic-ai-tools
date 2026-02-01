/**
 * ai-cost-calc
 * LLM cost calculator and usage tracking
 * 
 * @packageDocumentation
 */

// ============================================================================
// Types
// ============================================================================

export interface ModelPricing {
  name: string;
  provider: string;
  inputPer1K: number;
  outputPer1K: number;
  contextWindow: number;
}

export interface UsageRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface CostEstimate {
  model: string;
  inputTokens: number;
  outputTokens: number;
  inputCost: number;
  outputCost: number;
  totalCost: number;
}

// ============================================================================
// Pricing Data (as of 2026)
// ============================================================================

export const PRICING: Record<string, ModelPricing> = {
  // OpenAI
  'gpt-4-turbo': { name: 'GPT-4 Turbo', provider: 'openai', inputPer1K: 0.01, outputPer1K: 0.03, contextWindow: 128000 },
  'gpt-4': { name: 'GPT-4', provider: 'openai', inputPer1K: 0.03, outputPer1K: 0.06, contextWindow: 8192 },
  'gpt-4-32k': { name: 'GPT-4 32K', provider: 'openai', inputPer1K: 0.06, outputPer1K: 0.12, contextWindow: 32768 },
  'gpt-3.5-turbo': { name: 'GPT-3.5 Turbo', provider: 'openai', inputPer1K: 0.0005, outputPer1K: 0.0015, contextWindow: 16385 },
  'gpt-4o': { name: 'GPT-4o', provider: 'openai', inputPer1K: 0.005, outputPer1K: 0.015, contextWindow: 128000 },
  'gpt-4o-mini': { name: 'GPT-4o Mini', provider: 'openai', inputPer1K: 0.00015, outputPer1K: 0.0006, contextWindow: 128000 },
  'o1-preview': { name: 'o1-preview', provider: 'openai', inputPer1K: 0.015, outputPer1K: 0.06, contextWindow: 128000 },
  'o1-mini': { name: 'o1-mini', provider: 'openai', inputPer1K: 0.003, outputPer1K: 0.012, contextWindow: 128000 },
  
  // Anthropic
  'claude-3-opus': { name: 'Claude 3 Opus', provider: 'anthropic', inputPer1K: 0.015, outputPer1K: 0.075, contextWindow: 200000 },
  'claude-3-sonnet': { name: 'Claude 3 Sonnet', provider: 'anthropic', inputPer1K: 0.003, outputPer1K: 0.015, contextWindow: 200000 },
  'claude-3-haiku': { name: 'Claude 3 Haiku', provider: 'anthropic', inputPer1K: 0.00025, outputPer1K: 0.00125, contextWindow: 200000 },
  'claude-3.5-sonnet': { name: 'Claude 3.5 Sonnet', provider: 'anthropic', inputPer1K: 0.003, outputPer1K: 0.015, contextWindow: 200000 },
  'claude-3.5-haiku': { name: 'Claude 3.5 Haiku', provider: 'anthropic', inputPer1K: 0.001, outputPer1K: 0.005, contextWindow: 200000 },
  
  // Embeddings
  'text-embedding-3-small': { name: 'Embedding Small', provider: 'openai', inputPer1K: 0.00002, outputPer1K: 0, contextWindow: 8191 },
  'text-embedding-3-large': { name: 'Embedding Large', provider: 'openai', inputPer1K: 0.00013, outputPer1K: 0, contextWindow: 8191 },
  'text-embedding-ada-002': { name: 'Embedding Ada', provider: 'openai', inputPer1K: 0.0001, outputPer1K: 0, contextWindow: 8191 },
};

// ============================================================================
// Cost Calculation
// ============================================================================

/**
 * Calculate cost for a single request
 */
export function calculateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): CostEstimate {
  const pricing = PRICING[model];
  if (!pricing) {
    throw new Error(`Unknown model: ${model}. Use listModels() to see available models.`);
  }

  const inputCost = (inputTokens / 1000) * pricing.inputPer1K;
  const outputCost = (outputTokens / 1000) * pricing.outputPer1K;

  return {
    model,
    inputTokens,
    outputTokens,
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

/**
 * Estimate cost from text (rough token estimate)
 */
export function estimateCostFromText(
  model: string,
  inputText: string,
  estimatedOutputTokens: number = 500
): CostEstimate {
  const inputTokens = Math.ceil(inputText.length / 4);
  return calculateCost(model, inputTokens, estimatedOutputTokens);
}

/**
 * Compare costs across models
 */
export function compareCosts(
  inputTokens: number,
  outputTokens: number,
  models?: string[]
): CostEstimate[] {
  const modelsToCompare = models || Object.keys(PRICING).filter(m => !m.includes('embedding'));
  
  return modelsToCompare
    .map(model => {
      try {
        return calculateCost(model, inputTokens, outputTokens);
      } catch {
        return null;
      }
    })
    .filter((c): c is CostEstimate => c !== null)
    .sort((a, b) => a.totalCost - b.totalCost);
}

// ============================================================================
// Usage Tracking
// ============================================================================

export class CostTracker {
  private records: UsageRecord[] = [];
  private budget?: number;

  constructor(budget?: number) {
    this.budget = budget;
  }

  /**
   * Record usage
   */
  record(model: string, inputTokens: number, outputTokens: number, metadata?: Record<string, any>): void {
    const estimate = calculateCost(model, inputTokens, outputTokens);
    
    this.records.push({
      model,
      inputTokens,
      outputTokens,
      cost: estimate.totalCost,
      timestamp: new Date(),
      metadata,
    });
  }

  /**
   * Get total cost
   */
  getTotalCost(): number {
    return this.records.reduce((sum, r) => sum + r.cost, 0);
  }

  /**
   * Get total tokens
   */
  getTotalTokens(): { input: number; output: number; total: number } {
    const input = this.records.reduce((sum, r) => sum + r.inputTokens, 0);
    const output = this.records.reduce((sum, r) => sum + r.outputTokens, 0);
    return { input, output, total: input + output };
  }

  /**
   * Get usage by model
   */
  getByModel(): Record<string, { cost: number; requests: number; tokens: number }> {
    const byModel: Record<string, { cost: number; requests: number; tokens: number }> = {};

    for (const record of this.records) {
      if (!byModel[record.model]) {
        byModel[record.model] = { cost: 0, requests: 0, tokens: 0 };
      }
      byModel[record.model].cost += record.cost;
      byModel[record.model].requests += 1;
      byModel[record.model].tokens += record.inputTokens + record.outputTokens;
    }

    return byModel;
  }

  /**
   * Get remaining budget
   */
  getRemainingBudget(): number | null {
    if (!this.budget) return null;
    return this.budget - this.getTotalCost();
  }

  /**
   * Check if over budget
   */
  isOverBudget(): boolean {
    if (!this.budget) return false;
    return this.getTotalCost() >= this.budget;
  }

  /**
   * Get full report
   */
  getReport(): {
    totalCost: number;
    totalTokens: { input: number; output: number; total: number };
    byModel: Record<string, { cost: number; requests: number; tokens: number }>;
    recordCount: number;
    budget?: number;
    remaining?: number;
  } {
    return {
      totalCost: this.getTotalCost(),
      totalTokens: this.getTotalTokens(),
      byModel: this.getByModel(),
      recordCount: this.records.length,
      budget: this.budget,
      remaining: this.getRemainingBudget() ?? undefined,
    };
  }

  /**
   * Get records
   */
  getRecords(): UsageRecord[] {
    return [...this.records];
  }

  /**
   * Clear records
   */
  clear(): void {
    this.records = [];
  }

  /**
   * Set budget
   */
  setBudget(budget: number): void {
    this.budget = budget;
  }
}

// ============================================================================
// Utilities
// ============================================================================

/**
 * List all available models
 */
export function listModels(): ModelPricing[] {
  return Object.values(PRICING);
}

/**
 * Get model info
 */
export function getModelInfo(model: string): ModelPricing | undefined {
  return PRICING[model];
}

/**
 * Format cost as currency
 */
export function formatCost(cost: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  }).format(cost);
}

/**
 * Calculate monthly cost projection
 */
export function projectMonthlyCost(
  dailyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  model: string
): number {
  const perRequest = calculateCost(model, avgInputTokens, avgOutputTokens).totalCost;
  return perRequest * dailyRequests * 30;
}

/**
 * Find cheapest model for given requirements
 */
export function findCheapestModel(
  minContextWindow: number = 0,
  provider?: string
): ModelPricing | null {
  const candidates = Object.values(PRICING)
    .filter(m => m.contextWindow >= minContextWindow)
    .filter(m => !m.name.includes('Embedding'))
    .filter(m => !provider || m.provider === provider)
    .sort((a, b) => (a.inputPer1K + a.outputPer1K) - (b.inputPer1K + b.outputPer1K));

  return candidates[0] || null;
}
