# OpenAI Integration

Set up OpenAI integration with streaming, function calling, vision, and cost tracking.

## Quick Start

```bash
npx ai-openai chat "Hello, how are you?"
```

## What It Does

- Chat with GPT-4 and GPT-3.5
- Stream responses in real-time
- Function/tool calling
- Image analysis with GPT-4V
- Generate embeddings
- Track API costs automatically

## Usage

```bash
# Chat
npx ai-openai chat "Explain quantum computing"

# Stream response
npx ai-openai chat "Tell me a story" --stream

# Interactive mode
npx ai-openai interactive

# Analyze image
npx ai-openai vision ./image.png "What's in this?"

# Generate embeddings
npx ai-openai embed "Hello world"

# Generate integration files
npx ai-openai init
```

## Environment

```bash
export OPENAI_API_KEY=sk-...
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios. No paywalls, no sign-ups.

**Find more:**
- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Substack: https://lxgicstudios.substack.com
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
