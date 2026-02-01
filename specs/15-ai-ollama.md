# ai-ollama

## Purpose
Set up local LLM development with Ollama. Generates client wrappers, model management utilities, and integration helpers for running AI locally.

## Usage
```bash
npx ai-ollama
npx ai-ollama --models llama2,codellama,mistral
npx ai-ollama --with-embeddings
```

## What It Generates

### 1. Ollama Client
```typescript
// lib/ollama/client.ts
import { Ollama } from 'ollama';

export const ollama = new Ollama({
  host: process.env.OLLAMA_HOST || 'http://localhost:11434',
});

// Check connection
export async function checkConnection(): Promise<boolean> {
  try {
    await ollama.list();
    return true;
  } catch {
    return false;
  }
}

// List available models
export async function listModels(): Promise<string[]> {
  const response = await ollama.list();
  return response.models.map(m => m.name);
}
```

### 2. Chat Helper
```typescript
// lib/ollama/chat.ts
import { ollama } from './client';

export interface ChatOptions {
  model?: string;
  temperature?: number;
  systemPrompt?: string;
  format?: 'json';
}

const DEFAULT_MODEL = 'llama2';

export async function chat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const { model = DEFAULT_MODEL, temperature, systemPrompt, format } = options;

  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const response = await ollama.chat({
    model,
    messages,
    options: { temperature },
    format,
  });

  return response.message.content;
}

// Multi-turn conversation
export async function conversation(
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  options: ChatOptions = {}
): Promise<string> {
  const response = await ollama.chat({
    model: options.model || DEFAULT_MODEL,
    messages,
    options: { temperature: options.temperature },
  });

  return response.message.content;
}
```

### 3. Streaming
```typescript
// lib/ollama/stream.ts
import { ollama } from './client';
import { ChatOptions } from './chat';

export async function* streamChat(
  prompt: string,
  options: ChatOptions = {}
): AsyncGenerator<string> {
  const messages = [];
  if (options.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const stream = await ollama.chat({
    model: options.model || 'llama2',
    messages,
    stream: true,
  });

  for await (const chunk of stream) {
    if (chunk.message?.content) {
      yield chunk.message.content;
    }
  }
}

// Stream to callback
export async function streamChatCallback(
  prompt: string,
  onChunk: (chunk: string) => void,
  options: ChatOptions = {}
): Promise<string> {
  let fullResponse = '';
  
  for await (const chunk of streamChat(prompt, options)) {
    fullResponse += chunk;
    onChunk(chunk);
  }
  
  return fullResponse;
}
```

### 4. Embeddings
```typescript
// lib/ollama/embeddings.ts
import { ollama } from './client';

const EMBEDDING_MODEL = 'nomic-embed-text';

export async function embed(text: string): Promise<number[]> {
  const response = await ollama.embeddings({
    model: EMBEDDING_MODEL,
    prompt: text,
  });
  return response.embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const embeddings = await Promise.all(
    texts.map(text => embed(text))
  );
  return embeddings;
}

// Similarity
export function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dotProduct / (magnitudeA * magnitudeB);
}
```

### 5. Model Management
```typescript
// lib/ollama/models.ts
import { ollama } from './client';

export interface ModelInfo {
  name: string;
  size: number;
  modifiedAt: Date;
  details: {
    format: string;
    family: string;
    parameterSize: string;
    quantizationLevel: string;
  };
}

export async function pullModel(
  name: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  const stream = await ollama.pull({ model: name, stream: true });
  
  for await (const chunk of stream) {
    if (chunk.completed && chunk.total && onProgress) {
      onProgress(chunk.completed / chunk.total);
    }
  }
}

export async function deleteModel(name: string): Promise<void> {
  await ollama.delete({ model: name });
}

export async function getModelInfo(name: string): Promise<ModelInfo> {
  const response = await ollama.show({ model: name });
  return {
    name,
    size: response.size,
    modifiedAt: new Date(response.modified_at),
    details: response.details,
  };
}

export async function copyModel(source: string, destination: string): Promise<void> {
  await ollama.copy({ source, destination });
}

// Create custom model from Modelfile
export async function createModel(
  name: string,
  modelfile: string
): Promise<void> {
  await ollama.create({ model: name, modelfile });
}
```

### 6. Code Completion (CodeLlama)
```typescript
// lib/ollama/code.ts
import { ollama } from './client';

const CODE_MODEL = 'codellama';

export async function completeCode(
  prefix: string,
  suffix?: string,
  language?: string
): Promise<string> {
  const prompt = suffix
    ? `<PRE>${prefix}<SUF>${suffix}<MID>` // Fill-in-the-middle
    : prefix;

  const response = await ollama.generate({
    model: CODE_MODEL,
    prompt,
    options: {
      temperature: 0.2, // Lower for code
      stop: ['\n\n', '```'],
    },
  });

  return response.response;
}

export async function explainCode(code: string, language: string): Promise<string> {
  return ollama.generate({
    model: CODE_MODEL,
    prompt: `Explain this ${language} code:\n\n\`\`\`${language}\n${code}\n\`\`\`\n\nExplanation:`,
  }).then(r => r.response);
}

export async function refactorCode(
  code: string,
  instruction: string,
  language: string
): Promise<string> {
  return ollama.generate({
    model: CODE_MODEL,
    prompt: `Refactor this ${language} code to ${instruction}:\n\n\`\`\`${language}\n${code}\n\`\`\`\n\nRefactored code:\n\`\`\`${language}`,
  }).then(r => r.response.replace(/```$/, ''));
}
```

### 7. API Routes (Next.js)
```typescript
// app/api/ollama/chat/route.ts
import { streamChat } from '@/lib/ollama';

export async function POST(req: Request) {
  const { prompt, model, systemPrompt } = await req.json();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for await (const chunk of streamChat(prompt, { model, systemPrompt })) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

// app/api/ollama/models/route.ts
import { listModels, pullModel, deleteModel } from '@/lib/ollama';

export async function GET() {
  const models = await listModels();
  return Response.json({ models });
}

export async function POST(req: Request) {
  const { action, model } = await req.json();
  
  if (action === 'pull') {
    await pullModel(model);
    return Response.json({ success: true });
  }
  
  if (action === 'delete') {
    await deleteModel(model);
    return Response.json({ success: true });
  }
  
  return Response.json({ error: 'Invalid action' }, { status: 400 });
}
```

### 8. Setup Script
```bash
#!/bin/bash
# scripts/setup-ollama.sh

# Check if Ollama is installed
if ! command -v ollama &> /dev/null; then
    echo "Ollama not found. Installing..."
    curl -fsSL https://ollama.ai/install.sh | sh
fi

# Pull default models
echo "Pulling models..."
ollama pull llama2
ollama pull codellama
ollama pull nomic-embed-text

echo "Ollama setup complete!"
echo "Start Ollama with: ollama serve"
```

### 9. Docker Compose (Optional)
```yaml
# docker-compose.yml
version: '3.8'
services:
  ollama:
    image: ollama/ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: 1
              capabilities: [gpu]

volumes:
  ollama_data:
```

## Interactive Prompts
1. Which models to include? (multi-select: llama2, codellama, mistral, mixtral, phi)
2. Include embeddings? (y/n)
3. Include code completion helpers? (y/n)
4. Include API routes? (y/n)
5. Include Docker setup? (y/n)

## Dependencies
- `ollama`

## Output Structure
```
lib/ollama/
  client.ts      # Base client
  chat.ts        # Chat helpers
  stream.ts      # Streaming
  embeddings.ts  # Local embeddings
  models.ts      # Model management
  code.ts        # Code completion
  index.ts       # Exports
app/api/ollama/
  chat/route.ts
  models/route.ts
scripts/
  setup-ollama.sh
docker-compose.yml
```

## Success Message
```
✅ Ollama integration ready!

Models: llama2, codellama, nomic-embed-text
Features: Chat, Streaming, Embeddings, Code Completion

Files created:
  - lib/ollama/* (6 files)
  - app/api/ollama/* (2 routes)
  - scripts/setup-ollama.sh
  - docker-compose.yml

Setup:
  1. Install Ollama: curl -fsSL https://ollama.ai/install.sh | sh
  2. Pull models: ./scripts/setup-ollama.sh
  3. Start server: ollama serve

Usage:
  import { chat, streamChat } from '@/lib/ollama';
  
  const response = await chat("Hello!");
```
