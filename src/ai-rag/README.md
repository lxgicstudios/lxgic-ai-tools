# ai-rag

[![npm version](https://img.shields.io/npm/v/ai-rag.svg)](https://www.npmjs.com/package/ai-rag)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

RAG pipeline scaffolding for AI applications. Document ingestion, chunking, retrieval, generation. Zero-config setup.

## Quick Start

```bash
# Generate RAG pipeline
npx ai-rag init

# With custom vector DB
npx ai-rag init --vectordb pgvector
```

## Features

- 📄 **Document ingestion** - Load and process documents
- ✂️ **Smart chunking** - Multiple strategies
- 🔍 **Vector retrieval** - Semantic search
- 🤖 **LLM generation** - Context-aware responses

## Installation

```bash
npx ai-rag init
npm install ai-rag
```

## CLI Usage

```bash
# Generate full RAG pipeline
npx ai-rag init

# Custom options
npx ai-rag init --vectordb pinecone --llm openai

# Show info
npx ai-rag info

# Chunking strategies
npx ai-rag strategies
```

## Generated Files

```
lib/rag/
├── rag.ts      # Main RAG pipeline
├── ingest.ts   # Document ingestion script
└── query.ts    # Interactive query script
```

## Usage

```typescript
import { query, ingestDocument } from './lib/rag';

// Ingest a document
await ingestDocument({
  id: 'doc-1',
  content: 'Your document content...',
  metadata: { source: 'manual' },
});

// Query the knowledge base
const result = await query('What is RAG?');
console.log(result.answer);
console.log(result.sources);
```

## Chunking Strategies

| Strategy | Best For |
|----------|----------|
| By Tokens | General use |
| By Paragraphs | Articles, blogs |
| By Sentences | Technical docs |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
