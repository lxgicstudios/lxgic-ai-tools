#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateChatComponent, generateAPIRoute } from './index';

const program = new Command();

program.name('ai-chatbot').description('Drop-in chat UI and backend for AI applications.').version('1.0.0');

program
  .command('init')
  .description('Generate chat components for your project')
  .option('-d, --dir <path>', 'Output directory', './components')
  .option('-f, --framework <fw>', 'Framework (nextjs|react)', 'nextjs')
  .action((options) => {
    const dir = options.dir;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    fs.writeFileSync(`${dir}/Chat.tsx`, generateChatComponent());
    console.log(chalk.green(`✓ Created ${dir}/Chat.tsx`));

    if (options.framework === 'nextjs') {
      const apiDir = './app/api/chat';
      if (!fs.existsSync(apiDir)) fs.mkdirSync(apiDir, { recursive: true });
      fs.writeFileSync(`${apiDir}/route.ts`, generateAPIRoute());
      console.log(chalk.green(`✓ Created ${apiDir}/route.ts`));
    }

    console.log(chalk.cyan('\\n✅ Chatbot generated!'));
  });

program.command('info').description('Show chatbot info').action(() => {
  console.log(chalk.cyan('\\n💬 AI Chatbot\\n'));
  console.log('Generates drop-in chat UI with streaming support.');
  console.log(chalk.gray('\\nnpx ai-chatbot init'));
});

program.parse();
