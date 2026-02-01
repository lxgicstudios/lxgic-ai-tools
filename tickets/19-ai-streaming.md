# TICKET-019: ai-streaming

**Priority:** High (Phase 2)  
**Spec:** `specs/19-ai-streaming.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for SSE streaming setup.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create SSE stream utilities
- [ ] Implement OpenAI streaming
- [ ] Implement Anthropic streaming
- [ ] Generate Next.js API route
- [ ] Generate Express middleware
- [ ] Generate client-side consumer
- [ ] Generate React hook (useStream)
- [ ] Add backpressure handling
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-openai or ai-anthropic

## Acceptance Criteria
- `npx ai-streaming` generates streaming utilities
- SSE works correctly
- Multiple frameworks supported
- Client consumption works
