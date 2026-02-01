#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateChainExample, generateRAGExample } from './index';

const program = new Command();
program.name('ai-langchain').description('LangChain scaffolding.').version('1.0.0');

program.command('init').description('Generate LangChain examples').option('-d, --dir <path>', 'Output directory', './lib/langchain').option('-t, --type <type>', 'Type (chain|rag|all)', 'all').action((options) => {
  const dir = options.dir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  if (options.type === 'chain' || options.type === 'all') { fs.writeFileSync(`${dir}/chain.ts`, generateChainExample()); console.log(chalk.green(`✓ Created chain.ts`)); }
  if (options.type === 'rag' || options.type === 'all') { fs.writeFileSync(`${dir}/rag.ts`, generateRAGExample()); console.log(chalk.green(`✓ Created rag.ts`)); }
  
  console.log(chalk.cyan('\\n✅ LangChain scaffolding generated!'));
});

program.parse();
