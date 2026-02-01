# TICKET-008: ai-semantic-search

**Priority:** High (Phase 3)  
**Spec:** `specs/08-ai-semantic-search.md`  
**Status:** Ready to Build

## Summary
Create CLI tool to implement semantic search.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Generate search indexer
- [ ] Generate search function
- [ ] Generate hybrid search (semantic + keyword)
- [ ] Generate API route
- [ ] Generate SearchBox component
- [ ] Generate SearchResults component
- [ ] Generate indexing script
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-vector-db (for storage)
- ai-embedding (for embeddings)

## Acceptance Criteria
- `npx ai-semantic-search` scaffolds search implementation
- Indexing works on documents
- Search returns relevant results
- UI components work
