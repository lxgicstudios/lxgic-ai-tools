# TICKET-018: ai-guardrails

**Priority:** High (Phase 2)  
**Spec:** `specs/18-ai-guardrails.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for LLM input/output validation and safety.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create guardrail configuration
- [ ] Implement prompt injection detection
- [ ] Implement PII detection and sanitization
- [ ] Implement toxicity detection (OpenAI Moderation)
- [ ] Implement output schema validation
- [ ] Implement hallucination detection
- [ ] Create guardrail middleware
- [ ] Create GuardedLLM wrapper
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-openai (for Moderation API)

## Acceptance Criteria
- `npx ai-guardrails` generates safety layer
- Injection attempts blocked
- PII detected and sanitized
- Toxic content flagged
- Schema validation works
