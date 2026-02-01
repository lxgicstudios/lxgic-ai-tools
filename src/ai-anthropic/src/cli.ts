#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as readline from 'readline';
import {
  chat,
  streamChat,
  analyzeImage,
  costTracker,
  MODELS,
  PRICING,
  CONTEXT_WINDOWS,
} from './index';

const program = new Command();

program
  .name('ai-anthropic')
  .description('Anthropic Claude integration with streaming, tool use, vision, and long context.')
  .version('1.0.0');

// Chat command
program
  .command('chat')
  .description('Send a chat message')
  .argument('<prompt>', 'The prompt to send')
  .option('-m, --model <model>', 'Model to use', 'claude-3-5-sonnet-20241022')
  .option('-t, --temperature <temp>', 'Temperature (0-1)', parseFloat, 0.7)
  .option('--max-tokens <tokens>', 'Maximum tokens', parseInt, 4096)
  .option('-s, --system <prompt>', 'System prompt')
  .option('--stream', 'Stream the response')
  .action(async (prompt, options) => {
    try {
      if (options.stream) {
        process.stdout.write(chalk.cyan('Claude: '));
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
        });
        console.log(chalk.cyan('Claude:'), response);
      }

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
  .option('-m, --model <model>', 'Model to use', 'claude-3-5-sonnet-20241022')
  .option('-s, --system <prompt>', 'System prompt')
  .action(async (options) => {
    console.log(chalk.cyan(`\n🤖 Claude Chat (${options.model})`));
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
          process.stdout.write(chalk.cyan('Claude: '));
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

// Vision command
program
  .command('vision')
  .description('Analyze an image')
  .argument('<image>', 'Image URL or file path')
  .argument('<prompt>', 'Prompt for analysis')
  .option('-m, --model <model>', 'Model to use', 'claude-3-5-sonnet-20241022')
  .action(async (image, prompt, options) => {
    try {
      let imageSource: { url: string } | { base64: string; mediaType: string };

      if (fs.existsSync(image)) {
        const buffer = fs.readFileSync(image);
        const base64 = buffer.toString('base64');
        const ext = image.split('.').pop()?.toLowerCase();
        const mediaType = ext === 'png' ? 'image/png' : 'image/jpeg';
        imageSource = { base64, mediaType };
      } else {
        imageSource = { url: image };
      }

      const response = await analyzeImage(imageSource, prompt, {
        model: options.model,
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
    console.log(chalk.cyan('\n📋 Available Claude Models\n'));

    for (const [key, model] of Object.entries(MODELS)) {
      if (key === 'default') continue;
      const pricing = PRICING[model];
      const context = CONTEXT_WINDOWS[model as keyof typeof CONTEXT_WINDOWS];
      if (pricing) {
        console.log(`  ${key.padEnd(10)} ${model}`);
        console.log(chalk.gray(`           $${pricing.input}/1K in, $${pricing.output}/1K out, ${(context / 1000).toFixed(0)}K context`));
      }
    }
    console.log();
  });

// Init command
program
  .command('init')
  .description('Generate Anthropic integration files for your project')
  .option('-d, --dir <path>', 'Output directory', './lib/anthropic')
  .option('--js', 'Generate JavaScript instead of TypeScript')
  .action((options) => {
    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const clientCode = `// Anthropic Client Configuration
// Generated by ai-anthropic

import Anthropic from '@anthropic-ai/sdk';

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const MODELS = {
  opus: 'claude-3-opus-20240229',
  sonnet: 'claude-3-5-sonnet-20241022',
  haiku: 'claude-3-5-haiku-20241022',
  default: 'claude-3-5-sonnet-20241022',
};
`;

    fs.writeFileSync(`${dir}/client.${ext}`, clientCode);
    console.log(chalk.green(`✓ Created ${dir}/client.${ext}`));

    const chatCode = `// Chat Helpers
// Generated by ai-anthropic

import { anthropic, MODELS } from './client';

export async function chat(prompt${options.js ? '' : ': string'}, options${options.js ? ' = {}' : '?: { model?: string; systemPrompt?: string }'}) {
  const { model = MODELS.default, systemPrompt } = options || {};

  const response = await anthropic.messages.create({
    model,
    max_tokens: 4096,
    ...(systemPrompt && { system: systemPrompt }),
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find(b => b.type === 'text');
  return textBlock?.text || '';
}

export async function* streamChat(prompt${options.js ? '' : ': string'}, options${options.js ? ' = {}' : '?: { model?: string; systemPrompt?: string }'}) {
  const { model = MODELS.default, systemPrompt } = options || {};

  const stream = anthropic.messages.stream({
    model,
    max_tokens: 4096,
    ...(systemPrompt && { system: systemPrompt }),
    messages: [{ role: 'user', content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text;
    }
  }
}
`;

    fs.writeFileSync(`${dir}/chat.${ext}`, chatCode);
    console.log(chalk.green(`✓ Created ${dir}/chat.${ext}`));

    const indexCode = `// Anthropic Integration
// Generated by ai-anthropic

export * from './client';
export * from './chat';
`;

    fs.writeFileSync(`${dir}/index.${ext}`, indexCode);
    console.log(chalk.green(`✓ Created ${dir}/index.${ext}`));

    console.log(chalk.cyan('\n✅ Anthropic integration generated!'));
    console.log(chalk.gray('\nUsage:'));
    console.log(chalk.gray(`  import { chat, streamChat } from '${dir}';`));
    console.log(chalk.gray(`  const response = await chat("Hello!");`));
    console.log(chalk.gray('\nDon\'t forget to set ANTHROPIC_API_KEY in your .env file'));
  });

program.parse();
