#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import {
  calculateCost,
  compareCosts,
  listModels,
  formatCost,
  projectMonthlyCost,
  findCheapestModel,
  PRICING,
} from './index';

const program = new Command();

program
  .name('ai-cost-calc')
  .description('LLM cost calculator and usage tracking. OpenAI, Anthropic pricing.')
  .version('1.0.0');

// Calculate command
program
  .command('calc')
  .description('Calculate cost for token usage')
  .argument('<model>', 'Model name (e.g., gpt-4-turbo, claude-3-sonnet)')
  .argument('<input>', 'Input tokens')
  .argument('<output>', 'Output tokens')
  .action((model, input, output) => {
    try {
      const result = calculateCost(model, parseInt(input), parseInt(output));

      console.log(chalk.cyan('\n💰 Cost Calculation\n'));
      console.log(`Model:         ${model}`);
      console.log(`Input tokens:  ${result.inputTokens.toLocaleString()}`);
      console.log(`Output tokens: ${result.outputTokens.toLocaleString()}`);
      console.log();
      console.log(`Input cost:    ${formatCost(result.inputCost)}`);
      console.log(`Output cost:   ${formatCost(result.outputCost)}`);
      console.log(chalk.bold(`Total cost:    ${formatCost(result.totalCost)}`));
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Compare command
program
  .command('compare')
  .description('Compare costs across models')
  .argument('<input>', 'Input tokens')
  .argument('<output>', 'Output tokens')
  .option('-p, --provider <provider>', 'Filter by provider (openai|anthropic)')
  .action((input, output, options) => {
    const inputTokens = parseInt(input);
    const outputTokens = parseInt(output);

    let models = Object.keys(PRICING).filter(m => !m.includes('embedding'));
    if (options.provider) {
      models = models.filter(m => PRICING[m].provider === options.provider);
    }

    const results = compareCosts(inputTokens, outputTokens, models);

    console.log(chalk.cyan(`\n📊 Cost Comparison (${inputTokens.toLocaleString()} in / ${outputTokens.toLocaleString()} out)\n`));

    for (const result of results) {
      const pricing = PRICING[result.model];
      console.log(`  ${result.model.padEnd(20)} ${formatCost(result.totalCost).padStart(12)}  (${pricing.provider})`);
    }
    console.log();

    if (results.length > 1) {
      const cheapest = results[0];
      const expensive = results[results.length - 1];
      const savings = expensive.totalCost - cheapest.totalCost;
      console.log(chalk.green(`💡 Cheapest: ${cheapest.model} saves ${formatCost(savings)} vs ${expensive.model}`));
      console.log();
    }
  });

// Project command
program
  .command('project')
  .description('Project monthly costs')
  .argument('<model>', 'Model name')
  .argument('<daily-requests>', 'Requests per day')
  .argument('<avg-input>', 'Average input tokens')
  .argument('<avg-output>', 'Average output tokens')
  .action((model, dailyRequests, avgInput, avgOutput) => {
    try {
      const monthly = projectMonthlyCost(
        parseInt(dailyRequests),
        parseInt(avgInput),
        parseInt(avgOutput),
        model
      );

      console.log(chalk.cyan('\n📅 Monthly Projection\n'));
      console.log(`Model:            ${model}`);
      console.log(`Daily requests:   ${parseInt(dailyRequests).toLocaleString()}`);
      console.log(`Avg input:        ${parseInt(avgInput).toLocaleString()} tokens`);
      console.log(`Avg output:       ${parseInt(avgOutput).toLocaleString()} tokens`);
      console.log();
      console.log(chalk.bold(`Monthly cost:     ${formatCost(monthly)}`));
      console.log(chalk.gray(`Yearly estimate:  ${formatCost(monthly * 12)}`));
      console.log();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Models command
program
  .command('models')
  .description('List all models with pricing')
  .option('-p, --provider <provider>', 'Filter by provider')
  .action((options) => {
    let models = listModels();
    if (options.provider) {
      models = models.filter(m => m.provider === options.provider);
    }

    console.log(chalk.cyan('\n📋 Available Models\n'));

    const byProvider: Record<string, typeof models> = {};
    for (const model of models) {
      if (!byProvider[model.provider]) byProvider[model.provider] = [];
      byProvider[model.provider].push(model);
    }

    for (const [provider, providerModels] of Object.entries(byProvider)) {
      console.log(chalk.bold(`${provider.toUpperCase()}`));
      for (const model of providerModels) {
        const key = Object.keys(PRICING).find(k => PRICING[k] === model) || '';
        console.log(`  ${key.padEnd(25)} $${model.inputPer1K}/1K in, $${model.outputPer1K}/1K out, ${(model.contextWindow / 1000).toFixed(0)}K ctx`);
      }
      console.log();
    }
  });

// Cheapest command
program
  .command('cheapest')
  .description('Find cheapest model')
  .option('-c, --context <size>', 'Minimum context window', parseInt)
  .option('-p, --provider <provider>', 'Filter by provider')
  .action((options) => {
    const result = findCheapestModel(options.context, options.provider);

    if (!result) {
      console.log(chalk.yellow('No matching model found.'));
      return;
    }

    console.log(chalk.cyan('\n🏆 Cheapest Model\n'));
    console.log(`Model:    ${result.name}`);
    console.log(`Provider: ${result.provider}`);
    console.log(`Input:    $${result.inputPer1K}/1K tokens`);
    console.log(`Output:   $${result.outputPer1K}/1K tokens`);
    console.log(`Context:  ${result.contextWindow.toLocaleString()} tokens`);
    console.log();
  });

program.parse();
