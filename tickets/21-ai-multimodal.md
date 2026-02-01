# TICKET-021: ai-multimodal

**Priority:** Medium (Phase 5)  
**Spec:** `specs/21-ai-multimodal.md`  
**Status:** Ready to Build

## Summary
Create CLI tool for vision, audio, and multi-modal inputs.

## Tasks
- [ ] Create npm package structure
- [ ] Implement CLI with commander
- [ ] Implement image handling (URL, base64, file)
- [ ] Implement image analysis (single, multiple, compare)
- [ ] Implement audio transcription (Whisper)
- [ ] Implement text-to-speech
- [ ] Implement video frame extraction
- [ ] Implement video analysis
- [ ] Implement multimodal chat
- [ ] Implement document OCR
- [ ] Add interactive prompts
- [ ] Write README
- [ ] Test with npx

## Dependencies
- ai-openai (for vision, Whisper, TTS)
- ffmpeg (system dependency for video)

## Acceptance Criteria
- `npx ai-multimodal` generates multimodal utilities
- Image analysis works
- Audio transcription accurate
- Video processing functional
