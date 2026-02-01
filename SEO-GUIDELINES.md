# LXGIC Tools SEO Guidelines

Based on existing tools and npm/GitHub best practices.

---

## package.json

### Name
- Short, memorable, lowercase
- Format: `ai-{function}` (matches brand pattern)
- Example: `ai-vector-db`, `ai-rag`, `ai-chatbot`

### Description
- Front-load keywords
- Under 200 chars
- Action-oriented: "Generate...", "Create...", "Set up..."
- Include key tech terms
- Example: "Generate RAG pipelines with vector search, embeddings, and LLM integration. Pinecone, Weaviate, OpenAI support."

### Keywords (20+ per package)
Always include:
- `ai`, `llm`, `gpt`, `openai`, `anthropic`, `claude`
- `cli`, `npx`, `nodejs`, `typescript`
- `developer-tools`, `automation`, `zero-config`
- `agentic`, `ai-agent` (trending terms)
- Tool-specific terms (e.g., `vector-database`, `embeddings`, `rag`)

### Repository & Homepage
- Repository: `https://github.com/lxgicstudios/{tool-name}`
- Homepage: `https://lxgicstudios.com/tools/{tool-name}` (if exists)

---

## README.md

### Structure
1. **Title** - Tool name with emoji
2. **Badges** - npm version, license, TypeScript, GitHub stars
3. **One-liner** - What it does in one sentence
4. **Quick Start** - `npx {tool}` command
5. **Features** - Bullet list
6. **Installation** - npm/npx options
7. **Usage** - Code examples
8. **Configuration** - Options/flags
9. **API Reference** - If applicable
10. **Contributing** - Link to guidelines
11. **License** - MIT
12. **LXGIC Studios footer** - Links to other tools, socials

### Badges to Include
```markdown
[![npm version](https://img.shields.io/npm/v/{package-name}.svg)](https://www.npmjs.com/package/{package-name})
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
```

---

## GitHub Repository

### Topics (Tags)
Add 10-20 topics:
- `ai`, `llm`, `openai`, `gpt`, `claude`, `anthropic`
- `cli`, `npx`, `developer-tools`
- `typescript`, `nodejs`
- Tool-specific: `vector-database`, `rag`, `embeddings`, etc.

### Description
- Same as package.json description
- Include key action words

### About Section
- Website link
- Topics applied
- Releases tagged

---

## SKILL.md (for OpenClaw/MCP)

Every tool gets a SKILL.md for AI agent discovery:
- Quick description
- Usage examples
- Part of LXGIC toolkit mention
- Links to socials/website

---

## File Structure

```
{tool-name}/
├── src/
│   ├── index.ts      # Main exports
│   └── cli.ts        # CLI entry point
├── .gitignore
├── package.json      # SEO-optimized
├── README.md         # SEO-optimized
├── SKILL.md          # For AI agents
├── LICENSE           # MIT
└── tsconfig.json
```

---

## Publishing Checklist

- [ ] package.json has 20+ keywords
- [ ] Description is keyword-rich and under 200 chars
- [ ] README has all sections and badges
- [ ] GitHub topics added (10-20)
- [ ] SKILL.md included
- [ ] Repository linked in package.json
- [ ] MIT license
- [ ] TypeScript types included
- [ ] Works with `npx {tool-name}`

---

## Brand Consistency

- Author: "LXGIC Studios"
- License: MIT
- Tagline: "Free AI dev tools. No installs. Just npx and go."
- Links:
  - GitHub: https://github.com/lxgicstudios
  - Twitter: https://x.com/lxgicstudios
  - Website: https://lxgicstudios.com
  - npm: https://www.npmjs.com/~lxgicstudios
