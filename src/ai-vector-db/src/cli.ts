#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { VectorDBProvider, PROVIDERS, generateClient } from './index';

const program = new Command();

program
  .name('ai-vector-db')
  .description('Vector database setup for AI applications. Pinecone, Weaviate, Qdrant, pgvector.')
  .version('1.0.0');

// Init command
program
  .command('init')
  .description('Generate vector database client for your project')
  .argument('<provider>', 'Database provider (pinecone|weaviate|qdrant|pgvector|chroma)')
  .option('-d, --dir <path>', 'Output directory', './lib/vectordb')
  .option('-n, --name <name>', 'Index/collection name', 'documents')
  .option('--dimension <dim>', 'Vector dimension', parseInt, 1536)
  .option('--js', 'Generate JavaScript')
  .action((provider: VectorDBProvider, options) => {
    if (!PROVIDERS[provider]) {
      console.error(chalk.red(`Unknown provider: ${provider}`));
      console.log(chalk.gray(`Available: ${Object.keys(PROVIDERS).join(', ')}`));
      process.exit(1);
    }

    const ext = options.js ? 'js' : 'ts';
    const dir = options.dir;

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const code = generateClient(provider, {
      indexName: options.name,
      collectionName: options.name,
      tableName: options.name,
      dimension: options.dimension,
    });

    fs.writeFileSync(`${dir}/client.${ext}`, code);
    console.log(chalk.green(`✓ Created ${dir}/client.${ext}`));

    const providerInfo = PROVIDERS[provider];
    console.log(chalk.cyan(`\n✅ ${providerInfo.name} client generated!\n`));
    console.log(chalk.bold('Required environment variable:'));
    console.log(chalk.gray(`  ${providerInfo.envVar}=your-api-key\n`));
    console.log(chalk.bold('Documentation:'));
    console.log(chalk.gray(`  ${providerInfo.docs}\n`));
    console.log(chalk.bold('Usage:'));
    console.log(chalk.gray(`  import { upsert, query } from '${dir}/client';`));
  });

// Providers command
program
  .command('providers')
  .description('List supported vector databases')
  .action(() => {
    console.log(chalk.cyan('\n📦 Supported Vector Databases\n'));

    for (const [key, provider] of Object.entries(PROVIDERS)) {
      console.log(chalk.bold(`  ${key}`));
      console.log(chalk.gray(`    ${provider.name}`));
      console.log(chalk.gray(`    Env: ${provider.envVar}`));
      console.log(chalk.gray(`    Docs: ${provider.docs}`));
      console.log();
    }
  });

// Compare command
program
  .command('compare')
  .description('Compare vector database options')
  .action(() => {
    console.log(chalk.cyan('\n📊 Vector Database Comparison\n'));

    console.log(chalk.bold('Managed (Cloud):'));
    console.log('  • Pinecone - Fully managed, easy setup, pay-per-use');
    console.log('  • Weaviate Cloud - GraphQL API, hybrid search');
    console.log('  • Qdrant Cloud - High performance, filtering\n');

    console.log(chalk.bold('Self-Hosted:'));
    console.log('  • Qdrant - Docker, high performance');
    console.log('  • Chroma - Python-first, simple API');
    console.log('  • Milvus - Kubernetes, enterprise scale');
    console.log('  • pgvector - PostgreSQL extension, SQL familiar\n');

    console.log(chalk.bold('Recommendations:'));
    console.log('  • Quick start: Pinecone or Chroma');
    console.log('  • Existing Postgres: pgvector');
    console.log('  • Self-hosted: Qdrant');
    console.log('  • Enterprise: Milvus\n');
  });

// Info command
program
  .command('info')
  .description('Show vector database info')
  .action(() => {
    console.log(chalk.cyan('\n🗃️ Vector Databases for AI\n'));

    console.log(chalk.bold('What are vector databases?'));
    console.log('  Store and search high-dimensional vectors (embeddings)');
    console.log('  Used for semantic search, RAG, recommendations\n');

    console.log(chalk.bold('Quick Start:'));
    console.log(chalk.gray('  npx ai-vector-db init pinecone'));
    console.log(chalk.gray('  npx ai-vector-db init pgvector'));
    console.log(chalk.gray('  npx ai-vector-db providers\n'));
  });

program.parse();
