# ai-cost-calc

[![npm version](https://img.shields.io/npm/v/ai-cost-calc.svg)](https://www.npmjs.com/package/ai-cost-calc)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

LLM cost calculator and usage tracking. OpenAI, Anthropic, Cohere pricing. Budget alerts, cost optimization tips.

## Quick Start

```bash
# Calculate cost
npx ai-cost-calc calc gpt-4-turbo 1000 500

# Compare models
npx ai-cost-calc compare 1000 500

# List models
npx ai-cost-calc models
```

## Features

- 💰 **Cost calculation** - Per-request cost estimates
- 📊 **Model comparison** - Find cheapest option
- 📅 **Projections** - Monthly/yearly estimates
- 🔔 **Budget tracking** - Monitor spending

## Installation

```bash
npx ai-cost-calc calc gpt-4 1000 500
npm install ai-cost-calc
```

## CLI Usage

```bash
# Calculate cost for specific usage
npx ai-cost-calc calc gpt-4-turbo 1000 500
npx ai-cost-calc calc claude-3-sonnet 5000 2000

# Compare costs across models
npx ai-cost-calc compare 1000 500
npx ai-cost-calc compare 10000 5000 --provider openai

# Project monthly costs
npx ai-cost-calc project gpt-4-turbo 100 1000 500

# Find cheapest model
npx ai-cost-calc cheapest
npx ai-cost-calc cheapest --context 100000

# List all models
npx ai-cost-calc models
```

## Programmatic Usage

```typescript
import {
  calculateCost,
  compareCosts,
  CostTracker,
  projectMonthlyCost,
  findCheapestModel,
  formatCost,
} from 'ai-cost-calc';

// Calculate single request cost
const cost = calculateCost('gpt-4-turbo', 1000, 500);
console.log(formatCost(cost.totalCost));

// Compare across models
const comparison = compareCosts(1000, 500);
console.log(comparison[0]); // Cheapest option

// Track usage
const tracker = new CostTracker(100); // $100 budget
tracker.record('gpt-4-turbo', 1000, 500);
tracker.record('claude-3-sonnet', 2000, 1000);

console.log(tracker.getTotalCost());
console.log(tracker.isOverBudget());
console.log(tracker.getReport());

// Project monthly costs
const monthly = projectMonthlyCost(100, 1000, 500, 'gpt-4-turbo');
```

## Supported Models

| Provider | Models |
|----------|--------|
| OpenAI | GPT-4, GPT-4 Turbo, GPT-4o, GPT-3.5, o1 |
| Anthropic | Claude 3 Opus, Sonnet, Haiku |
| Embeddings | text-embedding-3-small/large, ada-002 |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
