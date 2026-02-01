# TICKET-002: ai-rag

**Priority:** High (Phase 3)  
**Spec:** `specs/02-ai-rag.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to scaffold complete RAG pipelines.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Add template system (chat-with-docs, search-assistant, etc)
- [ ] Generate document loader code
- [ ] Generate chunking strategy code
- [ ] Generate embedding code
- [ ] Generate retrieval logic
- [ ] Generate response generation
- [ ] Generate ingestion script
- [ ] Generate API routes (Next.js)
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-vector-db (for storage)
- ai-embedding (for embeddings)

## Acceptance Criteria
- `npx ai-rag` scaffolds full RAG pipeline
- Templates work out of the box
- Ingestion script processes documents
- API route handles queries
