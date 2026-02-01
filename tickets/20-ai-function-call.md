# TICKET-020: ai-function-call

**Priority:** High (Phase 2)  
**Spec:** `specs/20-ai-function-call.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for LLM function/tool calling setup.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create function definition types
- [ ] Create built-in functions (weather, search, calculator)
- [ ] Implement OpenAI function calling
- [ ] Implement Anthropic tool use
- [ ] Create function registry
- [ ] Implement parallel execution
- [ ] Create schema generator
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-openai or ai-anthropic

## Acceptance Criteria
- `npx ai-function-call` generates function calling setup
- Functions execute correctly
- Multi-turn tool use works
- Registry manages functions
