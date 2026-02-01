#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as readline from 'readline';
import {
  chat,
  streamChat,
  embed,
  analyzeImage,
  costTracker,
  MODELS,
  PRICING,
} from './index';

const program = new Command();

program
  .name('ai-openai')
  .description('OpenAI integration with streaming, functions, vision, and cost tracking.')
  .version('1.0.0');

// Chat command
program
  .command('chat')
  .description('Send a chat message')
  .argument('<prompt>', 'The prompt to send')
  .option('-m, --model <model>', 'Model to use', 'gpt-4-turbo')
  .option('-t, --temperature <temp>', 'Temperature (0-2)', parseFloat, 0.7)
  .option('--max-tokens <tokens>', 'Maximum tokens', parseInt, 4096)
  .option('-s, --system <prompt>', 'System prompt')
  .option('--json', 'Request JSON response')
  .option('--stream', 'Stream the response')
  .action(async (prompt, options) => {
    try {
      if (options.stream) {
        process.stdout.write(chalk.cyan('Assistant: '));
        for await (const chunk of streamChat(prompt, {
          model: options.model,
          temperature: options.temperature,
          maxTokens: options.maxTokens,
          systemPrompt: options.system,
        })) {
          process.stdout.write(chunk);
        }
        console.log('\n');
      } else {
        const response = await chat(prompt, {
          model: options.model,
          temperature: options.temperature,
          maxTokens: options.maxTokens,
          systemPrompt: options.system,
          responseFormat: options.json ? 'json' : 'text',
        });
        console.log(chalk.cyan('Assistant:'), response);
      }

      // Show cost
      const report = costTracker.getReport();
      console.log(chalk.gray(`\n💰 Cost: $${report.totalCost.toFixed(6)}`));
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Interactive chat command
program
  .command('interactive')
  .alias('i')
  .description('Start interactive chat session')
  .option('-m, --model <model>', 'Model to use', 'gpt-4-turbo')
  .option('-s, --system <prompt>', 'System prompt')
  .action(async (options) => {
    console.log(chalk.cyan(`\n🤖 OpenAI Chat (${options.model})`));
    console.log(chalk.gray('Type "exit" to quit, "cost" to show usage\n'));

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const askQuestion = () => {
      rl.question(chalk.green('You: '), async (input) => {
        const trimmed = input.trim();

        if (trimmed.toLowerCase() === 'exit') {
          const report = costTracker.getReport();
          console.log(chalk.cyan(`\n💰 Total cost: $${report.totalCost.toFixed(6)}`));
          rl.close();
          return;
        }

        if (trimmed.toLowerCase() === 'cost') {
          const report = costTracker.getReport();
          console.log(chalk.cyan(`\n💰 Total cost: $${report.totalCost.toFixed(6)}`));
          console.log(chalk.gray(`   Input tokens: ${report.totalTokens.input}`));
          console.log(chalk.gray(`   Output tokens: ${report.totalTokens.output}\n`));
          askQuestion();
          return;
        }

        if (!trimmed) {
          askQuestion();
          return;
        }

        try {
          process.stdout.write(chalk.cyan('Assistant: '));
          for await (const chunk of streamChat(trimmed, {
            model: options.model,
            systemPrompt: options.system,
          })) {
            process.stdout.write(chunk);
          }
          console.log('\n');
        } catch (error) {
          console.error(chalk.red('\nError:'), error instanceof Error ? error.message : error);
        }

        askQuestion();
      });
    };

    askQuestion();
  });

// Embed command
program
  .command('embed')
  .description('Generate embeddings for text')
  .argument('<text>', 'Text to embed')
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .option('-o, --output <file>', 'Output file (JSON)')
  .action(async (text, options) => {
    try {
      const embedding = await embed(text, options.model);

      if (options.output) {
        fs.writeFileSync(options.output, JSON.stringify(embedding, null, 2));
        console.log(chalk.green(`Embedding saved to ${options.output}`));
      } else {
        console.log(chalk.cyan(`Embedding (${embedding.length} dimensions):`));
        console.log(JSON.stringify(embedding.slice(0, 5)) + '...');
      }

      const report = costTracker.getReport();
      console.log(chalk.gray(`\n💰 Cost: $${report.totalCost.toFixed(6)}`));
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Vision command
program
  .command('vision')
  .description('Analyze an image')
  .argument('<image>', 'Image URL or file path')
  .argument('<prompt>', 'Prompt for analysis')
  .option('-m, --model <model>', 'Model to use', 'gpt-4-vision-preview')
  .option('-d, --detail <level>', 'Detail level (low|high|auto)', 'auto')
  .action(async (image, prompt, options) => {
    try {
      let imageUrl = image;

      // If it's a file, convert to base64
      if (fs.existsSync(image)) {
        const buffer = fs.readFileSync(image);
        const base64 = buffer.toString('base64');
        const ext = image.split('.').pop()?.toLowerCase();
        const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
        imageUrl = `data:${mimeType};base64,${base64}`;
      }

      const response = await analyzeImage(imageUrl, prompt, {
        model: options.model,
        detail: options.detail,
      });

      console.log(chalk.cyan('Analysis:'), response);

      const report = costTracker.getReport();
      console.log(chalk.gray(`\n💰 Cost: $${report.totalCost.toFixed(6)}`));
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Models command
program
  .command('models')
  .description('List available models and pricing')
  .action(() => {
    console.log(chalk.cyan('\n📋 Available Models\n'));

    console.log(chalk.bold('Chat Models:'));
    for (const [key, model] of Object.entries(MODELS.chat)) {
      const pricing = PRICING[model];
      if (pricing) {
        console.log(`  ${key.padEnd(10)} ${model.padEnd(25)} $${pricing.input}/1K in, $${pricing.output}/1K out`);
      }
    }

    console.log(chalk.bold('\nEmbedding Models:'));
    for (const [key, model] of Object.entries(MODELS.embedding)) {
      const pricing = PRICING[model];
      if (pricing) {
        console.log(`  ${key.padEnd(10)} ${model.padEnd(25)} $${pricing.input}/1K tokens`);
      }
    }
    console.log();
  });

// Init command - generate integration files
program
  .command('init')
  .description('Generate OpenAI integration files for your project')
  .option('-d, --dir <path>', 'Output directory', './lib/openai')
  .option('--js', 'Generate JavaScript instead of TypeScript')
  .action((options) => {
    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Generate client file
    const clientCode = `// OpenAI Client Configuration
// Generated by ai-openai

import OpenAI from 'openai';

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Model constants
export const MODELS = {
  chat: {
    default: 'gpt-4-turbo',
    fast: 'gpt-3.5-turbo',
    vision: 'gpt-4-vision-preview',
  },
  embedding: {
    default: 'text-embedding-3-small',
    large: 'text-embedding-3-large',
  },
};
`;

    fs.writeFileSync(`${dir}/client.${ext}`, clientCode);
    console.log(chalk.green(`✓ Created ${dir}/client.${ext}`));

    // Generate chat helper
    const chatCode = `// Chat Helpers
// Generated by ai-openai

import { openai, MODELS } from './client';
${options.js ? '' : "import OpenAI from 'openai';"}

export async function chat(prompt${options.js ? '' : ': string'}, options${options.js ? ' = {}' : '?: { model?: string; temperature?: number; systemPrompt?: string }'}) {
  const { model = MODELS.chat.default, temperature = 0.7, systemPrompt } = options || {};

  const messages${options.js ? '' : ': OpenAI.ChatCompletionMessageParam[]'} = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: prompt });

  const response = await openai.chat.completions.create({
    model,
    messages,
    temperature,
  });

  return response.choices[0].message.content || '';
}

export async function* streamChat(prompt${options.js ? '' : ': string'}, options${options.js ? ' = {}' : '?: { model?: string; systemPrompt?: string }'}) {
  const { model = MODELS.chat.default, systemPrompt } = options || {};

  const messages${options.js ? '' : ': OpenAI.ChatCompletionMessageParam[]'} = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: prompt });

  const stream = await openai.chat.completions.create({
    model,
    messages,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) yield content;
  }
}
`;

    fs.writeFileSync(`${dir}/chat.${ext}`, chatCode);
    console.log(chalk.green(`✓ Created ${dir}/chat.${ext}`));

    // Generate index file
    const indexCode = `// OpenAI Integration
// Generated by ai-openai

export * from './client';
export * from './chat';
`;

    fs.writeFileSync(`${dir}/index.${ext}`, indexCode);
    console.log(chalk.green(`✓ Created ${dir}/index.${ext}`));

    console.log(chalk.cyan('\n✅ OpenAI integration generated!'));
    console.log(chalk.gray('\nUsage:'));
    console.log(chalk.gray(`  import { chat, streamChat } from '${dir}';`));
    console.log(chalk.gray(`  const response = await chat("Hello!");`));
    console.log(chalk.gray('\nDon\'t forget to set OPENAI_API_KEY in your .env file'));
  });

program.parse();
