# TICKET-012: ai-anthropic

**Priority:** Critical (Phase 1)  
**Spec:** `specs/12-ai-anthropic.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for Anthropic Claude integration setup.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Generate typed client
- [ ] Generate chat helper
- [ ] Generate streaming helper
- [ ] Generate tool use utilities
- [ ] Generate vision helper
- [ ] Generate long context utilities
- [ ] Generate prompt caching support
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None - foundational tool

## Acceptance Criteria
- `npx ai-anthropic` generates full Claude integration
- All features work (chat, stream, tools, vision)
- Long context handling correct
- Prompt caching works
