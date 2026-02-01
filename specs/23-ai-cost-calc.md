# ai-cost-calc

## Purpose
Track and estimate LLM API costs. Real-time usage monitoring, budget alerts, and cost optimization recommendations.

## Usage
```bash
npx ai-cost-calc
npx ai-cost-calc --providers openai,anthropic
npx ai-cost-calc --with-dashboard
```

## What It Generates

### 1. Pricing Data
```typescript
// lib/cost/pricing.ts
export interface ModelPricing {
  inputPer1K: number;
  outputPer1K: number;
  contextWindow: number;
}

export const PRICING: Record<string, ModelPricing> = {
  // OpenAI
  'gpt-4-turbo': { inputPer1K: 0.01, outputPer1K: 0.03, contextWindow: 128000 },
  'gpt-4-turbo-preview': { inputPer1K: 0.01, outputPer1K: 0.03, contextWindow: 128000 },
  'gpt-4': { inputPer1K: 0.03, outputPer1K: 0.06, contextWindow: 8192 },
  'gpt-4-32k': { inputPer1K: 0.06, outputPer1K: 0.12, contextWindow: 32768 },
  'gpt-3.5-turbo': { inputPer1K: 0.0005, outputPer1K: 0.0015, contextWindow: 16385 },
  'gpt-3.5-turbo-instruct': { inputPer1K: 0.0015, outputPer1K: 0.002, contextWindow: 4096 },
  
  // OpenAI Embeddings
  'text-embedding-3-small': { inputPer1K: 0.00002, outputPer1K: 0, contextWindow: 8191 },
  'text-embedding-3-large': { inputPer1K: 0.00013, outputPer1K: 0, contextWindow: 8191 },
  'text-embedding-ada-002': { inputPer1K: 0.0001, outputPer1K: 0, contextWindow: 8191 },
  
  // Anthropic
  'claude-3-opus': { inputPer1K: 0.015, outputPer1K: 0.075, contextWindow: 200000 },
  'claude-3-sonnet': { inputPer1K: 0.003, outputPer1K: 0.015, contextWindow: 200000 },
  'claude-3-haiku': { inputPer1K: 0.00025, outputPer1K: 0.00125, contextWindow: 200000 },
  'claude-3-5-sonnet': { inputPer1K: 0.003, outputPer1K: 0.015, contextWindow: 200000 },
  
  // Google
  'gemini-pro': { inputPer1K: 0.00025, outputPer1K: 0.0005, contextWindow: 32000 },
  'gemini-pro-vision': { inputPer1K: 0.00025, outputPer1K: 0.0005, contextWindow: 16000 },
  
  // Mistral
  'mistral-small': { inputPer1K: 0.002, outputPer1K: 0.006, contextWindow: 32000 },
  'mistral-medium': { inputPer1K: 0.0027, outputPer1K: 0.0081, contextWindow: 32000 },
  'mistral-large': { inputPer1K: 0.008, outputPer1K: 0.024, contextWindow: 32000 },
};

export function getPricing(model: string): ModelPricing | undefined {
  // Direct match
  if (PRICING[model]) return PRICING[model];
  
  // Partial match
  for (const [key, pricing] of Object.entries(PRICING)) {
    if (model.includes(key) || key.includes(model)) return pricing;
  }
  
  return undefined;
}

export function updatePricing(model: string, pricing: ModelPricing): void {
  PRICING[model] = pricing;
}
```

### 2. Cost Calculator
```typescript
// lib/cost/calculator.ts
import { getPricing, ModelPricing } from './pricing';

export interface UsageData {
  model: string;
  inputTokens: number;
  outputTokens: number;
  timestamp?: Date;
  metadata?: Record<string, any>;
}

export interface CostResult {
  inputCost: number;
  outputCost: number;
  totalCost: number;
  breakdown: {
    model: string;
    inputTokens: number;
    outputTokens: number;
    inputRate: number;
    outputRate: number;
  };
}

export function calculateCost(usage: UsageData): CostResult {
  const pricing = getPricing(usage.model);
  
  if (!pricing) {
    throw new Error(`Unknown model: ${usage.model}`);
  }
  
  const inputCost = (usage.inputTokens / 1000) * pricing.inputPer1K;
  const outputCost = (usage.outputTokens / 1000) * pricing.outputPer1K;
  
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
    breakdown: {
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      inputRate: pricing.inputPer1K,
      outputRate: pricing.outputPer1K,
    },
  };
}

export function estimateCost(
  text: string,
  model: string,
  estimatedOutputRatio = 1
): CostResult {
  // Rough estimation: ~4 chars per token
  const inputTokens = Math.ceil(text.length / 4);
  const outputTokens = Math.ceil(inputTokens * estimatedOutputRatio);
  
  return calculateCost({ model, inputTokens, outputTokens });
}

export function compareCosts(
  inputTokens: number,
  outputTokens: number,
  models: string[]
): Record<string, CostResult> {
  const results: Record<string, CostResult> = {};
  
  for (const model of models) {
    try {
      results[model] = calculateCost({ model, inputTokens, outputTokens });
    } catch {
      // Skip unknown models
    }
  }
  
  return results;
}
```

### 3. Usage Tracker
```typescript
// lib/cost/tracker.ts
import { UsageData, calculateCost, CostResult } from './calculator';

export interface UsageRecord extends UsageData {
  id: string;
  cost: CostResult;
}

export interface UsageSummary {
  totalCost: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  requestCount: number;
  byModel: Record<string, {
    cost: number;
    inputTokens: number;
    outputTokens: number;
    requests: number;
  }>;
  byDay: Record<string, number>;
}

class UsageTracker {
  private records: UsageRecord[] = [];
  private budget?: number;
  private onBudgetAlert?: (usage: number, budget: number) => void;

  setBudget(amount: number, onAlert?: (usage: number, budget: number) => void): void {
    this.budget = amount;
    this.onBudgetAlert = onAlert;
  }

  track(usage: UsageData): CostResult {
    const cost = calculateCost(usage);
    
    const record: UsageRecord = {
      ...usage,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      timestamp: usage.timestamp || new Date(),
      cost,
    };
    
    this.records.push(record);
    
    // Check budget
    if (this.budget && this.onBudgetAlert) {
      const totalCost = this.getTotalCost();
      if (totalCost >= this.budget * 0.8) {
        this.onBudgetAlert(totalCost, this.budget);
      }
    }
    
    return cost;
  }

  getTotalCost(): number {
    return this.records.reduce((sum, r) => sum + r.cost.totalCost, 0);
  }

  getSummary(startDate?: Date, endDate?: Date): UsageSummary {
    let filtered = this.records;
    
    if (startDate) {
      filtered = filtered.filter(r => r.timestamp! >= startDate);
    }
    if (endDate) {
      filtered = filtered.filter(r => r.timestamp! <= endDate);
    }
    
    const byModel: UsageSummary['byModel'] = {};
    const byDay: UsageSummary['byDay'] = {};
    
    let totalCost = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    
    for (const record of filtered) {
      totalCost += record.cost.totalCost;
      totalInputTokens += record.inputTokens;
      totalOutputTokens += record.outputTokens;
      
      // By model
      if (!byModel[record.model]) {
        byModel[record.model] = { cost: 0, inputTokens: 0, outputTokens: 0, requests: 0 };
      }
      byModel[record.model].cost += record.cost.totalCost;
      byModel[record.model].inputTokens += record.inputTokens;
      byModel[record.model].outputTokens += record.outputTokens;
      byModel[record.model].requests += 1;
      
      // By day
      const day = record.timestamp!.toISOString().split('T')[0];
      byDay[day] = (byDay[day] || 0) + record.cost.totalCost;
    }
    
    return {
      totalCost,
      totalInputTokens,
      totalOutputTokens,
      requestCount: filtered.length,
      byModel,
      byDay,
    };
  }

  getRecords(): UsageRecord[] {
    return [...this.records];
  }

  clear(): void {
    this.records = [];
  }

  export(): string {
    return JSON.stringify(this.records, null, 2);
  }

  import(data: string): void {
    this.records = JSON.parse(data);
  }
}

export const tracker = new UsageTracker();
```

### 4. Persistent Storage
```typescript
// lib/cost/storage.ts
import { UsageRecord } from './tracker';

// File-based storage
import { readFileSync, writeFileSync, existsSync } from 'fs';

export class FileStorage {
  private path: string;

  constructor(path = './usage-data.json') {
    this.path = path;
  }

  save(records: UsageRecord[]): void {
    writeFileSync(this.path, JSON.stringify(records, null, 2));
  }

  load(): UsageRecord[] {
    if (!existsSync(this.path)) return [];
    return JSON.parse(readFileSync(this.path, 'utf-8'));
  }
}

// Redis storage
import { Redis } from 'ioredis';

export class RedisStorage {
  private redis: Redis;
  private key: string;

  constructor(redisUrl?: string, key = 'llm:usage') {
    this.redis = new Redis(redisUrl || process.env.REDIS_URL);
    this.key = key;
  }

  async save(records: UsageRecord[]): Promise<void> {
    await this.redis.set(this.key, JSON.stringify(records));
  }

  async load(): Promise<UsageRecord[]> {
    const data = await this.redis.get(this.key);
    return data ? JSON.parse(data) : [];
  }

  async append(record: UsageRecord): Promise<void> {
    await this.redis.rpush(`${this.key}:list`, JSON.stringify(record));
  }
}
```

### 5. Cost Optimization
```typescript
// lib/cost/optimize.ts
import { PRICING, ModelPricing } from './pricing';
import { UsageSummary } from './tracker';

export interface OptimizationSuggestion {
  currentModel: string;
  suggestedModel: string;
  estimatedSavings: number;
  savingsPercent: number;
  tradeoff: string;
}

export function suggestOptimizations(
  summary: UsageSummary
): OptimizationSuggestion[] {
  const suggestions: OptimizationSuggestion[] = [];
  
  for (const [model, usage] of Object.entries(summary.byModel)) {
    const currentPricing = PRICING[model];
    if (!currentPricing) continue;
    
    // Check for cheaper alternatives
    const alternatives = findCheaperAlternatives(model, currentPricing);
    
    for (const alt of alternatives) {
      const currentCost = usage.cost;
      const altCost = 
        (usage.inputTokens / 1000) * alt.pricing.inputPer1K +
        (usage.outputTokens / 1000) * alt.pricing.outputPer1K;
      
      if (altCost < currentCost) {
        suggestions.push({
          currentModel: model,
          suggestedModel: alt.model,
          estimatedSavings: currentCost - altCost,
          savingsPercent: ((currentCost - altCost) / currentCost) * 100,
          tradeoff: alt.tradeoff,
        });
      }
    }
  }
  
  return suggestions.sort((a, b) => b.estimatedSavings - a.estimatedSavings);
}

function findCheaperAlternatives(
  model: string,
  currentPricing: ModelPricing
): Array<{ model: string; pricing: ModelPricing; tradeoff: string }> {
  const alternatives: Array<{ model: string; pricing: ModelPricing; tradeoff: string }> = [];
  
  // GPT-4 -> GPT-3.5 Turbo
  if (model.includes('gpt-4')) {
    alternatives.push({
      model: 'gpt-3.5-turbo',
      pricing: PRICING['gpt-3.5-turbo'],
      tradeoff: 'Lower reasoning capability, but 20x cheaper',
    });
  }
  
  // Claude Opus -> Sonnet
  if (model.includes('claude-3-opus')) {
    alternatives.push({
      model: 'claude-3-sonnet',
      pricing: PRICING['claude-3-sonnet'],
      tradeoff: 'Slightly lower quality, 5x cheaper',
    });
  }
  
  // Claude Sonnet -> Haiku
  if (model.includes('claude-3-sonnet')) {
    alternatives.push({
      model: 'claude-3-haiku',
      pricing: PRICING['claude-3-haiku'],
      tradeoff: 'Faster but less capable, 12x cheaper',
    });
  }
  
  return alternatives;
}

export function generateReport(summary: UsageSummary): string {
  const suggestions = suggestOptimizations(summary);
  
  let report = `# LLM Cost Report

## Summary
- Total Cost: $${summary.totalCost.toFixed(4)}
- Total Requests: ${summary.requestCount}
- Total Tokens: ${summary.totalInputTokens + summary.totalOutputTokens}

## By Model
${Object.entries(summary.byModel)
  .map(([model, data]) => `- ${model}: $${data.cost.toFixed(4)} (${data.requests} requests)`)
  .join('\n')}

## Optimization Suggestions
${suggestions.length === 0 ? 'No suggestions at this time.' : 
  suggestions.map(s => 
    `- Switch ${s.currentModel} → ${s.suggestedModel}: Save $${s.estimatedSavings.toFixed(4)} (${s.savingsPercent.toFixed(1)}%)\n  Trade-off: ${s.tradeoff}`
  ).join('\n')}
`;

  return report;
}
```

### 6. API Middleware
```typescript
// lib/cost/middleware.ts
import { tracker } from './tracker';

// Express middleware
export function costTrackingMiddleware() {
  return (req: any, res: any, next: any) => {
    const originalJson = res.json.bind(res);
    
    res.json = (body: any) => {
      // Extract usage from OpenAI-style response
      if (body?.usage) {
        tracker.track({
          model: body.model || req.body?.model || 'unknown',
          inputTokens: body.usage.prompt_tokens || 0,
          outputTokens: body.usage.completion_tokens || 0,
          metadata: { endpoint: req.path },
        });
      }
      
      return originalJson(body);
    };
    
    next();
  };
}

// Wrapper for OpenAI client
export function wrapOpenAI(client: any) {
  const originalCreate = client.chat.completions.create.bind(client.chat.completions);
  
  client.chat.completions.create = async (...args: any[]) => {
    const response = await originalCreate(...args);
    
    if (response.usage) {
      tracker.track({
        model: response.model,
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
      });
    }
    
    return response;
  };
  
  return client;
}
```

## Interactive Prompts
1. Which providers? (multi-select: openai, anthropic, google, mistral)
2. Storage backend? (memory/file/redis)
3. Include optimization suggestions? (y/n)
4. Include API middleware? (y/n)

## Dependencies
- `ioredis` (if Redis storage)

## Output Structure
```
lib/cost/
  pricing.ts    # Model pricing data
  calculator.ts # Cost calculation
  tracker.ts    # Usage tracking
  storage.ts    # Persistence
  optimize.ts   # Optimization
  middleware.ts # API middleware
  index.ts      # Exports
```

## Success Message
```
✅ Cost calculator created!

Features:
  ✓ Multi-provider pricing
  ✓ Real-time cost tracking
  ✓ Budget alerts
  ✓ Optimization suggestions
  ✓ Usage reports
  ✓ API middleware

Usage:
  import { tracker, calculateCost, generateReport } from '@/lib/cost';

  // Track usage
  tracker.track({ model: 'gpt-4', inputTokens: 1000, outputTokens: 500 });

  // Get summary
  const summary = tracker.getSummary();
  console.log(generateReport(summary));
```
