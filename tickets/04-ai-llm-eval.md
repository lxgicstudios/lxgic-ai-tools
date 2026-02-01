# TICKET-004: ai-llm-eval

**Priority:** Medium (Phase 5)  
**Spec:** `specs/04-ai-llm-eval.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for LLM output evaluation and testing.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander (init, run, report)
- [ ] Create eval config schema
- [ ] Create test set schema
- [ ] Implement built-in evaluators (relevance, factuality, coherence)
- [ ] Implement custom evaluator template
- [ ] Create assertion helpers
- [ ] Implement eval runner
- [ ] Implement report generator (JSON, Markdown, HTML)
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- LLM provider (ai-openai or ai-anthropic)

## Acceptance Criteria
- `npx ai-llm-eval init` creates config
- `npx ai-llm-eval run` executes tests
- `npx ai-llm-eval report` generates reports
- Evaluators produce consistent scores
