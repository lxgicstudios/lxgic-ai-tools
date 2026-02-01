/**
 * ai-semantic-search
 * Semantic search implementation for AI applications
 * 
 * @packageDocumentation
 */

import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ============================================================================
// Types
// ============================================================================

export interface Document {
  id: string;
  content: string;
  metadata?: Record<string, any>;
}

export interface IndexedDocument extends Document {
  embedding: number[];
}

export interface SearchResult {
  document: Document;
  score: number;
  highlights?: string[];
}

export interface SearchOptions {
  topK?: number;
  minScore?: number;
  filter?: (doc: Document) => boolean;
  rerank?: boolean;
}

// ============================================================================
// Embedding
// ============================================================================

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

// ============================================================================
// Similarity
// ============================================================================

export function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dotProduct / (magnitudeA * magnitudeB);
}

// ============================================================================
// Search Index
// ============================================================================

export class SemanticSearchIndex {
  private documents: IndexedDocument[] = [];

  /**
   * Add documents to the index
   */
  async add(docs: Document[]): Promise<void> {
    const embeddings = await embedBatch(docs.map(d => d.content));
    
    for (let i = 0; i < docs.length; i++) {
      this.documents.push({
        ...docs[i],
        embedding: embeddings[i],
      });
    }
  }

  /**
   * Add a single document
   */
  async addOne(doc: Document): Promise<void> {
    const embedding = await embed(doc.content);
    this.documents.push({ ...doc, embedding });
  }

  /**
   * Search the index
   */
  async search(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    const { topK = 10, minScore = 0, filter, rerank = false } = options;

    const queryEmbedding = await embed(query);

    let results: SearchResult[] = this.documents
      .filter(doc => !filter || filter(doc))
      .map(doc => ({
        document: { id: doc.id, content: doc.content, metadata: doc.metadata },
        score: cosineSimilarity(queryEmbedding, doc.embedding),
      }))
      .filter(r => r.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    if (rerank && results.length > 0) {
      results = await this.rerank(query, results);
    }

    return results;
  }

  /**
   * Rerank results using LLM
   */
  private async rerank(query: string, results: SearchResult[]): Promise<SearchResult[]> {
    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a search result ranker. Given a query and search results, return the indices in order of relevance (most relevant first). Return only comma-separated numbers.',
        },
        {
          role: 'user',
          content: `Query: ${query}\n\nResults:\n${results.map((r, i) => `${i}: ${r.document.content.slice(0, 200)}`).join('\n')}`,
        },
      ],
      max_tokens: 100,
    });

    const ranking = response.choices[0].message.content?.split(',').map(s => parseInt(s.trim())) || [];
    
    return ranking
      .filter(i => i >= 0 && i < results.length)
      .map((i, newRank): SearchResult => ({
        document: results[i].document,
        score: 1 - (newRank / ranking.length),
      }));
  }

  /**
   * Get document by ID
   */
  get(id: string): Document | undefined {
    const doc = this.documents.find(d => d.id === id);
    return doc ? { id: doc.id, content: doc.content, metadata: doc.metadata } : undefined;
  }

  /**
   * Remove document by ID
   */
  remove(id: string): boolean {
    const index = this.documents.findIndex(d => d.id === id);
    if (index !== -1) {
      this.documents.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Clear the index
   */
  clear(): void {
    this.documents = [];
  }

  /**
   * Get document count
   */
  get size(): number {
    return this.documents.length;
  }

  /**
   * Export index to JSON
   */
  export(): string {
    return JSON.stringify(this.documents);
  }

  /**
   * Import index from JSON
   */
  import(json: string): void {
    this.documents = JSON.parse(json);
  }
}

// ============================================================================
// Hybrid Search (BM25 + Semantic)
// ============================================================================

export function bm25Score(
  query: string,
  document: string,
  avgDocLength: number,
  k1 = 1.5,
  b = 0.75
): number {
  const queryTerms = query.toLowerCase().split(/\s+/);
  const docTerms = document.toLowerCase().split(/\s+/);
  const docLength = docTerms.length;

  const termFreq = new Map<string, number>();
  for (const term of docTerms) {
    termFreq.set(term, (termFreq.get(term) || 0) + 1);
  }

  let score = 0;
  for (const term of queryTerms) {
    const tf = termFreq.get(term) || 0;
    if (tf > 0) {
      const idf = Math.log(1 + 1); // Simplified IDF
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLength / avgDocLength)));
      score += idf * tfNorm;
    }
  }

  return score;
}

export class HybridSearchIndex extends SemanticSearchIndex {
  private avgDocLength = 0;

  async add(docs: Document[]): Promise<void> {
    await super.add(docs);
    this.updateAvgLength();
  }

  private updateAvgLength(): void {
    const allDocs = (this as any).documents as IndexedDocument[];
    if (allDocs.length === 0) {
      this.avgDocLength = 0;
      return;
    }
    const totalLength = allDocs.reduce((sum, d) => sum + d.content.split(/\s+/).length, 0);
    this.avgDocLength = totalLength / allDocs.length;
  }

  async hybridSearch(
    query: string,
    options: SearchOptions & { alpha?: number } = {}
  ): Promise<SearchResult[]> {
    const { alpha = 0.5, ...searchOptions } = options;

    // Get semantic results
    const semanticResults = await super.search(query, { ...searchOptions, topK: 100 });

    // Calculate BM25 scores
    const hybridResults = semanticResults.map(result => {
      const bm25 = bm25Score(query, result.document.content, this.avgDocLength);
      const maxBm25 = Math.max(...semanticResults.map(r => bm25Score(query, r.document.content, this.avgDocLength)));
      const normalizedBm25 = maxBm25 > 0 ? bm25 / maxBm25 : 0;

      return {
        ...result,
        score: alpha * result.score + (1 - alpha) * normalizedBm25,
      };
    });

    return hybridResults
      .sort((a, b) => b.score - a.score)
      .slice(0, searchOptions.topK || 10);
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createSearchIndex(): SemanticSearchIndex {
  return new SemanticSearchIndex();
}

export function createHybridSearchIndex(): HybridSearchIndex {
  return new HybridSearchIndex();
}
