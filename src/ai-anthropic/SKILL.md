# Anthropic Claude Integration

Set up Claude integration with streaming, tool use, vision, and 200K context.

## Quick Start

```bash
npx ai-anthropic chat "Hello Claude!"
```

## What It Does

- Chat with Claude 3 Opus, Sonnet, and Haiku
- Stream responses in real-time
- Tool/function calling
- Image analysis
- Handle 200K token contexts
- Track API costs

## Usage

```bash
# Chat
npx ai-anthropic chat "Explain quantum computing"

# Stream
npx ai-anthropic chat "Tell me a story" --stream

# Interactive
npx ai-anthropic interactive

# Vision
npx ai-anthropic vision ./image.png "What's this?"

# Generate files
npx ai-anthropic init
```

## Environment

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
