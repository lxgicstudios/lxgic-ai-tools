# ai-semantic-search

[![npm version](https://img.shields.io/npm/v/ai-semantic-search.svg)](https://www.npmjs.com/package/ai-semantic-search)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Semantic search implementation for AI applications. Embeddings-based search with ranking, filtering, hybrid search.

## Quick Start

```bash
npx ai-semantic-search init
```

## Features

- 🔍 **Semantic search** - Meaning-based retrieval
- 📊 **Hybrid search** - BM25 + embeddings
- 🎯 **Reranking** - LLM-based result refinement
- 🔧 **Filtering** - Custom filters

## Installation

```bash
npx ai-semantic-search init
npm install ai-semantic-search
```

## Usage

```typescript
import {
  createSearchIndex,
  createHybridSearchIndex,
} from 'ai-semantic-search';

// Create index
const index = createSearchIndex();

// Add documents
await index.add([
  { id: '1', content: 'TypeScript is a typed superset of JavaScript' },
  { id: '2', content: 'Python is great for data science' },
]);

// Search
const results = await index.search('JavaScript programming', { topK: 5 });

// Hybrid search (BM25 + semantic)
const hybrid = createHybridSearchIndex();
await hybrid.add(documents);
const results = await hybrid.hybridSearch('query', { alpha: 0.5 });
```

## API

### SearchIndex

```typescript
index.add(documents)     // Add documents
index.search(query)      // Semantic search
index.get(id)            // Get by ID
index.remove(id)         // Remove by ID
index.size               // Document count
```

### Options

```typescript
search(query, {
  topK: 10,           // Number of results
  minScore: 0.5,      // Minimum similarity
  filter: (doc) => boolean,  // Custom filter
  rerank: true,       // LLM reranking
})
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
