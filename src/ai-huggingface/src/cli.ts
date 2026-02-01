#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateHFClient } from './index';

const program = new Command();
program.name('ai-huggingface').description('HuggingFace integration.').version('1.0.0');

program.command('init').description('Generate HuggingFace client').option('-d, --dir <path>', 'Output directory', './lib/huggingface').action((options) => {
  const dir = options.dir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/client.ts`, generateHFClient());
  console.log(chalk.green(`✓ Created ${dir}/client.ts`));
  console.log(chalk.cyan('\\n✅ HuggingFace client generated!'));
  console.log(chalk.gray('\\nnpm install @huggingface/inference'));
});

program.parse();
