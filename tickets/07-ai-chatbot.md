# TICKET-007: ai-chatbot

**Priority:** High (Phase 3)  
**Spec:** `specs/07-ai-chatbot.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to generate drop-in chat UI components.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Add framework support (Next.js, React, Vue, Vanilla)
- [ ] Add UI library support (shadcn, Tailwind, plain CSS)
- [ ] Generate Chat component
- [ ] Generate MessageList component
- [ ] Generate ChatInput component
- [ ] Generate useChat hook with streaming
- [ ] Generate API route
- [ ] Generate Markdown renderer
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-streaming (for SSE)
- ai-openai or ai-anthropic (for LLM)

## Acceptance Criteria
- `npx ai-chatbot` generates full chat implementation
- Streaming works in UI
- Multiple frameworks supported
- Markdown renders correctly
