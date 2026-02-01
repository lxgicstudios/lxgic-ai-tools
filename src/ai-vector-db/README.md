# ai-vector-db

[![npm version](https://img.shields.io/npm/v/ai-vector-db.svg)](https://www.npmjs.com/package/ai-vector-db)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Vector database setup for AI applications. Pinecone, Weaviate, Qdrant, pgvector, Chroma. Zero-config initialization.

## Quick Start

```bash
# Generate Pinecone client
npx ai-vector-db init pinecone

# Generate pgvector client
npx ai-vector-db init pgvector

# List providers
npx ai-vector-db providers
```

## Features

- 🗃️ **Multi-provider** - Pinecone, Weaviate, Qdrant, pgvector, Chroma
- ⚡ **Zero config** - Generates ready-to-use client code
- 📝 **TypeScript** - Full type definitions
- 🔧 **Customizable** - Set dimensions, index names

## Installation

```bash
npx ai-vector-db init pinecone
npm install ai-vector-db
```

## CLI Usage

```bash
# Generate client for provider
npx ai-vector-db init pinecone
npx ai-vector-db init weaviate
npx ai-vector-db init qdrant
npx ai-vector-db init pgvector
npx ai-vector-db init chroma

# Custom options
npx ai-vector-db init pinecone --name my-index --dimension 1536

# List providers
npx ai-vector-db providers

# Compare options
npx ai-vector-db compare
```

## Generated Client Usage

```typescript
import { upsert, query, deleteById } from './lib/vectordb/client';

// Upsert vectors
await upsert([
  { id: 'doc1', values: [0.1, 0.2, ...], metadata: { title: 'Hello' } },
  { id: 'doc2', values: [0.3, 0.4, ...], metadata: { title: 'World' } },
]);

// Query similar vectors
const results = await query(queryVector, 10);
// [{ id: 'doc1', score: 0.95, metadata: {...} }, ...]

// Delete
await deleteById(['doc1']);
```

## Supported Providers

| Provider | Type | Best For |
|----------|------|----------|
| Pinecone | Managed | Quick start, production |
| Weaviate | Managed/Self | GraphQL, hybrid search |
| Qdrant | Managed/Self | High performance |
| pgvector | Self | Existing PostgreSQL |
| Chroma | Self | Local development |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
