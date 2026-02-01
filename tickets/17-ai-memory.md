# TICKET-017: ai-memory

**Priority:** High (Phase 2)  
**Spec:** `specs/17-ai-memory.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for conversation memory and context management.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create Memory interface
- [ ] Implement BufferMemory
- [ ] Implement WindowMemory
- [ ] Implement SummaryMemory
- [ ] Implement VectorMemory
- [ ] Implement HybridMemory
- [ ] Implement RedisMemory (persistent)
- [ ] Create memory factory
- [ ] Create chatWithMemory integration
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-embedding (for vector memory)

## Acceptance Criteria
- `npx ai-memory` generates memory system
- All strategies work correctly
- Persistence with Redis works
- Integration with chat functions
