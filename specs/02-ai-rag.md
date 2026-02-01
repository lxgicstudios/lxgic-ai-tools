# ai-rag

## Purpose
Scaffold complete RAG (Retrieval-Augmented Generation) pipelines. Generates document loaders, chunking logic, embedding generation, retrieval, and response generation code.

## Usage
```bash
npx ai-rag
npx ai-rag --vector pinecone --llm openai
npx ai-rag --template chat-with-docs
```

## Templates
- **chat-with-docs** - Chat interface for document Q&A
- **search-assistant** - Semantic search with AI summaries
- **knowledge-base** - Internal knowledge base with citations
- **support-bot** - Customer support with doc retrieval

## What It Generates

### 1. Document Loader
```typescript
// lib/rag/loader.ts
import { PDFLoader } from 'langchain/document_loaders/fs/pdf';
import { TextLoader } from 'langchain/document_loaders/fs/text';
import { DirectoryLoader } from 'langchain/document_loaders/fs/directory';

export async function loadDocuments(path: string) {
  const loader = new DirectoryLoader(path, {
    '.pdf': (path) => new PDFLoader(path),
    '.txt': (path) => new TextLoader(path),
    '.md': (path) => new TextLoader(path),
  });
  return await loader.load();
}
```

### 2. Chunking Strategy
```typescript
// lib/rag/chunker.ts
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';

export const chunker = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 200,
  separators: ['\n\n', '\n', ' ', ''],
});

export async function chunkDocuments(documents: Document[]) {
  return await chunker.splitDocuments(documents);
}
```

### 3. Embedding Generation
```typescript
// lib/rag/embeddings.ts
import { OpenAIEmbeddings } from 'langchain/embeddings/openai';

export const embeddings = new OpenAIEmbeddings({
  openAIApiKey: process.env.OPENAI_API_KEY,
  modelName: 'text-embedding-3-small',
});

export async function generateEmbedding(text: string): Promise<number[]> {
  return await embeddings.embedQuery(text);
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  return await embeddings.embedDocuments(texts);
}
```

### 4. Retrieval Logic
```typescript
// lib/rag/retriever.ts
export async function retrieve(query: string, topK = 5) {
  const queryEmbedding = await generateEmbedding(query);
  const results = await vectorStore.query(queryEmbedding, topK);
  return results.map(r => ({
    content: r.metadata.content,
    source: r.metadata.source,
    score: r.score,
  }));
}
```

### 5. Response Generation
```typescript
// lib/rag/generate.ts
import OpenAI from 'openai';

const openai = new OpenAI();

export async function generateResponse(query: string, context: string[]) {
  const systemPrompt = `Answer based on the provided context. If unsure, say so.
  
Context:
${context.join('\n\n')}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: query },
    ],
  });

  return response.choices[0].message.content;
}
```

### 6. Ingestion Script
```typescript
// scripts/ingest.ts
// Full pipeline: load -> chunk -> embed -> store
```

### 7. API Route (if Next.js)
```typescript
// app/api/rag/route.ts
export async function POST(req: Request) {
  const { query } = await req.json();
  const context = await retrieve(query);
  const response = await generateResponse(query, context);
  return Response.json({ response, sources: context });
}
```

## Interactive Prompts
1. What type of RAG application? (template list)
2. Vector database provider? (pinecone/weaviate/etc)
3. LLM provider? (openai/anthropic/etc)
4. Embedding model? (text-embedding-3-small/etc)
5. Include ingestion script? (y/n)
6. Include API routes? (y/n)

## Dependencies
- `langchain` or individual loaders
- `openai` / `@anthropic-ai/sdk`
- Vector DB client (from ai-vector-db)
- `pdf-parse` (for PDFs)

## Output Structure
```
lib/rag/
  loader.ts      # Document loading
  chunker.ts     # Text splitting
  embeddings.ts  # Embedding generation
  retriever.ts   # Vector search
  generate.ts    # LLM response
  index.ts       # Unified export
scripts/
  ingest.ts      # Ingestion pipeline
app/api/rag/
  route.ts       # API endpoint
```

## Success Message
```
✅ RAG pipeline scaffolded!

Template: chat-with-docs
Vector DB: Pinecone
LLM: OpenAI (gpt-4-turbo-preview)

Files created:
  - lib/rag/* (5 files)
  - scripts/ingest.ts
  - app/api/rag/route.ts

Next steps:
  1. Add documents to /documents folder
  2. Run: npx ts-node scripts/ingest.ts
  3. Query via POST /api/rag

Example:
  curl -X POST /api/rag -d '{"query": "What is..."}'
```
