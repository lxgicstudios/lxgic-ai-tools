# ai-semantic-search

## Purpose
Implement semantic search for applications - search by meaning, not just keywords. Generates embedding pipeline, search API, and optional UI.

## Usage
```bash
npx ai-semantic-search
npx ai-semantic-search --vector supabase --framework nextjs
npx ai-semantic-search --with-ui
```

## What It Generates

### 1. Search Index Builder
```typescript
// lib/search/indexer.ts
import { generateEmbedding } from './embeddings';
import { vectorStore } from './vector-store';

export interface Indexable {
  id: string;
  content: string;
  metadata?: Record<string, any>;
}

export async function indexDocuments(documents: Indexable[]) {
  console.log(`Indexing ${documents.length} documents...`);
  
  const batchSize = 100;
  for (let i = 0; i < documents.length; i += batchSize) {
    const batch = documents.slice(i, i + batchSize);
    
    const embeddings = await Promise.all(
      batch.map(doc => generateEmbedding(doc.content))
    );
    
    await vectorStore.upsert(
      batch.map((doc, idx) => ({
        id: doc.id,
        values: embeddings[idx],
        metadata: { ...doc.metadata, content: doc.content },
      }))
    );
    
    console.log(`Indexed ${Math.min(i + batchSize, documents.length)}/${documents.length}`);
  }
}

export async function removeFromIndex(ids: string[]) {
  await vectorStore.delete(ids);
}
```

### 2. Search Function
```typescript
// lib/search/search.ts
import { generateEmbedding } from './embeddings';
import { vectorStore } from './vector-store';

export interface SearchResult {
  id: string;
  content: string;
  score: number;
  metadata: Record<string, any>;
}

export interface SearchOptions {
  topK?: number;
  minScore?: number;
  filter?: Record<string, any>;
}

export async function search(
  query: string,
  options: SearchOptions = {}
): Promise<SearchResult[]> {
  const { topK = 10, minScore = 0.7, filter } = options;
  
  const queryEmbedding = await generateEmbedding(query);
  
  const results = await vectorStore.query({
    vector: queryEmbedding,
    topK,
    filter,
    includeMetadata: true,
  });
  
  return results
    .filter(r => r.score >= minScore)
    .map(r => ({
      id: r.id,
      content: r.metadata.content,
      score: r.score,
      metadata: r.metadata,
    }));
}
```

### 3. Hybrid Search (Semantic + Keyword)
```typescript
// lib/search/hybrid.ts
export async function hybridSearch(
  query: string,
  options: HybridSearchOptions = {}
): Promise<SearchResult[]> {
  const { semanticWeight = 0.7, keywordWeight = 0.3 } = options;
  
  // Semantic search
  const semanticResults = await search(query, options);
  
  // Keyword search (if database supports full-text)
  const keywordResults = await fullTextSearch(query, options);
  
  // Merge and re-rank
  return mergeResults(semanticResults, keywordResults, {
    semanticWeight,
    keywordWeight,
  });
}
```

### 4. API Route
```typescript
// app/api/search/route.ts
import { search } from '@/lib/search';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q');
  const limit = parseInt(searchParams.get('limit') || '10');
  
  if (!query) {
    return Response.json({ error: 'Query required' }, { status: 400 });
  }
  
  const results = await search(query, { topK: limit });
  
  return Response.json({ results, query });
}

// POST for complex queries with filters
export async function POST(req: Request) {
  const { query, filters, options } = await req.json();
  
  const results = await search(query, { ...options, filter: filters });
  
  return Response.json({ results, query });
}
```

### 5. Search UI Component
```tsx
// components/search/SearchBox.tsx
'use client';

import { useState, useCallback } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { SearchResults } from './SearchResults';

export function SearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  
  const debouncedQuery = useDebounce(query, 300);
  
  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setResults([]);
      return;
    }
    
    setIsLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then(res => res.json())
      .then(data => setResults(data.results))
      .finally(() => setIsLoading(false));
  }, [debouncedQuery]);
  
  return (
    <div className="w-full max-w-2xl">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search..."
        className="w-full px-4 py-2 border rounded-lg"
      />
      {isLoading && <Spinner />}
      <SearchResults results={results} query={query} />
    </div>
  );
}

// components/search/SearchResults.tsx
export function SearchResults({ results, query }) {
  if (!results.length) return null;
  
  return (
    <ul className="mt-4 space-y-2">
      {results.map((result) => (
        <li key={result.id} className="p-4 border rounded-lg">
          <h3 className="font-medium">{result.metadata.title || result.id}</h3>
          <p className="text-sm text-gray-600">
            <Highlight text={result.content} query={query} />
          </p>
          <span className="text-xs text-gray-400">
            Score: {(result.score * 100).toFixed(1)}%
          </span>
        </li>
      ))}
    </ul>
  );
}
```

### 6. Indexing Script
```typescript
// scripts/index-content.ts
import { indexDocuments } from '@/lib/search/indexer';
import { loadDocuments } from '@/lib/search/loaders';

async function main() {
  // Load documents from various sources
  const documents = await loadDocuments('./content');
  
  // Or from database
  // const documents = await db.query('SELECT id, content, title FROM articles');
  
  await indexDocuments(
    documents.map(doc => ({
      id: doc.id,
      content: doc.content,
      metadata: { title: doc.title, url: doc.url },
    }))
  );
  
  console.log('Indexing complete!');
}

main();
```

## Interactive Prompts
1. Vector database provider? (pinecone/supabase/weaviate)
2. Framework? (nextjs/express/none)
3. Include UI components? (y/n)
4. Include hybrid search? (y/n)
5. Embedding provider? (openai/cohere)

## Dependencies
- `openai` / `cohere-ai`
- Vector DB client
- `react` (if UI)

## Output Structure
```
lib/search/
  indexer.ts      # Index management
  search.ts       # Core search
  hybrid.ts       # Hybrid search
  embeddings.ts   # Embedding generation
  vector-store.ts # Vector DB client
components/search/
  SearchBox.tsx
  SearchResults.tsx
app/api/search/
  route.ts
scripts/
  index-content.ts
```

## Success Message
```
✅ Semantic search implemented!

Vector DB: Supabase
Embedding: OpenAI (text-embedding-3-small)

Files created:
  - lib/search/* (5 files)
  - components/search/* (2 files)
  - app/api/search/route.ts
  - scripts/index-content.ts

Next steps:
  1. Run: npx ts-node scripts/index-content.ts
  2. Use: <SearchBox /> component
  3. Or call: GET /api/search?q=your+query
```
