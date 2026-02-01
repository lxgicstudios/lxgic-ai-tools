#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateReplicateClient, generateHuggingFaceClient, generateModalConfig } from './index';

const program = new Command();
program.name('ai-model-deploy').description('Deploy ML models to cloud platforms.').version('1.0.0');

program.command('init').description('Generate deployment client').argument('<platform>', 'Platform (replicate|huggingface|modal)').option('-d, --dir <path>', 'Output directory', './lib/deploy').action((platform, options) => {
  const dir = options.dir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  if (platform === 'replicate') fs.writeFileSync(`${dir}/replicate.ts`, generateReplicateClient());
  else if (platform === 'huggingface') fs.writeFileSync(`${dir}/hf.ts`, generateHuggingFaceClient());
  else if (platform === 'modal') fs.writeFileSync(`${dir}/modal.py`, generateModalConfig());
  
  console.log(chalk.green(`✓ Created ${platform} client`));
});

program.parse();
