# ai-multimodal

[![npm version](https://img.shields.io/npm/v/ai-multimodal.svg)](https://www.npmjs.com/package/ai-multimodal)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Vision and audio AI integration. GPT-4 Vision, Claude Vision, Whisper. Image analysis, transcription, multimodal prompts.

## Quick Start

```bash
export OPENAI_API_KEY=sk-...

# Analyze image
npx ai-multimodal vision ./image.png "What's in this image?"

# Extract text (OCR)
npx ai-multimodal ocr ./screenshot.png

# Transcribe audio
npx ai-multimodal transcribe ./audio.mp3
```

## Features

- 👁️ **Vision** - Analyze images with GPT-4o
- 📝 **OCR** - Extract text from images
- 🎤 **Transcription** - Convert audio to text
- 🔊 **TTS** - Generate speech from text
- 🔄 **Compare** - Compare multiple images

## Installation

```bash
npx ai-multimodal vision image.png "Describe this"
npm install ai-multimodal
```

## CLI Usage

```bash
# Analyze image
npx ai-multimodal vision ./photo.jpg "What's happening here?"

# Extract text from image
npx ai-multimodal ocr ./document.png

# Describe image for accessibility
npx ai-multimodal describe ./image.png

# Compare two images
npx ai-multimodal compare ./before.png ./after.png

# Transcribe audio
npx ai-multimodal transcribe ./recording.mp3 --language en

# Text to speech
npx ai-multimodal tts "Hello world" ./output.mp3 --voice nova
```

## Programmatic Usage

```typescript
import {
  analyzeImage,
  analyzeImages,
  extractText,
  describeImage,
  compareImages,
  transcribeAudio,
  textToSpeech,
  multimodalChat,
} from 'ai-multimodal';

// Analyze image
const result = await analyzeImage(
  './photo.jpg',
  'What objects are in this image?'
);

// From URL
const result = await analyzeImage(
  'https://example.com/image.jpg',
  'Describe this image'
);

// Extract text (OCR)
const text = await extractText('./screenshot.png');

// Compare images
const comparison = await compareImages(
  './before.png',
  './after.png',
  'What changed between these images?'
);

// Transcribe audio
const transcription = await transcribeAudio('./audio.mp3', {
  language: 'en',
});

// Text to speech
await textToSpeech('Hello world', './output.mp3', {
  voice: 'nova',
  model: 'tts-1-hd',
});

// Multimodal chat
const response = await multimodalChat([
  { type: 'text', content: 'Compare these:' },
  { type: 'image', content: './image1.png' },
  { type: 'image', content: './image2.png' },
]);
```

## Available Voices

| Voice | Description |
|-------|-------------|
| alloy | Neutral |
| echo | Warm |
| fable | British |
| onyx | Deep |
| nova | Friendly |
| shimmer | Soft |

## Part of the LXGIC Dev Toolkit

One of 110+ free developer tools from LXGIC Studios.

- GitHub: https://github.com/lxgicstudios
- Twitter: https://x.com/lxgicstudios
- Website: https://lxgicstudios.com

## License

MIT. Free forever.
