#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import {
  embed,
  embedBatch,
  textSimilarity,
  rankBySimilarity,
  cosineSimilarity,
  MODELS,
  MODEL_DIMENSIONS,
  PRICING,
  saveEmbeddings,
  loadEmbeddings,
  StoredEmbedding,
} from './index';

const program = new Command();

program
  .name('ai-embedding')
  .description('Generate and manage embeddings for AI applications. Similarity search, caching, batch processing.')
  .version('1.0.0');

// Embed command
program
  .command('embed')
  .description('Generate embedding for text')
  .argument('<text>', 'Text to embed')
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .option('-d, --dimensions <dim>', 'Output dimensions', parseInt)
  .option('-o, --output <file>', 'Save to JSON file')
  .option('--json', 'Output as JSON')
  .action(async (text, options) => {
    try {
      const embedding = await embed(text, {
        model: options.model,
        dimensions: options.dimensions,
      });

      if (options.output) {
        const stored: StoredEmbedding = {
          text,
          embedding,
          model: options.model,
          createdAt: new Date().toISOString(),
        };
        
        if (fs.existsSync(options.output)) {
          const existing = loadEmbeddings(options.output);
          existing.push(stored);
          saveEmbeddings(existing, options.output);
        } else {
          saveEmbeddings([stored], options.output);
        }
        console.log(chalk.green(`✓ Saved to ${options.output}`));
      } else if (options.json) {
        console.log(JSON.stringify({ text, embedding, dimensions: embedding.length }));
      } else {
        console.log(chalk.cyan(`\n📊 Embedding (${embedding.length} dimensions)\n`));
        console.log(chalk.gray(`Model: ${options.model}`));
        console.log(chalk.gray(`First 5 values: [${embedding.slice(0, 5).map(v => v.toFixed(6)).join(', ')}...]`));
        console.log(chalk.gray(`Last 5 values: [...${embedding.slice(-5).map(v => v.toFixed(6)).join(', ')}]`));
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Batch embed command
program
  .command('batch')
  .description('Generate embeddings for multiple texts')
  .option('-f, --file <path>', 'Input file (one text per line or JSON array)')
  .option('-t, --texts <texts...>', 'Texts to embed')
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .option('-o, --output <file>', 'Output file')
  .action(async (options) => {
    try {
      let texts: string[] = [];

      if (options.file) {
        const content = fs.readFileSync(options.file, 'utf-8');
        try {
          texts = JSON.parse(content);
        } catch {
          texts = content.split('\n').filter(line => line.trim());
        }
      } else if (options.texts) {
        texts = options.texts;
      } else {
        console.error(chalk.red('Provide texts via --file or --texts'));
        process.exit(1);
      }

      console.log(chalk.cyan(`Embedding ${texts.length} texts...`));

      const embeddings = await embedBatch(texts, { model: options.model });

      const stored: StoredEmbedding[] = texts.map((text, i) => ({
        text,
        embedding: embeddings[i],
        model: options.model,
        createdAt: new Date().toISOString(),
      }));

      if (options.output) {
        saveEmbeddings(stored, options.output);
        console.log(chalk.green(`✓ Saved ${texts.length} embeddings to ${options.output}`));
      } else {
        console.log(chalk.green(`✓ Generated ${texts.length} embeddings`));
        console.log(chalk.gray(`Dimensions: ${embeddings[0].length}`));
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Similarity command
program
  .command('similarity')
  .description('Calculate similarity between two texts')
  .argument('<text1>', 'First text')
  .argument('<text2>', 'Second text')
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .action(async (text1, text2, options) => {
    try {
      const score = await textSimilarity(text1, text2, { model: options.model });

      console.log(chalk.cyan('\n📊 Similarity Analysis\n'));
      console.log(`Text 1: "${text1.slice(0, 50)}${text1.length > 50 ? '...' : ''}"`);
      console.log(`Text 2: "${text2.slice(0, 50)}${text2.length > 50 ? '...' : ''}"`);
      console.log();
      console.log(chalk.bold(`Cosine Similarity: ${(score * 100).toFixed(2)}%`));
      console.log();

      if (score > 0.9) {
        console.log(chalk.green('Very similar - nearly identical meaning'));
      } else if (score > 0.7) {
        console.log(chalk.green('Similar - related concepts'));
      } else if (score > 0.5) {
        console.log(chalk.yellow('Somewhat similar - some overlap'));
      } else {
        console.log(chalk.red('Not similar - different topics'));
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Search command
program
  .command('search')
  .description('Find most similar texts to a query')
  .argument('<query>', 'Search query')
  .requiredOption('-f, --file <path>', 'Embeddings file to search')
  .option('-k, --top-k <number>', 'Number of results', parseInt, 5)
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .action(async (query, options) => {
    try {
      if (!fs.existsSync(options.file)) {
        console.error(chalk.red(`File not found: ${options.file}`));
        process.exit(1);
      }

      const stored = loadEmbeddings(options.file);
      if (stored.length === 0) {
        console.error(chalk.red('No embeddings in file'));
        process.exit(1);
      }

      console.log(chalk.cyan(`Searching ${stored.length} embeddings...\n`));

      const queryEmbedding = await embed(query, { model: options.model });

      const results = stored
        .map((item, index) => ({
          index,
          text: item.text,
          score: cosineSimilarity(queryEmbedding, item.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, options.topK);

      console.log(chalk.bold(`Top ${options.topK} results for: "${query}"\n`));

      results.forEach((result, i) => {
        const scoreColor = result.score > 0.7 ? chalk.green : result.score > 0.5 ? chalk.yellow : chalk.gray;
        console.log(`${i + 1}. ${scoreColor(`${(result.score * 100).toFixed(1)}%`)} - ${result.text.slice(0, 80)}${result.text.length > 80 ? '...' : ''}`);
      });
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Rank command
program
  .command('rank')
  .description('Rank texts by similarity to a query')
  .argument('<query>', 'Query text')
  .argument('<texts...>', 'Texts to rank')
  .option('-m, --model <model>', 'Embedding model', 'text-embedding-3-small')
  .action(async (query, texts, options) => {
    try {
      const results = await rankBySimilarity(query, texts, { model: options.model });

      console.log(chalk.cyan(`\n📊 Ranking for: "${query}"\n`));

      results.forEach((result, i) => {
        const scoreColor = result.score > 0.7 ? chalk.green : result.score > 0.5 ? chalk.yellow : chalk.gray;
        console.log(`${i + 1}. ${scoreColor(`${(result.score * 100).toFixed(1)}%`)} - ${result.text}`);
      });
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Models command
program
  .command('models')
  .description('List available embedding models')
  .action(() => {
    console.log(chalk.cyan('\n📋 Available Embedding Models\n'));

    for (const [key, model] of Object.entries(MODELS)) {
      if (key === 'default') continue;
      const dim = MODEL_DIMENSIONS[model as keyof typeof MODEL_DIMENSIONS];
      const price = PRICING[model as keyof typeof PRICING];
      console.log(`  ${key.padEnd(8)} ${model.padEnd(30)} ${dim} dims, $${price}/1K tokens`);
    }
    console.log();
  });

// Init command
program
  .command('init')
  .description('Generate embedding utilities for your project')
  .option('-d, --dir <path>', 'Output directory', './lib/embeddings')
  .option('--js', 'Generate JavaScript')
  .action((options) => {
    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const code = `// Embedding Utilities
// Generated by ai-embedding

import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function embed(text${options.js ? '' : ': string'})${options.js ? '' : ': Promise<number[]>'} {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  return response.data[0].embedding;
}

export async function embedBatch(texts${options.js ? '' : ': string[]'})${options.js ? '' : ': Promise<number[][]>'} {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
  });
  return response.data.map(d => d.embedding);
}

export function cosineSimilarity(a${options.js ? '' : ': number[]'}, b${options.js ? '' : ': number[]'})${options.js ? '' : ': number'} {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dot / (magA * magB);
}
`;

    fs.writeFileSync(`${dir}/index.${ext}`, code);
    console.log(chalk.green(`✓ Created ${dir}/index.${ext}`));

    console.log(chalk.cyan('\n✅ Embedding utilities generated!'));
    console.log(chalk.gray(`\nUsage:`));
    console.log(chalk.gray(`  import { embed, cosineSimilarity } from '${dir}';`));
    console.log(chalk.gray(`  const vec = await embed("Hello world");`));
  });

program.parse();
