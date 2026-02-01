/**
 * ai-model-deploy - Deploy ML models to cloud platforms
 */

export function generateReplicateClient(): string {
  return `// Replicate Client
import Replicate from 'replicate';

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

export async function runModel(model: string, input: Record<string, any>) {
  return await replicate.run(model, { input });
}`;
}

export function generateHuggingFaceClient(): string {
  return `// HuggingFace Inference Client
import { HfInference } from '@huggingface/inference';

const hf = new HfInference(process.env.HUGGINGFACE_TOKEN);

export async function textGeneration(model: string, prompt: string) {
  return await hf.textGeneration({ model, inputs: prompt });
}`;
}

export function generateModalConfig(): string {
  return `# Modal deployment config
from modal import Image, Stub, gpu

stub = Stub("my-model")
image = Image.debian_slim().pip_install("transformers", "torch")

@stub.function(image=image, gpu=gpu.A10G())
def inference(prompt: str):
    from transformers import pipeline
    pipe = pipeline("text-generation", model="gpt2")
    return pipe(prompt)`;
}
