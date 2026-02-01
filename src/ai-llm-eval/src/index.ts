/**
 * ai-llm-eval - LLM output testing and evaluation
 */

export interface EvalCase { input: string; expected?: string; assertions?: Assertion[]; }
export interface Assertion { type: 'contains' | 'not_contains' | 'matches' | 'length_lt' | 'length_gt' | 'json_valid'; value?: string | number; }
export interface EvalResult { passed: boolean; input: string; output: string; assertions: { type: string; passed: boolean; message: string }[]; }

export function evaluate(output: string, assertions: Assertion[]): { passed: boolean; results: { type: string; passed: boolean; message: string }[] } {
  const results = assertions.map(a => {
    let passed = false;
    let message = '';
    switch (a.type) {
      case 'contains': passed = output.includes(a.value as string); message = passed ? 'Contains expected text' : `Missing: ${a.value}`; break;
      case 'not_contains': passed = !output.includes(a.value as string); message = passed ? 'Does not contain forbidden text' : `Found forbidden: ${a.value}`; break;
      case 'matches': passed = new RegExp(a.value as string).test(output); message = passed ? 'Matches pattern' : 'Pattern not matched'; break;
      case 'length_lt': passed = output.length < (a.value as number); message = passed ? 'Length OK' : `Too long: ${output.length}`; break;
      case 'length_gt': passed = output.length > (a.value as number); message = passed ? 'Length OK' : `Too short: ${output.length}`; break;
      case 'json_valid': try { JSON.parse(output); passed = true; message = 'Valid JSON'; } catch { passed = false; message = 'Invalid JSON'; } break;
    }
    return { type: a.type, passed, message };
  });
  return { passed: results.every(r => r.passed), results };
}

export async function runEvalSuite(cases: EvalCase[], llmFn: (input: string) => Promise<string>): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  for (const c of cases) {
    const output = await llmFn(c.input);
    const evalResult = evaluate(output, c.assertions || []);
    results.push({ passed: evalResult.passed, input: c.input, output, assertions: evalResult.results });
  }
  return results;
}
