#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateOllamaClient } from './index';

const program = new Command();
program.name('ai-ollama').description('Local LLM setup with Ollama.').version('1.0.0');

program.command('init').description('Generate Ollama client').option('-d, --dir <path>', 'Output directory', './lib/ollama').action((options) => {
  const dir = options.dir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/client.ts`, generateOllamaClient());
  console.log(chalk.green(`✓ Created ${dir}/client.ts`));
  console.log(chalk.cyan('\\n✅ Ollama client generated!'));
  console.log(chalk.gray('\\nInstall Ollama: https://ollama.ai'));
  console.log(chalk.gray('Pull a model: ollama pull llama2'));
});

program.command('info').description('Show Ollama info').action(() => {
  console.log(chalk.cyan('\\n🦙 Ollama - Local LLMs\\n'));
  console.log('Popular models: llama2, mistral, codellama');
  console.log(chalk.gray('\\nInstall: https://ollama.ai'));
});

program.parse();
