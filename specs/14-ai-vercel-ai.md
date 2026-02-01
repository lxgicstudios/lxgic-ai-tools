# ai-vercel-ai

## Purpose
Set up Vercel AI SDK for streaming AI responses in Next.js and React applications. The modern standard for AI UIs.

## Usage
```bash
npx ai-vercel-ai
npx ai-vercel-ai --provider openai --features chat,completion,tools
```

## What It Generates

### 1. Provider Configuration
```typescript
// lib/ai/providers.ts
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

export const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_AI_API_KEY,
});

// Default models
export const models = {
  chat: openai('gpt-4-turbo'),
  fast: openai('gpt-3.5-turbo'),
  claude: anthropic('claude-3-sonnet-20240229'),
  gemini: google('gemini-pro'),
};
```

### 2. Chat API Route
```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { openai } from '@/lib/ai/providers';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages, model = 'gpt-4-turbo' } = await req.json();

  const result = await streamText({
    model: openai(model),
    messages,
    system: 'You are a helpful assistant.',
  });

  return result.toDataStreamResponse();
}
```

### 3. Chat Hook Usage
```tsx
// components/Chat.tsx
'use client';

import { useChat } from 'ai/react';

export function Chat() {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat();

  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-4 rounded-lg ${
              m.role === 'user' ? 'bg-blue-100 ml-auto' : 'bg-gray-100'
            } max-w-[80%]`}
          >
            {m.content}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t">
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="Say something..."
          className="w-full p-2 border rounded"
          disabled={isLoading}
        />
      </form>
    </div>
  );
}
```

### 4. Completion API
```typescript
// app/api/completion/route.ts
import { streamText } from 'ai';
import { openai } from '@/lib/ai/providers';

export async function POST(req: Request) {
  const { prompt } = await req.json();

  const result = await streamText({
    model: openai('gpt-4-turbo'),
    prompt,
  });

  return result.toDataStreamResponse();
}
```

### 5. Completion Hook
```tsx
// components/Completion.tsx
'use client';

import { useCompletion } from 'ai/react';

export function Completion() {
  const { completion, input, handleInputChange, handleSubmit, isLoading } = useCompletion();

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="Enter a prompt..."
        />
        <button type="submit" disabled={isLoading}>
          Generate
        </button>
      </form>
      
      <div className="mt-4 p-4 bg-gray-100 rounded">
        {completion || 'Output will appear here...'}
      </div>
    </div>
  );
}
```

### 6. Tool Calling
```typescript
// app/api/chat-with-tools/route.ts
import { streamText, tool } from 'ai';
import { openai } from '@/lib/ai/providers';
import { z } from 'zod';

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = await streamText({
    model: openai('gpt-4-turbo'),
    messages,
    tools: {
      getWeather: tool({
        description: 'Get the weather for a location',
        parameters: z.object({
          location: z.string().describe('The city and state'),
        }),
        execute: async ({ location }) => {
          // Implement weather lookup
          return { temperature: 72, condition: 'sunny', location };
        },
      }),
      
      searchWeb: tool({
        description: 'Search the web for information',
        parameters: z.object({
          query: z.string().describe('Search query'),
        }),
        execute: async ({ query }) => {
          // Implement search
          return { results: [`Result for: ${query}`] };
        },
      }),
    },
  });

  return result.toDataStreamResponse();
}
```

### 7. Structured Output (generateObject)
```typescript
// lib/ai/structured.ts
import { generateObject } from 'ai';
import { openai } from './providers';
import { z } from 'zod';

const recipeSchema = z.object({
  name: z.string(),
  ingredients: z.array(z.object({
    name: z.string(),
    amount: z.string(),
  })),
  steps: z.array(z.string()),
  prepTime: z.number().describe('Prep time in minutes'),
  cookTime: z.number().describe('Cook time in minutes'),
});

export async function generateRecipe(dish: string) {
  const { object } = await generateObject({
    model: openai('gpt-4-turbo'),
    schema: recipeSchema,
    prompt: `Generate a recipe for ${dish}`,
  });

  return object;
}

// Usage
const recipe = await generateRecipe('chocolate chip cookies');
// Returns typed object matching schema
```

### 8. Text Generation (Non-streaming)
```typescript
// lib/ai/generate.ts
import { generateText } from 'ai';
import { openai } from './providers';

export async function summarize(text: string) {
  const { text: summary } = await generateText({
    model: openai('gpt-3.5-turbo'),
    prompt: `Summarize the following text in 2-3 sentences:\n\n${text}`,
  });

  return summary;
}

export async function translate(text: string, targetLanguage: string) {
  const { text: translation } = await generateText({
    model: openai('gpt-4-turbo'),
    prompt: `Translate to ${targetLanguage}:\n\n${text}`,
  });

  return translation;
}
```

### 9. Multi-Provider Support
```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { openai, anthropic, google } from '@/lib/ai/providers';

const providerMap = {
  openai: (model: string) => openai(model),
  anthropic: (model: string) => anthropic(model),
  google: (model: string) => google(model),
};

export async function POST(req: Request) {
  const { messages, provider = 'openai', model = 'gpt-4-turbo' } = await req.json();

  const getModel = providerMap[provider as keyof typeof providerMap];
  if (!getModel) {
    return new Response('Invalid provider', { status: 400 });
  }

  const result = await streamText({
    model: getModel(model),
    messages,
  });

  return result.toDataStreamResponse();
}
```

### 10. Custom UI with useChat Options
```tsx
// components/AdvancedChat.tsx
'use client';

import { useChat } from 'ai/react';

export function AdvancedChat() {
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    reload,
    stop,
    setMessages,
  } = useChat({
    api: '/api/chat',
    initialMessages: [],
    body: {
      model: 'gpt-4-turbo',
    },
    onResponse: (response) => {
      console.log('Stream started', response);
    },
    onFinish: (message) => {
      console.log('Stream finished', message);
    },
    onError: (error) => {
      console.error('Stream error', error);
    },
  });

  return (
    <div>
      {/* Messages */}
      {messages.map((m) => (
        <div key={m.id}>{m.content}</div>
      ))}

      {/* Error handling */}
      {error && (
        <div className="text-red-500">
          Error: {error.message}
          <button onClick={() => reload()}>Retry</button>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit}>
        <input value={input} onChange={handleInputChange} />
        {isLoading ? (
          <button type="button" onClick={stop}>Stop</button>
        ) : (
          <button type="submit">Send</button>
        )}
      </form>

      {/* Clear history */}
      <button onClick={() => setMessages([])}>Clear</button>
    </div>
  );
}
```

## Interactive Prompts
1. Which providers? (multi-select: openai, anthropic, google)
2. Which features? (multi-select: chat, completion, tools, structured)
3. Include example components? (y/n)
4. Framework? (nextjs/react)

## Dependencies
- `ai`
- `@ai-sdk/openai` and/or `@ai-sdk/anthropic` and/or `@ai-sdk/google`
- `zod` (for tools and structured output)

## Output Structure
```
lib/ai/
  providers.ts    # Provider configuration
  structured.ts   # generateObject helpers
  generate.ts     # generateText helpers
app/api/
  chat/route.ts
  completion/route.ts
  chat-with-tools/route.ts
components/
  Chat.tsx
  Completion.tsx
  AdvancedChat.tsx
```

## Success Message
```
✅ Vercel AI SDK configured!

Providers: OpenAI, Anthropic
Features: Chat, Completion, Tools, Structured Output

Files created:
  - lib/ai/* (3 files)
  - app/api/* (3 routes)
  - components/* (3 components)

Usage:
  import { useChat } from 'ai/react';
  
  const { messages, input, handleSubmit } = useChat();

Install:
  npm install ai @ai-sdk/openai @ai-sdk/anthropic zod
```
