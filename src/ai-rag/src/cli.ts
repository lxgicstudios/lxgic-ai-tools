#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateRAGPipeline, generateIngestionScript, generateQueryScript } from './index';

const program = new Command();

program
  .name('ai-rag')
  .description('RAG pipeline scaffolding for AI applications. Document ingestion, retrieval, generation.')
  .version('1.0.0');

// Init command
program
  .command('init')
  .description('Generate RAG pipeline for your project')
  .option('-d, --dir <path>', 'Output directory', './lib/rag')
  .option('-v, --vectordb <db>', 'Vector database (pinecone|pgvector|chroma)', 'pinecone')
  .option('-l, --llm <provider>', 'LLM provider (openai|anthropic)', 'openai')
  .option('--js', 'Generate JavaScript')
  .action((options) => {
    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Generate main RAG pipeline
    const ragCode = generateRAGPipeline({
      vectorDB: options.vectordb,
      llmProvider: options.llm,
    });
    fs.writeFileSync(`${dir}/rag.${ext}`, ragCode);
    console.log(chalk.green(`✓ Created ${dir}/rag.${ext}`));

    // Generate ingestion script
    const ingestCode = generateIngestionScript();
    fs.writeFileSync(`${dir}/ingest.${ext}`, ingestCode);
    console.log(chalk.green(`✓ Created ${dir}/ingest.${ext}`));

    // Generate query script
    const queryCode = generateQueryScript();
    fs.writeFileSync(`${dir}/query.${ext}`, queryCode);
    console.log(chalk.green(`✓ Created ${dir}/query.${ext}`));

    console.log(chalk.cyan('\n✅ RAG pipeline generated!\n'));

    console.log(chalk.bold('Required environment variables:'));
    console.log(chalk.gray('  OPENAI_API_KEY=your-openai-key'));
    if (options.vectordb === 'pinecone') {
      console.log(chalk.gray('  PINECONE_API_KEY=your-pinecone-key'));
    }
    console.log();

    console.log(chalk.bold('Usage:'));
    console.log(chalk.gray('  # Ingest documents'));
    console.log(chalk.gray(`  npx ts-node ${dir}/ingest.ts ./documents`));
    console.log();
    console.log(chalk.gray('  # Query'));
    console.log(chalk.gray(`  npx ts-node ${dir}/query.ts`));
    console.log();
    console.log(chalk.gray('  # Programmatic'));
    console.log(chalk.gray(`  import { query, ingestDocument } from '${dir}/rag';`));
  });

// Info command
program
  .command('info')
  .description('Show RAG information')
  .action(() => {
    console.log(chalk.cyan('\n📚 Retrieval-Augmented Generation (RAG)\n'));

    console.log(chalk.bold('What is RAG?'));
    console.log('  RAG enhances LLM responses with relevant context');
    console.log('  retrieved from your own documents/knowledge base.\n');

    console.log(chalk.bold('Pipeline Steps:'));
    console.log('  1. Ingest - Load and chunk documents');
    console.log('  2. Embed - Convert chunks to vectors');
    console.log('  3. Index - Store in vector database');
    console.log('  4. Retrieve - Find relevant chunks for query');
    console.log('  5. Generate - Use LLM with context\n');

    console.log(chalk.bold('Quick Start:'));
    console.log(chalk.gray('  npx ai-rag init'));
    console.log(chalk.gray('  npx ai-rag init --vectordb pgvector'));
  });

// Chunking strategies info
program
  .command('strategies')
  .description('Show chunking strategies')
  .action(() => {
    console.log(chalk.cyan('\n✂️ Chunking Strategies\n'));

    console.log(chalk.bold('By Tokens (default):'));
    console.log('  Fixed-size chunks with overlap');
    console.log('  Best for: General use\n');

    console.log(chalk.bold('By Paragraphs:'));
    console.log('  Split on double newlines');
    console.log('  Best for: Articles, blog posts\n');

    console.log(chalk.bold('By Sentences:'));
    console.log('  Split on sentence boundaries');
    console.log('  Best for: Dense technical content\n');

    console.log(chalk.bold('By Semantic:'));
    console.log('  Use embeddings to find natural breaks');
    console.log('  Best for: Mixed content types\n');
  });

program.parse();
