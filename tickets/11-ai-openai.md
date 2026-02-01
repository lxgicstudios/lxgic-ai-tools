# TICKET-011: ai-openai

**Priority:** Critical (Phase 1)  
**Spec:** `specs/11-ai-openai.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for OpenAI integration setup.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Generate typed client wrapper
- [ ] Generate chat helper
- [ ] Generate streaming helper
- [ ] Generate function calling utilities
- [ ] Generate vision helper
- [ ] Generate rate limiter
- [ ] Generate cost tracker
- [ ] Generate error handling
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None - foundational tool

## Acceptance Criteria
- `npx ai-openai` generates full OpenAI integration
- All features work (chat, stream, functions, vision)
- Rate limiting prevents 429s
- Cost tracking accurate
