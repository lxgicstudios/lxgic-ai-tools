# ai-fine-tune

## Purpose
Prepare datasets for fine-tuning LLMs. Handles data formatting, validation, augmentation, and uploads to providers.

## Usage
```bash
npx ai-fine-tune
npx ai-fine-tune --provider openai --input data.csv
npx ai-fine-tune validate --file training.jsonl
npx ai-fine-tune upload --file training.jsonl
```

## Supported Providers
- **OpenAI** - GPT-3.5/GPT-4 fine-tuning
- **Anthropic** - Claude fine-tuning (when available)
- **Together AI** - Open source model fine-tuning
- **Replicate** - Custom model training

## What It Generates

### 1. Data Converter
```typescript
// lib/fine-tune/converter.ts
export interface ConversationTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TrainingExample {
  messages: ConversationTurn[];
}

// CSV to JSONL
export function csvToTrainingData(csvPath: string): TrainingExample[] {
  const records = parse(fs.readFileSync(csvPath, 'utf-8'), { columns: true });
  
  return records.map(record => ({
    messages: [
      { role: 'system', content: record.system || 'You are a helpful assistant.' },
      { role: 'user', content: record.input || record.prompt || record.question },
      { role: 'assistant', content: record.output || record.completion || record.answer },
    ],
  }));
}

// JSON array to JSONL
export function jsonToTrainingData(jsonPath: string): TrainingExample[] {
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
  return data.map(normalizeExample);
}

// Export to provider format
export function toOpenAIFormat(examples: TrainingExample[]): string {
  return examples.map(e => JSON.stringify(e)).join('\n');
}
```

### 2. Data Validator
```typescript
// lib/fine-tune/validator.ts
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: DatasetStats;
}

export interface DatasetStats {
  totalExamples: number;
  avgTokensPerExample: number;
  maxTokens: number;
  minTokens: number;
  estimatedCost: number;
}

export function validateDataset(examples: TrainingExample[]): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  
  examples.forEach((example, idx) => {
    // Check required fields
    if (!example.messages || !Array.isArray(example.messages)) {
      errors.push({ index: idx, message: 'Missing messages array' });
      return;
    }
    
    // Check message structure
    for (const msg of example.messages) {
      if (!['system', 'user', 'assistant'].includes(msg.role)) {
        errors.push({ index: idx, message: `Invalid role: ${msg.role}` });
      }
      if (typeof msg.content !== 'string' || !msg.content.trim()) {
        errors.push({ index: idx, message: 'Empty or invalid content' });
      }
    }
    
    // Check conversation flow
    const hasUser = example.messages.some(m => m.role === 'user');
    const hasAssistant = example.messages.some(m => m.role === 'assistant');
    if (!hasUser || !hasAssistant) {
      errors.push({ index: idx, message: 'Must have user and assistant messages' });
    }
    
    // Warnings
    const tokens = countTokens(example);
    if (tokens > 4096) {
      warnings.push({ index: idx, message: `Example has ${tokens} tokens (may be truncated)` });
    }
  });
  
  // Calculate stats
  const tokenCounts = examples.map(countTokens);
  const stats: DatasetStats = {
    totalExamples: examples.length,
    avgTokensPerExample: tokenCounts.reduce((a, b) => a + b, 0) / examples.length,
    maxTokens: Math.max(...tokenCounts),
    minTokens: Math.min(...tokenCounts),
    estimatedCost: calculateCost(tokenCounts),
  };
  
  // Provider-specific requirements
  if (examples.length < 10) {
    errors.push({ index: -1, message: 'OpenAI requires at least 10 examples' });
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats,
  };
}
```

### 3. Data Augmentation
```typescript
// lib/fine-tune/augment.ts
export async function augmentDataset(
  examples: TrainingExample[],
  options: AugmentOptions
): Promise<TrainingExample[]> {
  const augmented = [...examples];
  
  if (options.paraphrase) {
    // Use LLM to create paraphrased versions
    for (const example of examples) {
      const paraphrased = await paraphraseExample(example);
      augmented.push(paraphrased);
    }
  }
  
  if (options.diversify) {
    // Create variations with different tones/styles
    for (const example of examples) {
      const variations = await createVariations(example, options.styles);
      augmented.push(...variations);
    }
  }
  
  if (options.addNegatives) {
    // Create negative examples (what NOT to do)
    for (const example of examples) {
      const negative = await createNegativeExample(example);
      augmented.push(negative);
    }
  }
  
  return augmented;
}
```

### 4. Upload Manager
```typescript
// lib/fine-tune/upload.ts
import OpenAI from 'openai';

const openai = new OpenAI();

export async function uploadTrainingFile(filePath: string): Promise<string> {
  const file = await openai.files.create({
    file: fs.createReadStream(filePath),
    purpose: 'fine-tune',
  });
  
  return file.id;
}

export async function createFineTuneJob(
  fileId: string,
  options: FineTuneOptions
): Promise<string> {
  const job = await openai.fineTuning.jobs.create({
    training_file: fileId,
    model: options.baseModel || 'gpt-3.5-turbo',
    hyperparameters: {
      n_epochs: options.epochs || 3,
    },
    suffix: options.suffix,
  });
  
  return job.id;
}

export async function getJobStatus(jobId: string) {
  return await openai.fineTuning.jobs.retrieve(jobId);
}

export async function listJobs() {
  return await openai.fineTuning.jobs.list();
}
```

### 5. CLI Commands
```typescript
// bin/ai-fine-tune.ts
import { Command } from 'commander';

const program = new Command();

program
  .command('convert')
  .description('Convert data to training format')
  .option('-i, --input <file>', 'Input file (CSV, JSON)')
  .option('-o, --output <file>', 'Output JSONL file')
  .option('-p, --provider <provider>', 'Target provider', 'openai')
  .action(convertCommand);

program
  .command('validate')
  .description('Validate training data')
  .option('-f, --file <file>', 'JSONL file to validate')
  .action(validateCommand);

program
  .command('augment')
  .description('Augment dataset with AI')
  .option('-i, --input <file>', 'Input JSONL')
  .option('-o, --output <file>', 'Output JSONL')
  .option('--paraphrase', 'Add paraphrased examples')
  .action(augmentCommand);

program
  .command('upload')
  .description('Upload to provider')
  .option('-f, --file <file>', 'JSONL file')
  .option('-p, --provider <provider>', 'Provider', 'openai')
  .action(uploadCommand);

program
  .command('train')
  .description('Start fine-tuning job')
  .option('--file-id <id>', 'Uploaded file ID')
  .option('--model <model>', 'Base model', 'gpt-3.5-turbo')
  .option('--epochs <n>', 'Training epochs', '3')
  .action(trainCommand);

program
  .command('status')
  .description('Check job status')
  .option('--job-id <id>', 'Job ID')
  .action(statusCommand);
```

### 6. Sample Data Templates
```jsonl
// examples/customer-support.jsonl
{"messages":[{"role":"system","content":"You are a helpful customer support agent for Acme Inc."},{"role":"user","content":"How do I reset my password?"},{"role":"assistant","content":"To reset your password:\n1. Go to acme.com/login\n2. Click 'Forgot Password'\n3. Enter your email\n4. Check your inbox for reset link\n\nNeed more help?"}]}
```

## Interactive Prompts
1. What's your input format? (csv/json/jsonl)
2. Target provider? (openai/together/replicate)
3. Validate data? (y/n)
4. Augment dataset? (y/n)
5. Upload immediately? (y/n)

## Dependencies
- `openai` (or other provider SDK)
- `csv-parse`
- `tiktoken` (token counting)
- `commander` (CLI)

## Output Structure
```
lib/fine-tune/
  converter.ts   # Format conversion
  validator.ts   # Data validation
  augment.ts     # Data augmentation
  upload.ts      # Provider uploads
  types.ts       # Type definitions
bin/
  ai-fine-tune.ts
examples/
  customer-support.jsonl
  qa-pairs.jsonl
```

## Success Message
```
✅ Fine-tuning toolkit created!

Commands:
  npx ai-fine-tune convert -i data.csv -o training.jsonl
  npx ai-fine-tune validate -f training.jsonl
  npx ai-fine-tune augment -i training.jsonl -o augmented.jsonl
  npx ai-fine-tune upload -f training.jsonl
  npx ai-fine-tune train --file-id file-xxx

Sample data at examples/customer-support.jsonl
```
