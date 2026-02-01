# ai-embedding

[![npm version](https://img.shields.io/npm/v/ai-embedding.svg)](https://www.npmjs.com/package/ai-embedding)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Generate and manage embeddings for AI applications. Similarity search, caching, batch processing. OpenAI, Cohere, Voyage support.

## Quick Start

```bash
export OPENAI_API_KEY=sk-...

# Generate embedding
npx ai-embedding embed "Hello world"

# Calculate similarity
npx ai-embedding similarity "cat" "dog"

# Search embeddings
npx ai-embedding search "query" --file embeddings.json
```

## Features

- 🔢 **Generate embeddings** - Single or batch processing
- 🔍 **Similarity search** - Find related content
- 💾 **Caching** - Avoid redundant API calls
- 📊 **Ranking** - Sort by relevance
- 💰 **Cost tracking** - Monitor usage

## Installation

```bash
npx ai-embedding embed "your text"
npm install -g ai-embedding
npm install ai-embedding
```

## CLI Usage

### Generate Embeddings

```bash
# Single text
npx ai-embedding embed "Hello world"

# Save to file
npx ai-embedding embed "Hello" --output embeddings.json

# Batch from file
npx ai-embedding batch --file texts.txt --output embeddings.json

# Custom model
npx ai-embedding embed "Hello" --model text-embedding-3-large
```

### Similarity

```bash
# Compare two texts
npx ai-embedding similarity "cat" "dog"

# Rank texts by similarity
npx ai-embedding rank "pet" "cat" "car" "dog" "tree"
```

### Search

```bash
# Search saved embeddings
npx ai-embedding search "query" --file embeddings.json --top-k 5
```

## Programmatic Usage

```typescript
import {
  embed,
  embedBatch,
  cosineSimilarity,
  textSimilarity,
  rankBySimilarity,
  findMostSimilar,
  embedWithCache,
} from 'ai-embedding';

// Generate embedding
const vector = await embed("Hello world");

// Batch embeddings
const vectors = await embedBatch(["Hello", "World"]);

// Calculate similarity
const score = cosineSimilarity(vector1, vector2);

// Text similarity
const sim = await textSimilarity("cat", "dog");

// Rank by similarity
const ranked = await rankBySimilarity("pet", ["cat", "car", "dog"]);

// Find most similar
const results = findMostSimilar(queryVector, candidates, { topK: 5 });

// With caching
const cached = await embedWithCache("Hello");
```

## Models

| Model | Dimensions | Price |
|-------|-----------|-------|
| text-embedding-3-small | 1536 | $0.02/1M |
| text-embedding-3-large | 3072 | $0.13/1M |
| text-embedding-ada-002 | 1536 | $0.10/1M |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
