# TICKET-015: ai-ollama

**Priority:** Medium (Phase 4)  
**Spec:** `specs/15-ai-ollama.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for local LLM setup with Ollama.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Generate Ollama client wrapper
- [ ] Generate chat helper
- [ ] Generate streaming helper
- [ ] Generate embeddings utilities
- [ ] Generate model management (pull, delete, list)
- [ ] Generate code completion helpers
- [ ] Generate API routes
- [ ] Generate setup script
- [ ] Generate Docker Compose config
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None

## Acceptance Criteria
- `npx ai-ollama` generates Ollama integration
- Local models work correctly
- Streaming functions properly
- Model management works
