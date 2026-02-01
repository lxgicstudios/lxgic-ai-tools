#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateAPIRoute, generateUseChat } from './index';

const program = new Command();
program.name('ai-vercel-ai').description('Vercel AI SDK scaffolding.').version('1.0.0');

program.command('init').description('Generate Vercel AI SDK setup').action(() => {
  const apiDir = './app/api/chat';
  if (!fs.existsSync(apiDir)) fs.mkdirSync(apiDir, { recursive: true });
  fs.writeFileSync(`${apiDir}/route.ts`, generateAPIRoute());
  console.log(chalk.green(`✓ Created ${apiDir}/route.ts`));

  const compDir = './components';
  if (!fs.existsSync(compDir)) fs.mkdirSync(compDir, { recursive: true });
  fs.writeFileSync(`${compDir}/Chat.tsx`, generateUseChat());
  console.log(chalk.green(`✓ Created ${compDir}/Chat.tsx`));

  console.log(chalk.cyan('\\n✅ Vercel AI SDK setup complete!'));
  console.log(chalk.gray('\\nnpm install ai @ai-sdk/openai'));
});

program.parse();
