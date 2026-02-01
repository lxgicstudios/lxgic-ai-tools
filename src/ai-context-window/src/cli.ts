#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import {
  estimateTokens,
  chunkText,
  getContextWindow,
  fitsInContext,
  truncateToFit,
  CONTEXT_WINDOWS,
} from './index';

const program = new Command();

program
  .name('ai-context-window')
  .description('Context window management for LLMs. Chunking, optimization, token estimation.')
  .version('1.0.0');

// Estimate command
program
  .command('estimate')
  .description('Estimate tokens in text')
  .argument('<text>', 'Text or file path')
  .option('-f, --file', 'Treat argument as file path')
  .action((text, options) => {
    let content = text;
    if (options.file) {
      if (!fs.existsSync(text)) {
        console.error(chalk.red(`File not found: ${text}`));
        process.exit(1);
      }
      content = fs.readFileSync(text, 'utf-8');
    }

    const tokens = estimateTokens(content);
    const chars = content.length;
    const words = content.split(/\s+/).length;

    console.log(chalk.cyan('\n📊 Token Estimation\n'));
    console.log(`Characters: ${chars.toLocaleString()}`);
    console.log(`Words:      ${words.toLocaleString()}`);
    console.log(chalk.bold(`Tokens:     ~${tokens.toLocaleString()}`));
    console.log();

    // Show fit for popular models
    console.log(chalk.bold('Fits in:'));
    const models = ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo', 'claude-3-sonnet'];
    for (const model of models) {
      const fits = fitsInContext(content, model);
      const icon = fits ? chalk.green('✓') : chalk.red('✗');
      const ctx = getContextWindow(model);
      console.log(`  ${icon} ${model} (${(ctx / 1000).toFixed(0)}K context)`);
    }
    console.log();
  });

// Chunk command
program
  .command('chunk')
  .description('Split text into chunks')
  .argument('<file>', 'File to chunk')
  .option('-t, --tokens <number>', 'Max tokens per chunk', parseInt, 1000)
  .option('-o, --overlap <number>', 'Overlap tokens', parseInt, 100)
  .option('--output <dir>', 'Output directory for chunks')
  .action((file, options) => {
    if (!fs.existsSync(file)) {
      console.error(chalk.red(`File not found: ${file}`));
      process.exit(1);
    }

    const content = fs.readFileSync(file, 'utf-8');
    const chunks = chunkText(content, {
      maxTokens: options.tokens,
      overlap: options.overlap,
    });

    console.log(chalk.cyan(`\n📦 Chunked into ${chunks.length} pieces\n`));

    if (options.output) {
      if (!fs.existsSync(options.output)) {
        fs.mkdirSync(options.output, { recursive: true });
      }

      for (let i = 0; i < chunks.length; i++) {
        const outPath = `${options.output}/chunk-${i + 1}.txt`;
        fs.writeFileSync(outPath, chunks[i]);
        console.log(`  ${chalk.green('✓')} ${outPath} (${estimateTokens(chunks[i])} tokens)`);
      }
    } else {
      for (let i = 0; i < chunks.length; i++) {
        const tokens = estimateTokens(chunks[i]);
        const preview = chunks[i].slice(0, 50).replace(/\n/g, ' ');
        console.log(`  ${i + 1}. ${tokens} tokens - "${preview}..."`);
      }
    }
    console.log();
  });

// Fit command
program
  .command('fit')
  .description('Check if text fits in model context')
  .argument('<file>', 'File to check')
  .argument('<model>', 'Model name')
  .option('-r, --reserve <tokens>', 'Reserve tokens for response', parseInt, 2000)
  .action((file, model, options) => {
    if (!fs.existsSync(file)) {
      console.error(chalk.red(`File not found: ${file}`));
      process.exit(1);
    }

    const content = fs.readFileSync(file, 'utf-8');
    const tokens = estimateTokens(content);
    const contextWindow = getContextWindow(model);
    const available = contextWindow - options.reserve;
    const fits = tokens <= available;

    console.log(chalk.cyan('\n📐 Context Fit Check\n'));
    console.log(`Model:        ${model}`);
    console.log(`Context:      ${contextWindow.toLocaleString()} tokens`);
    console.log(`Reserved:     ${options.reserve.toLocaleString()} tokens`);
    console.log(`Available:    ${available.toLocaleString()} tokens`);
    console.log(`Content:      ${tokens.toLocaleString()} tokens`);
    console.log();

    if (fits) {
      const remaining = available - tokens;
      console.log(chalk.green(`✓ Fits! ${remaining.toLocaleString()} tokens remaining`));
    } else {
      const excess = tokens - available;
      console.log(chalk.red(`✗ Does not fit. ${excess.toLocaleString()} tokens over limit`));
      console.log(chalk.gray(`  Suggestion: Chunk the content or use a larger model`));
    }
    console.log();
  });

// Truncate command
program
  .command('truncate')
  .description('Truncate text to fit model context')
  .argument('<file>', 'File to truncate')
  .argument('<model>', 'Model name')
  .option('-r, --reserve <tokens>', 'Reserve tokens', parseInt, 2000)
  .option('-o, --output <file>', 'Output file')
  .action((file, model, options) => {
    if (!fs.existsSync(file)) {
      console.error(chalk.red(`File not found: ${file}`));
      process.exit(1);
    }

    const content = fs.readFileSync(file, 'utf-8');
    const truncated = truncateToFit(content, model, options.reserve);

    const originalTokens = estimateTokens(content);
    const truncatedTokens = estimateTokens(truncated);

    console.log(chalk.cyan('\n✂️ Truncation\n'));
    console.log(`Original:  ${originalTokens.toLocaleString()} tokens`);
    console.log(`Truncated: ${truncatedTokens.toLocaleString()} tokens`);

    if (options.output) {
      fs.writeFileSync(options.output, truncated);
      console.log(chalk.green(`\n✓ Saved to ${options.output}`));
    } else {
      console.log(chalk.gray('\nUse --output to save the truncated content'));
    }
    console.log();
  });

// Models command
program
  .command('models')
  .description('List models and context windows')
  .action(() => {
    console.log(chalk.cyan('\n📋 Context Windows by Model\n'));

    const sorted = Object.entries(CONTEXT_WINDOWS)
      .filter(([name]) => !name.includes('embedding'))
      .sort((a, b) => b[1] - a[1]);

    for (const [model, tokens] of sorted) {
      console.log(`  ${model.padEnd(20)} ${(tokens / 1000).toFixed(0).padStart(4)}K tokens`);
    }
    console.log();
  });

program.parse();
