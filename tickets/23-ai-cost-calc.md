# TICKET-023: ai-cost-calc

**Priority:** Medium (Phase 5)  
**Spec:** `specs/23-ai-cost-calc.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for LLM cost tracking and estimation.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Create pricing data for all providers
- [ ] Implement cost calculator
- [ ] Implement usage tracker
- [ ] Add budget alerts
- [ ] Implement persistent storage (file, Redis)
- [ ] Implement cost optimization suggestions
- [ ] Implement report generator
- [ ] Create API middleware
- [ ] Create OpenAI client wrapper
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
None

## Acceptance Criteria
- `npx ai-cost-calc` generates cost tracking
- Pricing accurate for all models
- Budget alerts trigger
- Reports generate correctly
