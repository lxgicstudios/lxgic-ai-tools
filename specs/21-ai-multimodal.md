# ai-multimodal

## Purpose
Handle vision, audio, and multi-modal inputs for LLMs. Image analysis, audio transcription, and combined modality workflows.

## Usage
```bash
npx ai-multimodal
npx ai-multimodal --features vision,audio,video
npx ai-multimodal --provider openai
```

## What It Generates

### 1. Image Handling
```typescript
// lib/multimodal/image.ts
import OpenAI from 'openai';
import { readFileSync } from 'fs';
import { lookup } from 'mime-types';

const openai = new OpenAI();

export interface ImageSource {
  type: 'url' | 'base64' | 'file';
  data: string;
  mimeType?: string;
}

export function normalizeImage(source: ImageSource): {
  type: 'image_url';
  image_url: { url: string; detail?: 'low' | 'high' | 'auto' };
} {
  switch (source.type) {
    case 'url':
      return { type: 'image_url', image_url: { url: source.data } };
    
    case 'base64':
      const mime = source.mimeType || 'image/jpeg';
      return {
        type: 'image_url',
        image_url: { url: `data:${mime};base64,${source.data}` },
      };
    
    case 'file':
      const fileBuffer = readFileSync(source.data);
      const fileMime = lookup(source.data) || 'image/jpeg';
      const base64 = fileBuffer.toString('base64');
      return {
        type: 'image_url',
        image_url: { url: `data:${fileMime};base64,${base64}` },
      };
  }
}

export async function analyzeImage(
  image: ImageSource,
  prompt: string,
  options?: { model?: string; detail?: 'low' | 'high' | 'auto' }
): Promise<string> {
  const imageContent = normalizeImage(image);
  if (options?.detail) {
    imageContent.image_url.detail = options.detail;
  }

  const response = await openai.chat.completions.create({
    model: options?.model || 'gpt-4-vision-preview',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          imageContent,
        ],
      },
    ],
    max_tokens: 4096,
  });

  return response.choices[0].message.content || '';
}

export async function analyzeMultipleImages(
  images: ImageSource[],
  prompt: string,
  options?: { model?: string }
): Promise<string> {
  const imageContents = images.map(normalizeImage);

  const response = await openai.chat.completions.create({
    model: options?.model || 'gpt-4-vision-preview',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          ...imageContents,
        ],
      },
    ],
    max_tokens: 4096,
  });

  return response.choices[0].message.content || '';
}

export async function compareImages(
  image1: ImageSource,
  image2: ImageSource,
  prompt?: string
): Promise<string> {
  return analyzeMultipleImages(
    [image1, image2],
    prompt || 'Compare these two images and describe the differences.'
  );
}
```

### 2. Audio Transcription
```typescript
// lib/multimodal/audio.ts
import OpenAI from 'openai';
import { createReadStream } from 'fs';

const openai = new OpenAI();

export interface TranscriptionOptions {
  language?: string;
  prompt?: string;
  responseFormat?: 'json' | 'text' | 'srt' | 'vtt' | 'verbose_json';
  temperature?: number;
}

export async function transcribe(
  audioPath: string,
  options?: TranscriptionOptions
): Promise<string> {
  const response = await openai.audio.transcriptions.create({
    file: createReadStream(audioPath),
    model: 'whisper-1',
    language: options?.language,
    prompt: options?.prompt,
    response_format: options?.responseFormat || 'text',
    temperature: options?.temperature,
  });

  return typeof response === 'string' ? response : response.text;
}

export async function transcribeWithTimestamps(
  audioPath: string,
  options?: Omit<TranscriptionOptions, 'responseFormat'>
): Promise<{
  text: string;
  segments: Array<{
    start: number;
    end: number;
    text: string;
  }>;
}> {
  const response = await openai.audio.transcriptions.create({
    file: createReadStream(audioPath),
    model: 'whisper-1',
    response_format: 'verbose_json',
    ...options,
  });

  return {
    text: response.text,
    segments: response.segments?.map(s => ({
      start: s.start,
      end: s.end,
      text: s.text,
    })) || [],
  };
}

export async function translate(
  audioPath: string,
  options?: Omit<TranscriptionOptions, 'language'>
): Promise<string> {
  const response = await openai.audio.translations.create({
    file: createReadStream(audioPath),
    model: 'whisper-1',
    prompt: options?.prompt,
    response_format: options?.responseFormat || 'text',
  });

  return typeof response === 'string' ? response : response.text;
}
```

### 3. Text-to-Speech
```typescript
// lib/multimodal/tts.ts
import OpenAI from 'openai';
import { writeFileSync } from 'fs';

const openai = new OpenAI();

export type Voice = 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
export type TTSModel = 'tts-1' | 'tts-1-hd';

export interface TTSOptions {
  voice?: Voice;
  model?: TTSModel;
  speed?: number; // 0.25 to 4.0
}

export async function textToSpeech(
  text: string,
  outputPath: string,
  options?: TTSOptions
): Promise<void> {
  const response = await openai.audio.speech.create({
    model: options?.model || 'tts-1',
    voice: options?.voice || 'alloy',
    input: text,
    speed: options?.speed,
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  writeFileSync(outputPath, buffer);
}

export async function textToSpeechStream(
  text: string,
  options?: TTSOptions
): Promise<ReadableStream> {
  const response = await openai.audio.speech.create({
    model: options?.model || 'tts-1',
    voice: options?.voice || 'alloy',
    input: text,
    speed: options?.speed,
  });

  return response.body as unknown as ReadableStream;
}
```

### 4. Video Frame Extraction
```typescript
// lib/multimodal/video.ts
import { exec } from 'child_process';
import { promisify } from 'util';
import { analyzeMultipleImages, ImageSource } from './image';
import { tmpdir } from 'os';
import { join } from 'path';
import { readFileSync, unlinkSync, mkdtempSync } from 'fs';

const execAsync = promisify(exec);

export interface VideoAnalysisOptions {
  frameInterval?: number; // Extract frame every N seconds
  maxFrames?: number;
  prompt?: string;
}

export async function extractFrames(
  videoPath: string,
  options?: VideoAnalysisOptions
): Promise<string[]> {
  const { frameInterval = 5, maxFrames = 10 } = options || {};
  const tempDir = mkdtempSync(join(tmpdir(), 'video-frames-'));
  
  // Use ffmpeg to extract frames
  await execAsync(
    `ffmpeg -i "${videoPath}" -vf "fps=1/${frameInterval}" -frames:v ${maxFrames} "${tempDir}/frame_%04d.jpg"`
  );

  // Get list of frame files
  const { stdout } = await execAsync(`ls "${tempDir}"`);
  const frameFiles = stdout.trim().split('\n').filter(f => f.endsWith('.jpg'));
  
  return frameFiles.map(f => join(tempDir, f));
}

export async function analyzeVideo(
  videoPath: string,
  options?: VideoAnalysisOptions
): Promise<string> {
  const framePaths = await extractFrames(videoPath, options);
  
  try {
    const images: ImageSource[] = framePaths.map(path => ({
      type: 'file' as const,
      data: path,
    }));

    const prompt = options?.prompt || 
      'Analyze these video frames and describe what is happening in the video. Note any key events, actions, or changes between frames.';

    return analyzeMultipleImages(images, prompt);
  } finally {
    // Cleanup temp files
    framePaths.forEach(p => {
      try { unlinkSync(p); } catch {}
    });
  }
}
```

### 5. Multimodal Chat
```typescript
// lib/multimodal/chat.ts
import OpenAI from 'openai';
import { normalizeImage, ImageSource } from './image';

const openai = new OpenAI();

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image'; source: ImageSource };

export interface MultimodalMessage {
  role: 'user' | 'assistant' | 'system';
  content: string | ContentPart[];
}

function buildContent(parts: ContentPart[]): OpenAI.ChatCompletionContentPart[] {
  return parts.map(part => {
    if (part.type === 'text') {
      return { type: 'text', text: part.text };
    }
    return normalizeImage(part.source);
  });
}

export async function multimodalChat(
  messages: MultimodalMessage[],
  options?: { model?: string; maxTokens?: number }
): Promise<string> {
  const formattedMessages: OpenAI.ChatCompletionMessageParam[] = messages.map(msg => {
    if (typeof msg.content === 'string') {
      return { role: msg.role, content: msg.content };
    }
    
    if (msg.role === 'user') {
      return {
        role: 'user',
        content: buildContent(msg.content),
      };
    }
    
    // Assistant messages with images get text extracted
    const textParts = msg.content.filter(p => p.type === 'text');
    return {
      role: msg.role,
      content: textParts.map(p => p.text).join('\n'),
    };
  });

  const response = await openai.chat.completions.create({
    model: options?.model || 'gpt-4-vision-preview',
    messages: formattedMessages,
    max_tokens: options?.maxTokens || 4096,
  });

  return response.choices[0].message.content || '';
}

// React hook for multimodal chat
export function useMultimodalChat() {
  const [messages, setMessages] = useState<MultimodalMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = async (content: string | ContentPart[]) => {
    const userMessage: MultimodalMessage = { role: 'user', content };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await multimodalChat([...messages, userMessage]);
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } finally {
      setIsLoading(false);
    }
  };

  return { messages, sendMessage, isLoading };
}
```

### 6. Document Analysis (OCR + Vision)
```typescript
// lib/multimodal/document.ts
import { analyzeImage, ImageSource } from './image';

export interface DocumentAnalysisResult {
  text: string;
  structure: {
    title?: string;
    sections?: string[];
    tables?: string[];
  };
  metadata: {
    type: string;
    pages?: number;
    language?: string;
  };
}

export async function analyzeDocument(
  image: ImageSource,
  options?: { extractTables?: boolean; language?: string }
): Promise<DocumentAnalysisResult> {
  const prompt = `Analyze this document image and extract:
1. All text content (OCR)
2. Document structure (title, sections, headings)
${options?.extractTables ? '3. Any tables (format as markdown)' : ''}

Respond in JSON format:
{
  "text": "full extracted text",
  "structure": {
    "title": "document title if found",
    "sections": ["section headings"],
    "tables": ["markdown tables if requested"]
  },
  "metadata": {
    "type": "document type (invoice, form, letter, etc)",
    "language": "detected language"
  }
}`;

  const response = await analyzeImage(image, prompt, { detail: 'high' });
  
  try {
    return JSON.parse(response);
  } catch {
    return {
      text: response,
      structure: {},
      metadata: { type: 'unknown' },
    };
  }
}

export async function extractTextFromImage(image: ImageSource): Promise<string> {
  return analyzeImage(
    image,
    'Extract all text from this image. Return only the text, preserving formatting where possible.',
    { detail: 'high' }
  );
}
```

## Interactive Prompts
1. Which modalities? (multi-select: vision, audio, video, tts)
2. Provider? (openai/anthropic/google)
3. Include document analysis? (y/n)
4. Include video processing? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `mime-types`
- `ffmpeg` (system dependency for video)

## Output Structure
```
lib/multimodal/
  image.ts     # Image analysis
  audio.ts     # Transcription
  tts.ts       # Text-to-speech
  video.ts     # Video processing
  chat.ts      # Multimodal chat
  document.ts  # Document/OCR
  index.ts     # Exports
```

## Success Message
```
✅ Multimodal utilities created!

Features:
  ✓ Image analysis (single & multiple)
  ✓ Audio transcription (Whisper)
  ✓ Text-to-speech
  ✓ Video frame analysis
  ✓ Document OCR
  ✓ Multimodal chat

Usage:
  import { analyzeImage, transcribe, textToSpeech } from '@/lib/multimodal';

  const description = await analyzeImage({ type: 'url', data: imageUrl }, "What's in this image?");
  const text = await transcribe('./audio.mp3');
  await textToSpeech('Hello world', './output.mp3');
```
