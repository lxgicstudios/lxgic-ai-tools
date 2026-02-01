/**
 * ai-ollama - Local LLM setup with Ollama
 */

export function generateOllamaClient(): string {
  return `// Ollama Client
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

export async function chat(model: string, messages: { role: string; content: string }[]) {
  const res = await fetch(\`\${OLLAMA_URL}/api/chat\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: false }),
  });
  const data = await res.json();
  return data.message.content;
}

export async function generate(model: string, prompt: string) {
  const res = await fetch(\`\${OLLAMA_URL}/api/generate\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false }),
  });
  const data = await res.json();
  return data.response;
}

export async function listModels() {
  const res = await fetch(\`\${OLLAMA_URL}/api/tags\`);
  const data = await res.json();
  return data.models;
}`;
}
