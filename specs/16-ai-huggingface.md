# ai-huggingface

## Purpose
Integrate HuggingFace models and APIs - Inference API, local transformers, and Hub utilities for model discovery and deployment.

## Usage
```bash
npx ai-huggingface
npx ai-huggingface --features inference,embeddings,local
npx ai-huggingface --task text-generation
```

## What It Generates

### 1. Inference API Client
```typescript
// lib/huggingface/client.ts
import { HfInference } from '@huggingface/inference';

export const hf = new HfInference(process.env.HF_TOKEN);

// Available task types
export type HFTask =
  | 'text-generation'
  | 'text2text-generation'
  | 'summarization'
  | 'translation'
  | 'question-answering'
  | 'fill-mask'
  | 'sentence-similarity'
  | 'feature-extraction'
  | 'text-classification'
  | 'token-classification'
  | 'image-to-text'
  | 'image-classification';
```

### 2. Text Generation
```typescript
// lib/huggingface/generate.ts
import { hf } from './client';

export interface GenerateOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  repetitionPenalty?: number;
}

const DEFAULT_MODEL = 'mistralai/Mistral-7B-Instruct-v0.2';

export async function generate(
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  const {
    model = DEFAULT_MODEL,
    maxTokens = 500,
    temperature = 0.7,
    topP = 0.95,
    repetitionPenalty = 1.1,
  } = options;

  const response = await hf.textGeneration({
    model,
    inputs: prompt,
    parameters: {
      max_new_tokens: maxTokens,
      temperature,
      top_p: topP,
      repetition_penalty: repetitionPenalty,
      return_full_text: false,
    },
  });

  return response.generated_text;
}

// Streaming generation
export async function* streamGenerate(
  prompt: string,
  options: GenerateOptions = {}
): AsyncGenerator<string> {
  const stream = hf.textGenerationStream({
    model: options.model || DEFAULT_MODEL,
    inputs: prompt,
    parameters: {
      max_new_tokens: options.maxTokens || 500,
      temperature: options.temperature || 0.7,
    },
  });

  for await (const chunk of stream) {
    if (chunk.token?.text) {
      yield chunk.token.text;
    }
  }
}
```

### 3. Embeddings
```typescript
// lib/huggingface/embeddings.ts
import { hf } from './client';

const EMBEDDING_MODEL = 'sentence-transformers/all-MiniLM-L6-v2';

export async function embed(text: string): Promise<number[]> {
  const response = await hf.featureExtraction({
    model: EMBEDDING_MODEL,
    inputs: text,
  });
  
  // Response is nested array for single input
  return Array.isArray(response[0]) ? response[0] : response as number[];
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const response = await hf.featureExtraction({
    model: EMBEDDING_MODEL,
    inputs: texts,
  });
  
  return response as number[][];
}

// Sentence similarity
export async function similarity(
  sentence: string,
  comparisons: string[]
): Promise<number[]> {
  const response = await hf.sentenceSimilarity({
    model: EMBEDDING_MODEL,
    inputs: {
      source_sentence: sentence,
      sentences: comparisons,
    },
  });
  
  return response;
}
```

### 4. Specialized Tasks
```typescript
// lib/huggingface/tasks.ts
import { hf } from './client';

// Summarization
export async function summarize(
  text: string,
  options?: { maxLength?: number; minLength?: number }
): Promise<string> {
  const response = await hf.summarization({
    model: 'facebook/bart-large-cnn',
    inputs: text,
    parameters: {
      max_length: options?.maxLength || 150,
      min_length: options?.minLength || 30,
    },
  });
  
  return response.summary_text;
}

// Translation
export async function translate(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const model = `Helsinki-NLP/opus-mt-${sourceLang}-${targetLang}`;
  
  const response = await hf.translation({
    model,
    inputs: text,
  });
  
  return response.translation_text;
}

// Question Answering
export async function qa(
  question: string,
  context: string
): Promise<{ answer: string; score: number }> {
  const response = await hf.questionAnswering({
    model: 'deepset/roberta-base-squad2',
    inputs: { question, context },
  });
  
  return {
    answer: response.answer,
    score: response.score,
  };
}

// Text Classification
export async function classify(
  text: string,
  labels?: string[]
): Promise<Array<{ label: string; score: number }>> {
  if (labels) {
    // Zero-shot classification
    const response = await hf.zeroShotClassification({
      model: 'facebook/bart-large-mnli',
      inputs: text,
      parameters: { candidate_labels: labels },
    });
    return response.labels.map((label, i) => ({
      label,
      score: response.scores[i],
    }));
  }
  
  // Standard classification
  const response = await hf.textClassification({
    model: 'distilbert-base-uncased-finetuned-sst-2-english',
    inputs: text,
  });
  
  return response;
}

// Named Entity Recognition
export async function ner(text: string): Promise<Array<{
  entity: string;
  word: string;
  score: number;
  start: number;
  end: number;
}>> {
  const response = await hf.tokenClassification({
    model: 'dslim/bert-base-NER',
    inputs: text,
  });
  
  return response;
}
```

### 5. Image Tasks
```typescript
// lib/huggingface/image.ts
import { hf } from './client';

// Image captioning
export async function captionImage(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  
  const result = await hf.imageToText({
    model: 'Salesforce/blip-image-captioning-large',
    data: blob,
  });
  
  return result.generated_text;
}

// Image classification
export async function classifyImage(
  imageUrl: string
): Promise<Array<{ label: string; score: number }>> {
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  
  const result = await hf.imageClassification({
    model: 'google/vit-base-patch16-224',
    data: blob,
  });
  
  return result;
}

// Object detection
export async function detectObjects(imageUrl: string): Promise<Array<{
  label: string;
  score: number;
  box: { xmin: number; ymin: number; xmax: number; ymax: number };
}>> {
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  
  return hf.objectDetection({
    model: 'facebook/detr-resnet-50',
    data: blob,
  });
}
```

### 6. Hub Utilities
```typescript
// lib/huggingface/hub.ts
import { listModels, modelInfo, listDatasets } from '@huggingface/hub';

export async function searchModels(
  query: string,
  options?: {
    task?: string;
    library?: string;
    limit?: number;
  }
): Promise<Array<{ id: string; downloads: number; likes: number }>> {
  const models = [];
  
  for await (const model of listModels({
    search: { query },
    task: options?.task,
    library: options?.library,
    limit: options?.limit || 10,
  })) {
    models.push({
      id: model.id,
      downloads: model.downloads,
      likes: model.likes,
    });
  }
  
  return models;
}

export async function getModelInfo(modelId: string) {
  const info = await modelInfo({ name: modelId });
  return {
    id: info.id,
    downloads: info.downloads,
    likes: info.likes,
    tags: info.tags,
    pipeline_tag: info.pipeline_tag,
    library_name: info.library_name,
  };
}

export async function searchDatasets(query: string, limit = 10) {
  const datasets = [];
  
  for await (const dataset of listDatasets({ search: { query }, limit })) {
    datasets.push({
      id: dataset.id,
      downloads: dataset.downloads,
      likes: dataset.likes,
    });
  }
  
  return datasets;
}
```

### 7. Local Model Loading (Transformers.js)
```typescript
// lib/huggingface/local.ts
// Note: This uses transformers.js for browser/Node local inference

import { pipeline, env } from '@xenova/transformers';

// Configure cache location
env.cacheDir = './.cache/transformers';

// Lazy-loaded pipelines
const pipelines: Record<string, any> = {};

async function getPipeline(task: string, model?: string) {
  const key = `${task}:${model || 'default'}`;
  if (!pipelines[key]) {
    pipelines[key] = await pipeline(task, model);
  }
  return pipelines[key];
}

export async function localGenerate(prompt: string): Promise<string> {
  const generator = await getPipeline('text-generation', 'Xenova/gpt2');
  const result = await generator(prompt, { max_new_tokens: 100 });
  return result[0].generated_text;
}

export async function localEmbed(text: string): Promise<number[]> {
  const extractor = await getPipeline(
    'feature-extraction',
    'Xenova/all-MiniLM-L6-v2'
  );
  const result = await extractor(text, { pooling: 'mean', normalize: true });
  return Array.from(result.data);
}

export async function localClassify(text: string): Promise<Array<{
  label: string;
  score: number;
}>> {
  const classifier = await getPipeline(
    'sentiment-analysis',
    'Xenova/distilbert-base-uncased-finetuned-sst-2-english'
  );
  return classifier(text);
}
```

## Interactive Prompts
1. Which features? (multi-select: inference-api, embeddings, tasks, images, hub, local)
2. Default text generation model?
3. Include local inference (transformers.js)? (y/n)
4. TypeScript or JavaScript?

## Dependencies
- `@huggingface/inference`
- `@huggingface/hub` (if hub features)
- `@xenova/transformers` (if local inference)

## Output Structure
```
lib/huggingface/
  client.ts      # Base client
  generate.ts    # Text generation
  embeddings.ts  # Embeddings
  tasks.ts       # Specialized tasks
  image.ts       # Image tasks
  hub.ts         # Hub utilities
  local.ts       # Local inference
  index.ts       # Exports
```

## Success Message
```
✅ HuggingFace integration ready!

Features:
  ✓ Inference API (text, embeddings, tasks)
  ✓ Image processing
  ✓ Hub model search
  ✓ Local inference (transformers.js)

Usage:
  import { generate, embed, summarize } from '@/lib/huggingface';
  
  const text = await generate("Once upon a time");
  const embedding = await embed("Hello world");
  const summary = await summarize(longText);

Set HF_TOKEN in your .env file.
```
