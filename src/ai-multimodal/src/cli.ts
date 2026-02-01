#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import {
  analyzeImage,
  extractText,
  describeImage,
  compareImages,
  transcribeAudio,
  textToSpeech,
} from './index';

const program = new Command();

program
  .name('ai-multimodal')
  .description('Vision and audio AI integration. Image analysis, transcription, TTS.')
  .version('1.0.0');

// Vision command
program
  .command('vision')
  .description('Analyze an image')
  .argument('<image>', 'Image URL or file path')
  .argument('<prompt>', 'Prompt for analysis')
  .option('-m, --model <model>', 'Model to use', 'gpt-4o')
  .option('-d, --detail <level>', 'Detail level (low|high|auto)', 'auto')
  .action(async (image, prompt, options) => {
    try {
      console.log(chalk.cyan('\n👁️ Analyzing image...\n'));

      const result = await analyzeImage(image, prompt, {
        model: options.model,
        detail: options.detail,
      });

      console.log(chalk.bold('Result:'));
      console.log(result.content);

      if (result.usage) {
        console.log(chalk.gray(`\nTokens: ${result.usage.promptTokens} in, ${result.usage.completionTokens} out`));
      }
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// OCR command
program
  .command('ocr')
  .description('Extract text from image')
  .argument('<image>', 'Image URL or file path')
  .option('-m, --model <model>', 'Model to use', 'gpt-4o')
  .action(async (image, options) => {
    try {
      console.log(chalk.cyan('\n📝 Extracting text...\n'));

      const text = await extractText(image, { model: options.model });

      console.log(chalk.bold('Extracted Text:'));
      console.log(text);
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Describe command
program
  .command('describe')
  .description('Describe image for accessibility')
  .argument('<image>', 'Image URL or file path')
  .option('-m, --model <model>', 'Model to use', 'gpt-4o')
  .action(async (image, options) => {
    try {
      console.log(chalk.cyan('\n🖼️ Generating description...\n'));

      const description = await describeImage(image, { model: options.model });

      console.log(chalk.bold('Description:'));
      console.log(description);
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Compare command
program
  .command('compare')
  .description('Compare two images')
  .argument('<image1>', 'First image')
  .argument('<image2>', 'Second image')
  .option('-p, --prompt <prompt>', 'Custom comparison prompt')
  .option('-m, --model <model>', 'Model to use', 'gpt-4o')
  .action(async (image1, image2, options) => {
    try {
      console.log(chalk.cyan('\n🔄 Comparing images...\n'));

      const result = await compareImages(image1, image2, options.prompt, {
        model: options.model,
      });

      console.log(chalk.bold('Comparison:'));
      console.log(result.content);
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Transcribe command
program
  .command('transcribe')
  .description('Transcribe audio file')
  .argument('<audio>', 'Audio file path')
  .option('-l, --language <lang>', 'Language code (e.g., en, es)')
  .option('-p, --prompt <prompt>', 'Context prompt')
  .action(async (audio, options) => {
    try {
      if (!fs.existsSync(audio)) {
        console.error(chalk.red(`File not found: ${audio}`));
        process.exit(1);
      }

      console.log(chalk.cyan('\n🎤 Transcribing audio...\n'));

      const result = await transcribeAudio(audio, {
        language: options.language,
        prompt: options.prompt,
      });

      console.log(chalk.bold('Transcription:'));
      console.log(result.text);
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// TTS command
program
  .command('tts')
  .description('Convert text to speech')
  .argument('<text>', 'Text to speak')
  .argument('<output>', 'Output file path')
  .option('-v, --voice <voice>', 'Voice (alloy|echo|fable|onyx|nova|shimmer)', 'alloy')
  .option('-m, --model <model>', 'Model (tts-1|tts-1-hd)', 'tts-1')
  .option('-s, --speed <speed>', 'Speed (0.25-4.0)', parseFloat, 1)
  .action(async (text, output, options) => {
    try {
      console.log(chalk.cyan('\n🔊 Generating speech...\n'));

      await textToSpeech(text, output, {
        voice: options.voice,
        model: options.model,
        speed: options.speed,
      });

      console.log(chalk.green(`✓ Saved to ${output}`));
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Init command
program
  .command('init')
  .description('Generate multimodal utilities for your project')
  .option('-d, --dir <path>', 'Output directory', './lib/multimodal')
  .option('--js', 'Generate JavaScript')
  .action((options) => {
    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const code = `// Multimodal Utilities
// Generated by ai-multimodal

import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function analyzeImage(imagePath${options.js ? '' : ': string'}, prompt${options.js ? '' : ': string'}) {
  const buffer = fs.readFileSync(imagePath);
  const base64 = buffer.toString('base64');
  const ext = path.extname(imagePath).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg';

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [{
      role: 'user',
      content: [
        { type: 'image_url', image_url: { url: \`data:\${mediaType};base64,\${base64}\` } },
        { type: 'text', text: prompt },
      ],
    }],
  });

  return response.choices[0].message.content;
}

export async function transcribe(audioPath${options.js ? '' : ': string'}) {
  const file = fs.createReadStream(audioPath);
  const response = await openai.audio.transcriptions.create({
    model: 'whisper-1',
    file,
  });
  return response.text;
}
`;

    fs.writeFileSync(`${dir}/index.${ext}`, code);
    console.log(chalk.green(`✓ Created ${dir}/index.${ext}`));

    console.log(chalk.cyan('\n✅ Multimodal utilities generated!'));
    console.log(chalk.gray('\nUsage:'));
    console.log(chalk.gray(`  import { analyzeImage, transcribe } from '${dir}';`));
  });

program.parse();
