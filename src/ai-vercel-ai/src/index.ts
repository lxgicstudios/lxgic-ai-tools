/**
 * ai-vercel-ai - Vercel AI SDK scaffolding
 */

export function generateAPIRoute(): string {
  return `// Vercel AI SDK Route
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';

export async function POST(req: Request) {
  const { messages } = await req.json();
  const result = await streamText({ model: openai('gpt-4-turbo'), messages });
  return result.toDataStreamResponse();
}`;
}

export function generateUseChat(): string {
  return `// Chat Component with useChat
'use client';
import { useChat } from 'ai/react';

export default function Chat() {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat();

  return (
    <div>
      {messages.map(m => <div key={m.id}>{m.role}: {m.content}</div>)}
      <form onSubmit={handleSubmit}>
        <input value={input} onChange={handleInputChange} disabled={isLoading} />
      </form>
    </div>
  );
}`;
}
