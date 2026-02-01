#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { toJSONL, validateExample, TrainingExample } from './index';

const program = new Command();
program.name('ai-fine-tune').description('Fine-tuning dataset preparation.').version('1.0.0');

program.command('validate').description('Validate JSONL file').argument('<file>', 'JSONL file').action((file) => {
  const lines = fs.readFileSync(file, 'utf-8').split('\n').filter(l => l.trim());
  let valid = 0, invalid = 0;
  for (let i = 0; i < lines.length; i++) {
    const ex = JSON.parse(lines[i]) as TrainingExample;
    const result = validateExample(ex);
    if (result.valid) valid++; else { invalid++; console.log(chalk.red(`Line ${i + 1}: ${result.errors.join(', ')}`)); }
  }
  console.log(chalk.cyan(`\\n✓ ${valid} valid, ${invalid} invalid`));
});

program.command('convert').description('Convert JSON to JSONL').argument('<input>', 'Input JSON').argument('<output>', 'Output JSONL').action((input, output) => {
  const data = JSON.parse(fs.readFileSync(input, 'utf-8'));
  fs.writeFileSync(output, toJSONL(data));
  console.log(chalk.green(`✓ Created ${output}`));
});

program.parse();
