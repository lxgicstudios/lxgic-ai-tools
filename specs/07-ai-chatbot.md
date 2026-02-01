# ai-chatbot

## Purpose
Generate drop-in chat UI components with streaming responses, conversation history, and backend API routes. Full-stack chatbot in minutes.

## Usage
```bash
npx ai-chatbot
npx ai-chatbot --framework nextjs --ui shadcn
npx ai-chatbot --framework react --backend express
```

## Supported Frameworks
- **Next.js** (App Router) - Full stack
- **React** + Express/Fastify - Separate frontend/backend
- **Vue** + Express - Vue frontend
- **Vanilla** - Plain HTML/CSS/JS

## UI Libraries
- **shadcn/ui** - Radix-based components
- **Tailwind** - Utility classes only
- **Plain CSS** - No dependencies

## What It Generates

### 1. Chat UI Component
```tsx
// components/chat/Chat.tsx
'use client';

import { useState, useRef, useEffect } from 'react';
import { useChat } from '@/hooks/useChat';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';

export function Chat() {
  const { messages, input, setInput, handleSubmit, isLoading } = useChat();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex flex-col h-[600px] border rounded-lg">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <MessageList messages={messages} />
        <div ref={scrollRef} />
      </div>
      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={handleSubmit}
        isLoading={isLoading}
      />
    </div>
  );
}
```

### 2. Message Components
```tsx
// components/chat/MessageList.tsx
export function MessageList({ messages }: { messages: Message[] }) {
  return (
    <>
      {messages.map((msg, i) => (
        <div
          key={i}
          className={cn(
            'p-3 rounded-lg max-w-[80%]',
            msg.role === 'user'
              ? 'bg-blue-500 text-white ml-auto'
              : 'bg-gray-100 text-gray-900'
          )}
        >
          {msg.role === 'assistant' ? (
            <Markdown content={msg.content} />
          ) : (
            msg.content
          )}
        </div>
      ))}
    </>
  );
}

// components/chat/ChatInput.tsx
export function ChatInput({ value, onChange, onSubmit, isLoading }) {
  return (
    <form onSubmit={onSubmit} className="border-t p-4 flex gap-2">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type a message..."
        className="flex-1 border rounded-lg px-4 py-2"
        disabled={isLoading}
      />
      <button
        type="submit"
        disabled={isLoading || !value.trim()}
        className="bg-blue-500 text-white px-4 py-2 rounded-lg disabled:opacity-50"
      >
        {isLoading ? <Spinner /> : 'Send'}
      </button>
    </form>
  );
}
```

### 3. Chat Hook with Streaming
```typescript
// hooks/useChat.ts
import { useState, useCallback } from 'react';

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = { role: 'user' as const, content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...messages, userMessage] }),
      });

      if (!response.body) throw new Error('No response body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';

      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        assistantMessage += decoder.decode(value);
        setMessages(prev => [
          ...prev.slice(0, -1),
          { role: 'assistant', content: assistantMessage },
        ]);
      }
    } catch (error) {
      console.error('Chat error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [input, messages, isLoading]);

  return { messages, input, setInput, handleSubmit, isLoading };
}
```

### 4. API Route (Next.js)
```typescript
// app/api/chat/route.ts
import OpenAI from 'openai';

const openai = new OpenAI();

export async function POST(req: Request) {
  const { messages } = await req.json();

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: 'You are a helpful assistant.' },
      ...messages,
    ],
    stream: true,
  });

  const stream = new ReadableStream({
    async start(controller) {
      for await (const chunk of response) {
        const content = chunk.choices[0]?.delta?.content || '';
        controller.enqueue(new TextEncoder().encode(content));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
```

### 5. Express Backend (if not Next.js)
```typescript
// server/routes/chat.ts
import express from 'express';
import OpenAI from 'openai';

const router = express.Router();
const openai = new OpenAI();

router.post('/chat', async (req, res) => {
  const { messages } = req.body;

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Transfer-Encoding', 'chunked');

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages,
    stream: true,
  });

  for await (const chunk of response) {
    const content = chunk.choices[0]?.delta?.content || '';
    res.write(content);
  }

  res.end();
});

export default router;
```

### 6. Markdown Renderer
```tsx
// components/chat/Markdown.tsx
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';

export function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown
      components={{
        code({ node, inline, className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '');
          return !inline && match ? (
            <SyntaxHighlighter language={match[1]} {...props}>
              {String(children).replace(/\n$/, '')}
            </SyntaxHighlighter>
          ) : (
            <code className={className} {...props}>{children}</code>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
```

## Interactive Prompts
1. Which framework? (nextjs/react/vue/vanilla)
2. UI library? (shadcn/tailwind/plain)
3. LLM provider? (openai/anthropic)
4. Include markdown rendering? (y/n)
5. Include code syntax highlighting? (y/n)
6. Include conversation persistence? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `react-markdown` (if markdown)
- `react-syntax-highlighter` (if code highlighting)
- UI library deps

## Output Structure
```
components/chat/
  Chat.tsx
  MessageList.tsx
  ChatInput.tsx
  Markdown.tsx
hooks/
  useChat.ts
app/api/chat/
  route.ts
styles/
  chat.css (if plain CSS)
```

## Success Message
```
✅ Chatbot created!

Framework: Next.js (App Router)
UI: shadcn/ui
LLM: OpenAI

Files created:
  - components/chat/* (4 files)
  - hooks/useChat.ts
  - app/api/chat/route.ts

Usage:
  import { Chat } from '@/components/chat/Chat';
  
  export default function Page() {
    return <Chat />;
  }

Don't forget to set OPENAI_API_KEY in .env!
```
