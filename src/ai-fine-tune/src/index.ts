/**
 * ai-fine-tune - Fine-tuning dataset preparation
 */

export interface TrainingExample { messages: { role: 'system' | 'user' | 'assistant'; content: string }[] }

export function toJSONL(examples: TrainingExample[]): string {
  return examples.map(e => JSON.stringify(e)).join('\n');
}

export function validateExample(example: TrainingExample): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!example.messages || !Array.isArray(example.messages)) errors.push('messages must be array');
  else {
    if (!example.messages.some(m => m.role === 'assistant')) errors.push('Must have assistant message');
    for (const m of example.messages) {
      if (!['system', 'user', 'assistant'].includes(m.role)) errors.push(`Invalid role: ${m.role}`);
      if (!m.content || typeof m.content !== 'string') errors.push('Content must be string');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function splitDataset<T>(data: T[], trainRatio = 0.8): { train: T[]; test: T[] } {
  const shuffled = [...data].sort(() => Math.random() - 0.5);
  const splitIdx = Math.floor(shuffled.length * trainRatio);
  return { train: shuffled.slice(0, splitIdx), test: shuffled.slice(splitIdx) };
}
