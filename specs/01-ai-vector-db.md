# ai-vector-db

## Purpose
Set up vector database infrastructure for AI/ML applications. Generates connection code, schema definitions, and helper utilities for popular vector databases.

## Usage
```bash
npx ai-vector-db
npx ai-vector-db --provider pinecone
npx ai-vector-db --provider weaviate --framework nextjs
```

## Supported Providers
- **Pinecone** - Managed vector DB, most popular
- **Weaviate** - Open source, self-hostable
- **Qdrant** - Open source, high performance
- **Chroma** - Python-native, local-first
- **pgvector** - PostgreSQL extension
- **Supabase Vector** - Supabase with pgvector
- **Milvus** - Enterprise-grade

## Supported Frameworks
- Vanilla Node.js/TypeScript
- Next.js (App Router)
- Express
- Fastify

## What It Generates

### 1. Connection/Client Setup
```typescript
// lib/vector-db.ts
import { Pinecone } from '@pinecone-database/pinecone';

const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY!,
});

export const index = pinecone.index(process.env.PINECONE_INDEX!);
```

### 2. Environment Variables
```env
# .env.example additions
PINECONE_API_KEY=
PINECONE_INDEX=
PINECONE_ENVIRONMENT=
```

### 3. Type Definitions
```typescript
// types/vector.ts
export interface VectorDocument {
  id: string;
  values: number[];
  metadata: Record<string, any>;
}

export interface QueryResult {
  id: string;
  score: number;
  metadata: Record<string, any>;
}
```

### 4. Helper Functions
```typescript
// lib/vector-helpers.ts
export async function upsertVectors(documents: VectorDocument[]) { ... }
export async function queryVectors(vector: number[], topK?: number) { ... }
export async function deleteVectors(ids: string[]) { ... }
```

### 5. Optional: Migration/Setup Script
```typescript
// scripts/setup-vector-db.ts
// Creates index if not exists, configures dimensions, etc.
```

## Interactive Prompts
1. Which vector database provider? (list)
2. What framework are you using? (list)
3. What embedding dimension? (default: 1536 for OpenAI)
4. Include setup/migration script? (y/n)
5. TypeScript or JavaScript? (default: TypeScript)

## Dependencies Added
Depends on provider:
- `@pinecone-database/pinecone`
- `weaviate-ts-client`
- `@qdrant/js-client-rest`
- `chromadb`
- `pgvector` (with `pg`)

## Output Structure
```
lib/
  vector-db.ts       # Client initialization
  vector-helpers.ts  # CRUD helpers
types/
  vector.ts          # Type definitions
scripts/
  setup-vector-db.ts # Optional setup script
.env.example         # Updated with required vars
```

## AI Enhancement
Tool uses AI to:
- Detect existing project structure and adapt output paths
- Suggest appropriate embedding dimensions based on detected LLM provider
- Generate contextual comments explaining the code

## Success Message
```
✅ Vector database setup complete!

Provider: Pinecone
Files created:
  - lib/vector-db.ts
  - lib/vector-helpers.ts
  - types/vector.ts

Next steps:
  1. Add your PINECONE_API_KEY to .env
  2. Create an index at pinecone.io
  3. Import { index } from '@/lib/vector-db'

Docs: https://docs.pinecone.io
```
