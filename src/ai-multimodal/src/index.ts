/**
 * ai-multimodal
 * Vision and audio AI integration
 * 
 * @packageDocumentation
 */

import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// Client Setup
// ============================================================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================================================
// Types
// ============================================================================

export interface ImageSource {
  type: 'url' | 'base64' | 'file';
  url?: string;
  base64?: string;
  filePath?: string;
  mediaType?: string;
}

export interface VisionOptions {
  model?: string;
  maxTokens?: number;
  detail?: 'low' | 'high' | 'auto';
}

export interface TranscriptionOptions {
  model?: string;
  language?: string;
  prompt?: string;
  format?: 'json' | 'text' | 'srt' | 'vtt';
}

export interface VisionResult {
  content: string;
  model: string;
  usage?: { promptTokens: number; completionTokens: number };
}

export interface TranscriptionResult {
  text: string;
  duration?: number;
  language?: string;
}

// ============================================================================
// Image Utilities
// ============================================================================

/**
 * Convert file to base64
 */
export function fileToBase64(filePath: string): { base64: string; mediaType: string } {
  const buffer = fs.readFileSync(filePath);
  const base64 = buffer.toString('base64');

  const ext = path.extname(filePath).toLowerCase();
  const mediaTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  };

  return {
    base64,
    mediaType: mediaTypes[ext] || 'image/jpeg',
  };
}

/**
 * Fetch image URL and convert to base64
 */
export async function urlToBase64(url: string): Promise<{ base64: string; mediaType: string }> {
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');
  const mediaType = response.headers.get('content-type') || 'image/jpeg';

  return { base64, mediaType };
}

/**
 * Prepare image for API
 */
export async function prepareImage(source: ImageSource): Promise<{
  type: 'image_url';
  image_url: { url: string; detail?: 'low' | 'high' | 'auto' };
}> {
  if (source.type === 'url' && source.url) {
    return {
      type: 'image_url',
      image_url: { url: source.url },
    };
  }

  if (source.type === 'base64' && source.base64) {
    const mediaType = source.mediaType || 'image/jpeg';
    return {
      type: 'image_url',
      image_url: { url: `data:${mediaType};base64,${source.base64}` },
    };
  }

  if (source.type === 'file' && source.filePath) {
    const { base64, mediaType } = fileToBase64(source.filePath);
    return {
      type: 'image_url',
      image_url: { url: `data:${mediaType};base64,${base64}` },
    };
  }

  throw new Error('Invalid image source');
}

// ============================================================================
// Vision API
// ============================================================================

/**
 * Analyze image with GPT-4 Vision
 */
export async function analyzeImage(
  source: ImageSource | string,
  prompt: string,
  options: VisionOptions = {}
): Promise<VisionResult> {
  const { model = 'gpt-4o', maxTokens = 1000, detail = 'auto' } = options;

  // Handle string as URL or file path
  let imageSource: ImageSource;
  if (typeof source === 'string') {
    if (source.startsWith('http')) {
      imageSource = { type: 'url', url: source };
    } else {
      imageSource = { type: 'file', filePath: source };
    }
  } else {
    imageSource = source;
  }

  const preparedImage = await prepareImage(imageSource);
  preparedImage.image_url.detail = detail;

  const response = await openai.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: [
      {
        role: 'user',
        content: [
          preparedImage,
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  return {
    content: response.choices[0].message.content || '',
    model,
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
        }
      : undefined,
  };
}

/**
 * Analyze multiple images
 */
export async function analyzeImages(
  sources: Array<ImageSource | string>,
  prompt: string,
  options: VisionOptions = {}
): Promise<VisionResult> {
  const { model = 'gpt-4o', maxTokens = 1000, detail = 'auto' } = options;

  const imageContent: Array<{
    type: 'image_url';
    image_url: { url: string; detail?: 'low' | 'high' | 'auto' };
  }> = [];

  for (const source of sources) {
    let imageSource: ImageSource;
    if (typeof source === 'string') {
      if (source.startsWith('http')) {
        imageSource = { type: 'url', url: source };
      } else {
        imageSource = { type: 'file', filePath: source };
      }
    } else {
      imageSource = source;
    }

    const prepared = await prepareImage(imageSource);
    prepared.image_url.detail = detail;
    imageContent.push(prepared);
  }

  const response = await openai.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: [
      {
        role: 'user',
        content: [
          ...imageContent,
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  return {
    content: response.choices[0].message.content || '',
    model,
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
        }
      : undefined,
  };
}

/**
 * Compare two images
 */
export async function compareImages(
  image1: ImageSource | string,
  image2: ImageSource | string,
  prompt?: string,
  options: VisionOptions = {}
): Promise<VisionResult> {
  const defaultPrompt = prompt || 'Compare these two images. What are the similarities and differences?';
  return analyzeImages([image1, image2], defaultPrompt, options);
}

/**
 * Extract text from image (OCR)
 */
export async function extractText(
  source: ImageSource | string,
  options: VisionOptions = {}
): Promise<string> {
  const result = await analyzeImage(
    source,
    'Extract all text from this image. Return only the extracted text, preserving the layout as much as possible.',
    options
  );
  return result.content;
}

/**
 * Describe image for accessibility
 */
export async function describeImage(
  source: ImageSource | string,
  options: VisionOptions = {}
): Promise<string> {
  const result = await analyzeImage(
    source,
    'Provide a detailed description of this image for someone who cannot see it. Include colors, objects, people, text, and spatial relationships.',
    options
  );
  return result.content;
}

// ============================================================================
// Audio API
// ============================================================================

/**
 * Transcribe audio with Whisper
 */
export async function transcribeAudio(
  filePath: string,
  options: TranscriptionOptions = {}
): Promise<TranscriptionResult> {
  const { model = 'whisper-1', language, prompt, format = 'json' } = options;

  const file = fs.createReadStream(filePath);

  const response = await openai.audio.transcriptions.create({
    model,
    file,
    language,
    prompt,
    response_format: format === 'json' ? 'json' : format,
  });

  if (typeof response === 'string') {
    return { text: response };
  }

  return {
    text: response.text,
  };
}

/**
 * Translate audio to English
 */
export async function translateAudio(
  filePath: string,
  options: Omit<TranscriptionOptions, 'language'> = {}
): Promise<TranscriptionResult> {
  const { model = 'whisper-1', prompt } = options;

  const file = fs.createReadStream(filePath);

  const response = await openai.audio.translations.create({
    model,
    file,
    prompt,
  });

  return {
    text: response.text,
  };
}

/**
 * Generate speech from text
 */
export async function textToSpeech(
  text: string,
  outputPath: string,
  options: {
    voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
    model?: 'tts-1' | 'tts-1-hd';
    speed?: number;
  } = {}
): Promise<void> {
  const { voice = 'alloy', model = 'tts-1', speed = 1 } = options;

  const response = await openai.audio.speech.create({
    model,
    voice,
    input: text,
    speed,
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(outputPath, buffer);
}

// ============================================================================
// Multimodal Prompts
// ============================================================================

export interface MultimodalContent {
  type: 'text' | 'image';
  content: string; // Text or image URL/path
}

/**
 * Create multimodal chat
 */
export async function multimodalChat(
  contents: MultimodalContent[],
  options: VisionOptions = {}
): Promise<VisionResult> {
  const { model = 'gpt-4o', maxTokens = 1000 } = options;

  const messageContent: Array<any> = [];

  for (const item of contents) {
    if (item.type === 'text') {
      messageContent.push({ type: 'text', text: item.content });
    } else {
      let imageSource: ImageSource;
      if (item.content.startsWith('http')) {
        imageSource = { type: 'url', url: item.content };
      } else {
        imageSource = { type: 'file', filePath: item.content };
      }
      messageContent.push(await prepareImage(imageSource));
    }
  }

  const response = await openai.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content: messageContent }],
  });

  return {
    content: response.choices[0].message.content || '',
    model,
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
        }
      : undefined,
  };
}
