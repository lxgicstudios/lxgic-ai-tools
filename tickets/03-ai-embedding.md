# TICKET-003: ai-embedding

**Priority:** High (Phase 1)  
**Spec:** `specs/03-ai-embedding.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to generate embedding utilities.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Add provider support (OpenAI, Cohere, Voyage, HuggingFace, Ollama)
- [ ] Generate embedding client code
- [ ] Generate caching layer
- [ ] Generate similarity functions
- [ ] Generate batch processing utilities
- [ ] Generate CLI embed script
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None - foundational tool

## Acceptance Criteria
- `npx ai-embedding` generates embedding utilities
- Multiple providers supported
- Caching works correctly
- Similarity functions accurate
