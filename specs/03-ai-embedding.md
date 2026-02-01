# ai-embedding

## Purpose
Generate and manage embeddings for text, images, and other content. Provides utilities for batch processing, caching, and comparing embeddings.

## Usage
```bash
npx ai-embedding
npx ai-embedding --provider openai --model text-embedding-3-large
npx ai-embedding --provider cohere --batch
```

## Supported Providers
- **OpenAI** - text-embedding-3-small, text-embedding-3-large, text-embedding-ada-002
- **Cohere** - embed-english-v3.0, embed-multilingual-v3.0
- **Voyage AI** - voyage-large-2, voyage-code-2
- **HuggingFace** - Local models via transformers
- **Ollama** - Local embeddings (nomic-embed-text, etc.)

## What It Generates

### 1. Embedding Client
```typescript
// lib/embeddings/client.ts
import OpenAI from 'openai';

const openai = new OpenAI();

export async function embed(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  return response.data[0].embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
  });
  return response.data.map(d => d.embedding);
}
```

### 2. Embedding Cache
```typescript
// lib/embeddings/cache.ts
import { createHash } from 'crypto';

const cache = new Map<string, number[]>();

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export async function embedWithCache(text: string): Promise<number[]> {
  const hash = hashText(text);
  if (cache.has(hash)) return cache.get(hash)!;
  
  const embedding = await embed(text);
  cache.set(hash, embedding);
  return embedding;
}

// Optional: Redis/file-based cache
export async function embedWithPersistentCache(text: string): Promise<number[]> { ... }
```

### 3. Similarity Functions
```typescript
// lib/embeddings/similarity.ts
export function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dotProduct / (magnitudeA * magnitudeB);
}

export function euclideanDistance(a: number[], b: number[]): number {
  return Math.sqrt(a.reduce((sum, val, i) => sum + Math.pow(val - b[i], 2), 0));
}

export function findMostSimilar(
  query: number[],
  candidates: { id: string; embedding: number[] }[],
  topK = 5
): { id: string; score: number }[] {
  return candidates
    .map(c => ({ id: c.id, score: cosineSimilarity(query, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
```

### 4. Batch Processing
```typescript
// lib/embeddings/batch.ts
export async function embedInBatches(
  texts: string[],
  batchSize = 100,
  onProgress?: (completed: number, total: number) => void
): Promise<number[][]> {
  const results: number[][] = [];
  
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await embedBatch(batch);
    results.push(...embeddings);
    onProgress?.(Math.min(i + batchSize, texts.length), texts.length);
  }
  
  return results;
}
```

### 5. Dimension Reduction (optional)
```typescript
// lib/embeddings/reduce.ts
// PCA or other dimensionality reduction for visualization
export function reduceDimensions(embeddings: number[][], targetDim: number): number[][] { ... }
```

### 6. CLI Script
```typescript
// scripts/embed.ts
// Embed files/text from command line
// npx ts-node scripts/embed.ts --input data.json --output embeddings.json
```

## Interactive Prompts
1. Which embedding provider? (list)
2. Which model? (provider-specific list)
3. Include caching layer? (y/n)
4. Include batch processing? (y/n)
5. Include similarity functions? (y/n)
6. Include CLI script? (y/n)

## Dependencies
- `openai` / `cohere-ai` / `@huggingface/inference`
- Optional: `ioredis` for Redis cache

## Output Structure
```
lib/embeddings/
  client.ts      # Core embedding functions
  cache.ts       # Caching layer
  similarity.ts  # Comparison functions
  batch.ts       # Batch processing
  index.ts       # Unified export
scripts/
  embed.ts       # CLI tool
```

## Success Message
```
✅ Embedding utilities created!

Provider: OpenAI
Model: text-embedding-3-small
Dimensions: 1536

Features:
  ✓ Single & batch embedding
  ✓ In-memory cache
  ✓ Cosine similarity
  ✓ CLI script

Usage:
  import { embed, cosineSimilarity } from '@/lib/embeddings';
  
  const vec1 = await embed("Hello world");
  const vec2 = await embed("Hi there");
  const similarity = cosineSimilarity(vec1, vec2);
```
