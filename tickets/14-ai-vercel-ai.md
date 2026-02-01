# TICKET-014: ai-vercel-ai

**Priority:** Medium (Phase 4)  
**Spec:** `specs/14-ai-vercel-ai.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for Vercel AI SDK setup.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Generate provider configuration
- [ ] Generate chat API route
- [ ] Generate Chat component with useChat
- [ ] Generate completion API route
- [ ] Generate Completion component
- [ ] Generate tool calling setup
- [ ] Generate structured output (generateObject)
- [ ] Generate multi-provider support
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None

## Acceptance Criteria
- `npx ai-vercel-ai` generates Vercel AI SDK setup
- Streaming works in components
- Tools execute correctly
- Multiple providers supported
