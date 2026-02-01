/**
 * ai-embedding
 * Generate and manage embeddings for AI applications
 * 
 * @packageDocumentation
 */

import OpenAI from 'openai';
import * as crypto from 'crypto';

// ============================================================================
// Client Setup
// ============================================================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================================================
// Types
// ============================================================================

export type EmbeddingModel =
  | 'text-embedding-3-small'
  | 'text-embedding-3-large'
  | 'text-embedding-ada-002';

export type Provider = 'openai' | 'cohere' | 'voyage';

export interface EmbeddingOptions {
  model?: EmbeddingModel;
  provider?: Provider;
  dimensions?: number;
}

export interface SimilarityResult {
  index: number;
  score: number;
  text?: string;
  metadata?: Record<string, any>;
}

// ============================================================================
// Constants
// ============================================================================

export const MODELS = {
  small: 'text-embedding-3-small' as EmbeddingModel,
  large: 'text-embedding-3-large' as EmbeddingModel,
  ada: 'text-embedding-ada-002' as EmbeddingModel,
  default: 'text-embedding-3-small' as EmbeddingModel,
};

export const MODEL_DIMENSIONS: Record<EmbeddingModel, number> = {
  'text-embedding-3-small': 1536,
  'text-embedding-3-large': 3072,
  'text-embedding-ada-002': 1536,
};

export const PRICING: Record<EmbeddingModel, number> = {
  'text-embedding-3-small': 0.00002,
  'text-embedding-3-large': 0.00013,
  'text-embedding-ada-002': 0.0001,
};

// ============================================================================
// Core Embedding Functions
// ============================================================================

/**
 * Generate embedding for a single text
 */
export async function embed(
  text: string,
  options: EmbeddingOptions = {}
): Promise<number[]> {
  const { model = MODELS.default, dimensions } = options;

  const response = await openai.embeddings.create({
    model,
    input: text,
    ...(dimensions && model !== 'text-embedding-ada-002' && { dimensions }),
  });

  return response.data[0].embedding;
}

/**
 * Generate embeddings for multiple texts
 */
export async function embedBatch(
  texts: string[],
  options: EmbeddingOptions = {}
): Promise<number[][]> {
  const { model = MODELS.default, dimensions } = options;

  const response = await openai.embeddings.create({
    model,
    input: texts,
    ...(dimensions && model !== 'text-embedding-ada-002' && { dimensions }),
  });

  return response.data.map(d => d.embedding);
}

/**
 * Generate embeddings in batches with progress callback
 */
export async function embedInBatches(
  texts: string[],
  options: EmbeddingOptions & {
    batchSize?: number;
    onProgress?: (completed: number, total: number) => void;
  } = {}
): Promise<number[][]> {
  const { batchSize = 100, onProgress, ...embedOptions } = options;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await embedBatch(batch, embedOptions);
    results.push(...embeddings);
    onProgress?.(Math.min(i + batchSize, texts.length), texts.length);
  }

  return results;
}

// ============================================================================
// Caching
// ============================================================================

const memoryCache = new Map<string, number[]>();

function hashText(text: string, model: string): string {
  return crypto.createHash('sha256').update(`${model}:${text}`).digest('hex');
}

/**
 * Generate embedding with in-memory caching
 */
export async function embedWithCache(
  text: string,
  options: EmbeddingOptions = {}
): Promise<number[]> {
  const model = options.model || MODELS.default;
  const hash = hashText(text, model);

  if (memoryCache.has(hash)) {
    return memoryCache.get(hash)!;
  }

  const embedding = await embed(text, options);
  memoryCache.set(hash, embedding);
  return embedding;
}

/**
 * Clear the embedding cache
 */
export function clearCache(): void {
  memoryCache.clear();
}

/**
 * Get cache stats
 */
export function getCacheStats(): { size: number; keys: string[] } {
  return {
    size: memoryCache.size,
    keys: Array.from(memoryCache.keys()),
  };
}

// ============================================================================
// Similarity Functions
// ============================================================================

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

  if (magnitudeA === 0 || magnitudeB === 0) return 0;

  return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Calculate Euclidean distance between two vectors
 */
export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  return Math.sqrt(a.reduce((sum, val, i) => sum + Math.pow(val - b[i], 2), 0));
}

/**
 * Calculate dot product of two vectors
 */
export function dotProduct(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  return a.reduce((sum, val, i) => sum + val * b[i], 0);
}

/**
 * Find most similar items from a list
 */
export function findMostSimilar(
  query: number[],
  candidates: Array<{ embedding: number[]; text?: string; metadata?: Record<string, any> }>,
  options: { topK?: number; minScore?: number } = {}
): SimilarityResult[] {
  const { topK = 5, minScore = 0 } = options;

  const results = candidates
    .map((candidate, index) => ({
      index,
      score: cosineSimilarity(query, candidate.embedding),
      text: candidate.text,
      metadata: candidate.metadata,
    }))
    .filter(r => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return results;
}

/**
 * Calculate similarity between two texts
 */
export async function textSimilarity(
  text1: string,
  text2: string,
  options: EmbeddingOptions = {}
): Promise<number> {
  const [emb1, emb2] = await embedBatch([text1, text2], options);
  return cosineSimilarity(emb1, emb2);
}

/**
 * Rank texts by similarity to a query
 */
export async function rankBySimilarity(
  query: string,
  texts: string[],
  options: EmbeddingOptions & { topK?: number } = {}
): Promise<Array<{ text: string; score: number; index: number }>> {
  const { topK = texts.length, ...embedOptions } = options;

  const [queryEmbedding, ...textEmbeddings] = await embedBatch([query, ...texts], embedOptions);

  return textEmbeddings
    .map((emb, index) => ({
      text: texts[index],
      score: cosineSimilarity(queryEmbedding, emb),
      index,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Normalize a vector to unit length
 */
export function normalizeVector(vector: number[]): number[] {
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  if (magnitude === 0) return vector;
  return vector.map(v => v / magnitude);
}

/**
 * Calculate the average of multiple embeddings
 */
export function averageEmbeddings(embeddings: number[][]): number[] {
  if (embeddings.length === 0) return [];

  const dim = embeddings[0].length;
  const result = new Array(dim).fill(0);

  for (const embedding of embeddings) {
    for (let i = 0; i < dim; i++) {
      result[i] += embedding[i];
    }
  }

  return result.map(v => v / embeddings.length);
}

/**
 * Reduce embedding dimensions using PCA-like approach (simple truncation)
 */
export function reduceDimensions(embedding: number[], targetDim: number): number[] {
  if (embedding.length <= targetDim) return embedding;
  return embedding.slice(0, targetDim);
}

/**
 * Get embedding model info
 */
export function getModelInfo(model: EmbeddingModel = MODELS.default): {
  model: EmbeddingModel;
  dimensions: number;
  pricePerThousand: number;
} {
  return {
    model,
    dimensions: MODEL_DIMENSIONS[model],
    pricePerThousand: PRICING[model],
  };
}

// ============================================================================
// File Storage
// ============================================================================

import * as fs from 'fs';

export interface StoredEmbedding {
  text: string;
  embedding: number[];
  model: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

/**
 * Save embeddings to a JSON file
 */
export function saveEmbeddings(
  embeddings: StoredEmbedding[],
  filepath: string
): void {
  fs.writeFileSync(filepath, JSON.stringify(embeddings, null, 2));
}

/**
 * Load embeddings from a JSON file
 */
export function loadEmbeddings(filepath: string): StoredEmbedding[] {
  if (!fs.existsSync(filepath)) return [];
  const data = fs.readFileSync(filepath, 'utf-8');
  return JSON.parse(data);
}

/**
 * Append embedding to file
 */
export function appendEmbedding(
  embedding: StoredEmbedding,
  filepath: string
): void {
  const existing = loadEmbeddings(filepath);
  existing.push(embedding);
  saveEmbeddings(existing, filepath);
}

// ============================================================================
// Cost Tracking
// ============================================================================

let totalTokens = 0;
let totalCost = 0;

export function trackUsage(tokens: number, model: EmbeddingModel): void {
  totalTokens += tokens;
  totalCost += (tokens / 1000) * PRICING[model];
}

export function getUsage(): { tokens: number; cost: number } {
  return { tokens: totalTokens, cost: totalCost };
}

export function resetUsage(): void {
  totalTokens = 0;
  totalCost = 0;
}
