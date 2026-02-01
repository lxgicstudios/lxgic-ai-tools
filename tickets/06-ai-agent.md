# TICKET-006: ai-agent

**Priority:** High (Phase 3)  
**Spec:** `specs/06-ai-agent.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to scaffold AI agent architectures.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create agent core class
- [ ] Implement tool definition interface
- [ ] Create built-in tools (web-search, calculator, etc)
- [ ] Implement ReAct pattern
- [ ] Implement Plan-and-Execute pattern
- [ ] Implement multi-agent orchestration
- [ ] Create memory system integration
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-function-call (for tool calling)
- ai-memory (for conversation memory)

## Acceptance Criteria
- `npx ai-agent` scaffolds agent framework
- Multiple patterns supported
- Tools execute correctly
- Agents complete multi-step tasks
