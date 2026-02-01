# TICKET-001: ai-vector-db

**Priority:** High (Phase 1)  
**Spec:** `specs/01-ai-vector-db.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to scaffold vector database setup for AI applications.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Add provider templates (Pinecone, Weaviate, Qdrant, Chroma, pgvector, Supabase, Milvus)
- [ ] Add framework detection (Next.js, Express, etc)
- [ ] Generate client setup code
- [ ] Generate type definitions
- [ ] Generate helper functions (upsert, query, delete)
- [ ] Generate .env.example updates
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None - foundational tool

## Acceptance Criteria
- `npx ai-vector-db` runs interactive setup
- `npx ai-vector-db --provider pinecone` generates Pinecone setup
- Generated code is TypeScript, well-commented
- Works with common frameworks
