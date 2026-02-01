# ai-langchain

## Purpose
Scaffold LangChain applications with chains, agents, memory, and document loaders. Opinionated setup for common use cases.

## Usage
```bash
npx ai-langchain
npx ai-langchain --template conversational-agent
npx ai-langchain --template qa-chain
```

## Templates
- **conversational-agent** - Agent with tools and memory
- **qa-chain** - Question-answering over documents
- **summarization** - Document summarization chain
- **extraction** - Structured data extraction

## What It Generates

### 1. LangChain Configuration
```typescript
// lib/langchain/config.ts
import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';

export type LLMProvider = 'openai' | 'anthropic';

export function createLLM(provider: LLMProvider = 'openai', options?: LLMOptions) {
  switch (provider) {
    case 'openai':
      return new ChatOpenAI({
        modelName: options?.model || 'gpt-4-turbo-preview',
        temperature: options?.temperature || 0.7,
      });
    case 'anthropic':
      return new ChatAnthropic({
        modelName: options?.model || 'claude-3-sonnet-20240229',
        temperature: options?.temperature || 0.7,
      });
  }
}
```

### 2. Conversational Agent
```typescript
// lib/langchain/agents/conversational.ts
import { ChatOpenAI } from '@langchain/openai';
import { AgentExecutor, createOpenAIFunctionsAgent } from 'langchain/agents';
import { pull } from 'langchain/hub';
import { DynamicTool } from '@langchain/core/tools';
import { BufferMemory } from 'langchain/memory';

export async function createConversationalAgent(tools: DynamicTool[] = []) {
  const llm = new ChatOpenAI({ modelName: 'gpt-4-turbo-preview' });
  const prompt = await pull('hwchase17/openai-functions-agent');
  
  const memory = new BufferMemory({
    returnMessages: true,
    memoryKey: 'chat_history',
  });

  const agent = await createOpenAIFunctionsAgent({ llm, tools, prompt });
  
  return new AgentExecutor({
    agent,
    tools,
    memory,
    verbose: process.env.NODE_ENV === 'development',
  });
}

// Usage
const agent = await createConversationalAgent([
  new DynamicTool({
    name: 'search',
    description: 'Search the web',
    func: async (query) => { /* implementation */ },
  }),
]);

const result = await agent.invoke({ input: 'What is the weather in NYC?' });
```

### 3. QA Chain
```typescript
// lib/langchain/chains/qa.ts
import { ChatOpenAI } from '@langchain/openai';
import { createStuffDocumentsChain } from 'langchain/chains/combine_documents';
import { createRetrievalChain } from 'langchain/chains/retrieval';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { createRetriever } from '../retrievers';

export async function createQAChain(vectorStoreName: string) {
  const llm = new ChatOpenAI({ modelName: 'gpt-4-turbo-preview' });
  const retriever = await createRetriever(vectorStoreName);

  const systemPrompt = `You are an assistant for question-answering tasks.
Use the following pieces of retrieved context to answer the question.
If you don't know the answer, say you don't know.
Keep answers concise.

Context:
{context}`;

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', systemPrompt],
    ['human', '{input}'],
  ]);

  const documentChain = await createStuffDocumentsChain({ llm, prompt });
  const retrievalChain = await createRetrievalChain({
    combineDocsChain: documentChain,
    retriever,
  });

  return retrievalChain;
}

// Usage
const qaChain = await createQAChain('my-docs');
const result = await qaChain.invoke({ input: 'What is the refund policy?' });
```

### 4. Document Loaders
```typescript
// lib/langchain/loaders/index.ts
import { PDFLoader } from 'langchain/document_loaders/fs/pdf';
import { TextLoader } from 'langchain/document_loaders/fs/text';
import { DirectoryLoader } from 'langchain/document_loaders/fs/directory';
import { WebPDFLoader } from 'langchain/document_loaders/web/pdf';
import { CheerioWebBaseLoader } from 'langchain/document_loaders/web/cheerio';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';

export async function loadDirectory(path: string) {
  const loader = new DirectoryLoader(path, {
    '.pdf': (p) => new PDFLoader(p),
    '.txt': (p) => new TextLoader(p),
    '.md': (p) => new TextLoader(p),
  });
  
  const docs = await loader.load();
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  
  return splitter.splitDocuments(docs);
}

export async function loadWebPage(url: string) {
  const loader = new CheerioWebBaseLoader(url);
  const docs = await loader.load();
  
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  
  return splitter.splitDocuments(docs);
}

export async function loadPDFFromURL(url: string) {
  const response = await fetch(url);
  const blob = await response.blob();
  const loader = new WebPDFLoader(blob);
  return loader.load();
}
```

### 5. Memory Options
```typescript
// lib/langchain/memory/index.ts
import { BufferMemory, BufferWindowMemory, ConversationSummaryMemory } from 'langchain/memory';
import { ChatOpenAI } from '@langchain/openai';
import { RedisChatMessageHistory } from '@langchain/redis';

export type MemoryType = 'buffer' | 'window' | 'summary' | 'redis';

export function createMemory(type: MemoryType = 'buffer', options?: MemoryOptions) {
  switch (type) {
    case 'buffer':
      return new BufferMemory({
        returnMessages: true,
        memoryKey: 'chat_history',
      });
      
    case 'window':
      return new BufferWindowMemory({
        returnMessages: true,
        memoryKey: 'chat_history',
        k: options?.windowSize || 5,
      });
      
    case 'summary':
      return new ConversationSummaryMemory({
        llm: new ChatOpenAI({ modelName: 'gpt-3.5-turbo' }),
        returnMessages: true,
        memoryKey: 'chat_history',
      });
      
    case 'redis':
      return new BufferMemory({
        chatHistory: new RedisChatMessageHistory({
          sessionId: options?.sessionId || 'default',
          config: { url: process.env.REDIS_URL },
        }),
        returnMessages: true,
        memoryKey: 'chat_history',
      });
  }
}
```

### 6. Vector Store Integration
```typescript
// lib/langchain/vectorstores/index.ts
import { OpenAIEmbeddings } from '@langchain/openai';
import { PineconeStore } from '@langchain/pinecone';
import { SupabaseVectorStore } from '@langchain/community/vectorstores/supabase';
import { Pinecone } from '@pinecone-database/pinecone';
import { createClient } from '@supabase/supabase-js';

export type VectorStoreType = 'pinecone' | 'supabase' | 'memory';

export async function createVectorStore(
  type: VectorStoreType,
  documents?: Document[]
) {
  const embeddings = new OpenAIEmbeddings();

  switch (type) {
    case 'pinecone': {
      const pinecone = new Pinecone();
      const index = pinecone.index(process.env.PINECONE_INDEX!);
      
      if (documents) {
        return PineconeStore.fromDocuments(documents, embeddings, {
          pineconeIndex: index,
        });
      }
      return PineconeStore.fromExistingIndex(embeddings, { pineconeIndex: index });
    }
    
    case 'supabase': {
      const client = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_KEY!
      );
      
      if (documents) {
        return SupabaseVectorStore.fromDocuments(documents, embeddings, {
          client,
          tableName: 'documents',
        });
      }
      return new SupabaseVectorStore(embeddings, { client, tableName: 'documents' });
    }
  }
}

export function createRetriever(vectorStore: VectorStoreType, k = 5) {
  const store = createVectorStore(vectorStore);
  return store.asRetriever(k);
}
```

### 7. Output Parsers
```typescript
// lib/langchain/parsers/index.ts
import { StructuredOutputParser } from 'langchain/output_parsers';
import { z } from 'zod';

// Create parser from Zod schema
export function createParser<T extends z.ZodType>(schema: T) {
  return StructuredOutputParser.fromZodSchema(schema);
}

// Common schemas
export const extractionSchemas = {
  person: z.object({
    name: z.string().describe('Full name'),
    email: z.string().email().optional().describe('Email address'),
    phone: z.string().optional().describe('Phone number'),
  }),
  
  company: z.object({
    name: z.string().describe('Company name'),
    industry: z.string().describe('Industry'),
    employees: z.number().optional().describe('Number of employees'),
  }),
  
  event: z.object({
    title: z.string().describe('Event title'),
    date: z.string().describe('Event date'),
    location: z.string().optional().describe('Location'),
  }),
};
```

## Interactive Prompts
1. Which template? (conversational-agent/qa-chain/summarization/extraction)
2. LLM provider? (openai/anthropic)
3. Vector store? (pinecone/supabase/none)
4. Memory type? (buffer/window/summary/redis)
5. Include document loaders? (y/n)

## Dependencies
- `langchain`
- `@langchain/openai` or `@langchain/anthropic`
- `@langchain/pinecone` or `@langchain/community` (vector stores)
- `cheerio` (web loader)

## Output Structure
```
lib/langchain/
  config.ts        # LLM configuration
  agents/
    conversational.ts
  chains/
    qa.ts
    summarization.ts
  loaders/
    index.ts
  memory/
    index.ts
  vectorstores/
    index.ts
  parsers/
    index.ts
  index.ts
```

## Success Message
```
✅ LangChain scaffolded!

Template: conversational-agent
LLM: OpenAI (gpt-4-turbo-preview)
Memory: Buffer
Vector Store: Pinecone

Files created:
  - lib/langchain/* (7 files)

Usage:
  import { createConversationalAgent } from '@/lib/langchain';
  
  const agent = await createConversationalAgent(tools);
  const result = await agent.invoke({ input: "Hello!" });

Install dependencies:
  npm install langchain @langchain/openai @langchain/pinecone
```
