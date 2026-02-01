# TICKET-022: ai-tokenizer

**Priority:** Critical (Phase 1)  
**Spec:** `specs/22-ai-tokenizer.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for token counting and management.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Implement token counting (tiktoken)
- [ ] Implement message token counting
- [ ] Add provider-specific counting
- [ ] Implement text truncation (end, start, middle)
- [ ] Implement message truncation
- [ ] Create token budget manager
- [ ] Implement chunking utilities
- [ ] Implement token statistics
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None - foundational tool

## Acceptance Criteria
- `npx ai-tokenizer` generates tokenizer utilities
- Counting accurate for all providers
- Truncation works correctly
- Budget manager functional
