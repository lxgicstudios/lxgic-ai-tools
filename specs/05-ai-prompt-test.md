# ai-prompt-test

## Purpose
Unit test prompts with assertions, variable injection, and regression detection. Catch prompt regressions before they hit production.

## Usage
```bash
npx ai-prompt-test
npx ai-prompt-test init
npx ai-prompt-test run
npx ai-prompt-test run --watch
```

## What It Generates

### 1. Prompt Definition Format
```typescript
// prompts/summarize.prompt.ts
import { definePrompt } from '@/lib/prompt-test';

export default definePrompt({
  name: 'summarize',
  version: '1.0.0',
  
  template: `Summarize the following text in {{style}} style.
Keep it under {{maxWords}} words.

Text:
{{text}}

Summary:`,

  variables: {
    style: { type: 'string', enum: ['casual', 'formal', 'technical'] },
    maxWords: { type: 'number', default: 100 },
    text: { type: 'string', required: true },
  },
  
  tests: [
    {
      name: 'casual summary',
      vars: { style: 'casual', text: 'Long article...' },
      assert: [
        { type: 'maxLength', value: 500 },
        { type: 'notContains', value: 'pursuant' },
      ],
    },
    {
      name: 'formal summary',
      vars: { style: 'formal', text: 'Long article...' },
      assert: [
        { type: 'notContains', value: 'gonna' },
        { type: 'llmRubric', value: 'Output should be professional' },
      ],
    },
  ],
});
```

### 2. Assertion Types
```typescript
// lib/prompt-test/assertions.ts
export type Assertion =
  | { type: 'contains'; value: string }
  | { type: 'notContains'; value: string }
  | { type: 'matches'; value: string } // regex
  | { type: 'minLength'; value: number }
  | { type: 'maxLength'; value: number }
  | { type: 'isJson' }
  | { type: 'jsonSchema'; value: object }
  | { type: 'equals'; value: string }
  | { type: 'startsWith'; value: string }
  | { type: 'endsWith'; value: string }
  | { type: 'llmRubric'; value: string } // LLM judges against rubric
  | { type: 'similarity'; value: string; threshold: number }
  | { type: 'custom'; fn: (output: string) => boolean };
```

### 3. Test Runner
```typescript
// lib/prompt-test/runner.ts
export async function runPromptTests(
  promptPath: string,
  options?: { provider?: string; model?: string }
): Promise<TestResult[]> {
  const prompt = await loadPrompt(promptPath);
  const results: TestResult[] = [];
  
  for (const test of prompt.tests) {
    const rendered = renderTemplate(prompt.template, test.vars);
    const output = await generateCompletion(rendered, options);
    
    const assertions = await evaluateAssertions(output, test.assert);
    const passed = assertions.every(a => a.passed);
    
    results.push({
      name: test.name,
      input: rendered,
      output,
      assertions,
      passed,
    });
  }
  
  return results;
}
```

### 4. Snapshot Testing
```typescript
// lib/prompt-test/snapshot.ts
export async function compareToSnapshot(
  promptName: string,
  testName: string,
  output: string
): Promise<{ changed: boolean; diff?: string }> {
  const snapshotPath = `__snapshots__/${promptName}/${testName}.txt`;
  
  if (!existsSync(snapshotPath)) {
    await saveSnapshot(snapshotPath, output);
    return { changed: false };
  }
  
  const expected = await readSnapshot(snapshotPath);
  if (output === expected) return { changed: false };
  
  return {
    changed: true,
    diff: generateDiff(expected, output),
  };
}
```

### 5. Variable Injection
```typescript
// lib/prompt-test/template.ts
export function renderTemplate(
  template: string,
  variables: Record<string, any>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in variables)) throw new Error(`Missing variable: ${key}`);
    return String(variables[key]);
  });
}
```

### 6. Config File
```typescript
// prompt-test.config.ts
export default {
  promptsDir: './prompts',
  snapshotsDir: './__snapshots__',
  provider: 'openai',
  model: 'gpt-4-turbo-preview',
  parallel: 3,
  timeout: 30000,
};
```

### 7. CLI Output
```
Running prompt tests...

prompts/summarize.prompt.ts
  ✓ casual summary (1.2s)
  ✓ formal summary (1.4s)

prompts/translate.prompt.ts
  ✓ english to spanish (0.9s)
  ✗ english to japanese
    - assertion failed: contains "です"
    - output: "This is a translation..."

3 passed, 1 failed
```

## Interactive Prompts
1. Where to store prompts? (default: ./prompts)
2. Default LLM provider? (openai/anthropic)
3. Include snapshot testing? (y/n)
4. Create sample prompt? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `commander` (CLI)
- `chokidar` (watch mode)
- `diff` (snapshot diffs)

## Output Structure
```
lib/prompt-test/
  types.ts       # Type definitions
  runner.ts      # Test runner
  assertions.ts  # Assertion logic
  template.ts    # Variable injection
  snapshot.ts    # Snapshot testing
prompts/
  example.prompt.ts
prompt-test.config.ts
```

## Success Message
```
✅ Prompt testing framework created!

Commands:
  npx ai-prompt-test run       # Run all tests
  npx ai-prompt-test run -w    # Watch mode
  npx ai-prompt-test update    # Update snapshots

Created sample prompt at prompts/example.prompt.ts

Write tests alongside your prompts to catch regressions!
```
