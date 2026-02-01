# ai-llm-eval

## Purpose
Test and evaluate LLM outputs with assertions, metrics, and automated scoring. Essential for maintaining quality in AI applications.

## Usage
```bash
npx ai-llm-eval
npx ai-llm-eval --template qa-accuracy
npx ai-llm-eval init  # Create eval config
npx ai-llm-eval run   # Run evaluations
```

## What It Generates

### 1. Eval Configuration
```typescript
// eval.config.ts
import { EvalConfig } from './lib/eval/types';

export default {
  provider: 'openai',
  model: 'gpt-4-turbo-preview',
  evaluators: ['relevance', 'factuality', 'coherence'],
  testSets: ['./evals/qa-tests.json'],
  output: './eval-results',
  parallel: 5,
} satisfies EvalConfig;
```

### 2. Test Set Schema
```typescript
// lib/eval/types.ts
export interface TestCase {
  id: string;
  input: string;
  expectedOutput?: string;
  context?: string;
  metadata?: Record<string, any>;
}

export interface EvalResult {
  testId: string;
  input: string;
  output: string;
  scores: {
    relevance?: number;
    factuality?: number;
    coherence?: number;
    custom?: Record<string, number>;
  };
  passed: boolean;
  latencyMs: number;
}
```

### 3. Built-in Evaluators
```typescript
// lib/eval/evaluators/relevance.ts
export async function evaluateRelevance(
  input: string,
  output: string,
  context?: string
): Promise<number> {
  // Uses LLM-as-judge pattern
  const prompt = `Rate the relevance of this response on a scale of 1-5.
  
Question: ${input}
Response: ${output}
${context ? `Context: ${context}` : ''}

Score (1-5):`;

  const score = await llmScore(prompt);
  return score / 5; // Normalize to 0-1
}

// lib/eval/evaluators/factuality.ts
export async function evaluateFactuality(...) { ... }

// lib/eval/evaluators/coherence.ts
export async function evaluateCoherence(...) { ... }
```

### 4. Custom Evaluator Template
```typescript
// lib/eval/evaluators/custom.ts
import { Evaluator } from '../types';

export const customEvaluator: Evaluator = {
  name: 'custom-metric',
  description: 'Your custom evaluation logic',
  
  async evaluate(input, output, expected, context) {
    // Your logic here
    // Return score between 0 and 1
    return 0.85;
  },
};
```

### 5. Assertion Helpers
```typescript
// lib/eval/assertions.ts
export function assertContains(output: string, substring: string): boolean {
  return output.toLowerCase().includes(substring.toLowerCase());
}

export function assertNotContains(output: string, substring: string): boolean {
  return !output.toLowerCase().includes(substring.toLowerCase());
}

export function assertLength(output: string, min: number, max: number): boolean {
  return output.length >= min && output.length <= max;
}

export function assertJson(output: string): boolean {
  try { JSON.parse(output); return true; } catch { return false; }
}

export function assertMatches(output: string, pattern: RegExp): boolean {
  return pattern.test(output);
}
```

### 6. Eval Runner
```typescript
// lib/eval/runner.ts
export async function runEvals(config: EvalConfig): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  
  for (const testSetPath of config.testSets) {
    const testSet = await loadTestSet(testSetPath);
    
    for (const test of testSet) {
      const start = Date.now();
      const output = await generateOutput(test.input, config);
      const latencyMs = Date.now() - start;
      
      const scores = await evaluateOutput(test, output, config.evaluators);
      const passed = Object.values(scores).every(s => s >= 0.7);
      
      results.push({ testId: test.id, input: test.input, output, scores, passed, latencyMs });
    }
  }
  
  return results;
}
```

### 7. Report Generator
```typescript
// lib/eval/report.ts
export function generateReport(results: EvalResult[]): string {
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  const avgLatency = results.reduce((sum, r) => sum + r.latencyMs, 0) / total;
  
  return `
# Evaluation Report

**Pass Rate:** ${passed}/${total} (${(passed/total*100).toFixed(1)}%)
**Avg Latency:** ${avgLatency.toFixed(0)}ms

## Score Breakdown
| Metric | Average | Min | Max |
|--------|---------|-----|-----|
${generateMetricRows(results)}

## Failed Tests
${results.filter(r => !r.passed).map(formatFailedTest).join('\n')}
`;
}
```

### 8. CLI Commands
```bash
# Initialize eval config
npx ai-llm-eval init

# Run evaluations
npx ai-llm-eval run

# Run specific test set
npx ai-llm-eval run --tests ./evals/specific.json

# Generate HTML report
npx ai-llm-eval report --format html
```

## Interactive Prompts
1. Which LLM provider for testing? (openai/anthropic/etc)
2. Which evaluators to include? (multi-select)
3. Create sample test set? (y/n)
4. Output format? (json/markdown/html)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `commander` (CLI)
- `chalk` (output formatting)

## Output Structure
```
lib/eval/
  types.ts         # Type definitions
  runner.ts        # Test runner
  report.ts        # Report generation
  assertions.ts    # Assertion helpers
  evaluators/
    relevance.ts
    factuality.ts
    coherence.ts
    custom.ts
evals/
  sample-tests.json
eval.config.ts
```

## Success Message
```
✅ LLM evaluation framework created!

Evaluators:
  ✓ Relevance (LLM-as-judge)
  ✓ Factuality (LLM-as-judge)
  ✓ Coherence (LLM-as-judge)
  ✓ Custom template

Commands:
  npx ai-llm-eval run    # Run all tests
  npx ai-llm-eval report # Generate report

Created sample test set at evals/sample-tests.json
```
