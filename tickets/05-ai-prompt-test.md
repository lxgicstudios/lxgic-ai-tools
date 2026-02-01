# TICKET-005: ai-prompt-test

**Priority:** Medium (Phase 5)  
**Spec:** `specs/05-ai-prompt-test.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for unit testing prompts.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander (init, run, update)
- [ ] Create prompt definition format
- [ ] Implement assertion types
- [ ] Implement test runner
- [ ] Implement snapshot testing
- [ ] Implement variable injection
- [ ] Add watch mode
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- LLM provider (ai-openai or ai-anthropic)

## Acceptance Criteria
- `npx ai-prompt-test run` executes prompt tests
- `npx ai-prompt-test run -w` watch mode works
- Snapshots capture and compare outputs
- Assertions validate responses
