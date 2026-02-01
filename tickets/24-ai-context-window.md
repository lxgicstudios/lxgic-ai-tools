# TICKET-024: ai-context-window

**Priority:** Medium (Phase 5)  
**Spec:** `specs/24-ai-context-window.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for context window management.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create context window configurations
- [ ] Implement ContextManager class
- [ ] Implement priority-based content selection
- [ ] Implement compression strategies (summarize, extract, truncate)
- [ ] Implement SlidingWindow class
- [ ] Implement document chunking
- [ ] Implement map-reduce processing
- [ ] Create utility functions
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-tokenizer (for token counting)

## Acceptance Criteria
- `npx ai-context-window` generates context management
- Priority selection works
- Compression reduces tokens
- Chunking handles long documents
