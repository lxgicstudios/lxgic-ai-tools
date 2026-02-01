/**
 * ai-huggingface - HuggingFace integration
 */

export function generateHFClient(): string {
  return `// HuggingFace Inference Client
import { HfInference } from '@huggingface/inference';

const hf = new HfInference(process.env.HUGGINGFACE_TOKEN);

export async function textGeneration(model: string, prompt: string, options?: { maxNewTokens?: number }) {
  return await hf.textGeneration({ model, inputs: prompt, parameters: { max_new_tokens: options?.maxNewTokens || 100 } });
}

export async function textClassification(model: string, text: string) {
  return await hf.textClassification({ model, inputs: text });
}

export async function summarization(model: string, text: string) {
  return await hf.summarization({ model, inputs: text });
}

export async function embedding(model: string, text: string) {
  return await hf.featureExtraction({ model, inputs: text });
}`;
}
