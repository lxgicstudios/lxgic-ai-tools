# TICKET-009: ai-fine-tune

**Priority:** Medium (Phase 5)  
**Spec:** `specs/09-ai-fine-tune.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for preparing fine-tuning datasets.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander (convert, validate, augment, upload, train, status)
- [ ] Implement data converter (CSV, JSON to JSONL)
- [ ] Implement data validator
- [ ] Implement data augmentation
- [ ] Implement upload manager
- [ ] Implement fine-tune job management
- [ ] Create sample data templates
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-openai (for OpenAI fine-tuning API)

## Acceptance Criteria
- `npx ai-fine-tune convert` converts data formats
- `npx ai-fine-tune validate` validates datasets
- `npx ai-fine-tune upload` uploads to provider
- Full fine-tuning workflow works
