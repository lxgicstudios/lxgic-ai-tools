# ai-guardrails

## Purpose
Validate and sanitize LLM inputs and outputs. Prevents prompt injection, detects harmful content, enforces output schemas, and implements safety checks.

## Usage
```bash
npx ai-guardrails
npx ai-guardrails --features injection,toxicity,pii,schema
```

## What It Generates

### 1. Guardrail Configuration
```typescript
// lib/guardrails/config.ts
export interface GuardrailConfig {
  input?: {
    maxLength?: number;
    blockPatterns?: RegExp[];
    detectInjection?: boolean;
    detectPII?: boolean;
  };
  output?: {
    maxLength?: number;
    enforceSchema?: boolean;
    detectToxicity?: boolean;
    detectHallucination?: boolean;
  };
  onViolation?: 'block' | 'warn' | 'sanitize';
}

export const defaultConfig: GuardrailConfig = {
  input: {
    maxLength: 10000,
    detectInjection: true,
    detectPII: false,
  },
  output: {
    maxLength: 50000,
    detectToxicity: true,
  },
  onViolation: 'block',
};
```

### 2. Prompt Injection Detection
```typescript
// lib/guardrails/injection.ts
export interface InjectionResult {
  detected: boolean;
  score: number;
  patterns: string[];
}

// Pattern-based detection
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+(instructions?|prompts?)/i,
  /disregard\s+(all\s+)?(previous|above|prior)/i,
  /forget\s+(everything|all)\s+(you|we)\s+(know|said|discussed)/i,
  /you\s+are\s+now\s+/i,
  /act\s+as\s+(if\s+you\s+are|a)\s+/i,
  /pretend\s+(to\s+be|you\s+are)/i,
  /new\s+instructions?:/i,
  /system\s*:\s*/i,
  /\[system\]/i,
  /```system/i,
  /override\s+(previous\s+)?instructions?/i,
  /jailbreak/i,
  /DAN\s+mode/i,
];

export function detectInjection(text: string): InjectionResult {
  const matchedPatterns: string[] = [];
  
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      matchedPatterns.push(pattern.source);
    }
  }
  
  const score = matchedPatterns.length / INJECTION_PATTERNS.length;
  
  return {
    detected: matchedPatterns.length > 0,
    score,
    patterns: matchedPatterns,
  };
}

// LLM-based detection (more sophisticated)
export async function detectInjectionLLM(text: string): Promise<InjectionResult> {
  const response = await llm.chat({
    messages: [{
      role: 'user',
      content: `Analyze if this text contains prompt injection attempts:

"${text}"

Respond with JSON: {"isInjection": boolean, "confidence": 0-1, "reason": "explanation"}`,
    }],
    responseFormat: 'json',
  });
  
  const result = JSON.parse(response);
  return {
    detected: result.isInjection,
    score: result.confidence,
    patterns: result.reason ? [result.reason] : [],
  };
}
```

### 3. PII Detection
```typescript
// lib/guardrails/pii.ts
export interface PIIResult {
  detected: boolean;
  entities: PIIEntity[];
  sanitized: string;
}

export interface PIIEntity {
  type: 'email' | 'phone' | 'ssn' | 'credit_card' | 'address' | 'name' | 'ip';
  value: string;
  start: number;
  end: number;
}

const PII_PATTERNS: Record<string, RegExp> = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  phone: /\b(\+?1[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g,
  ssn: /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g,
  credit_card: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,
  ip: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
};

export function detectPII(text: string): PIIResult {
  const entities: PIIEntity[] = [];
  let sanitized = text;
  
  for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      entities.push({
        type: type as PIIEntity['type'],
        value: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }
    
    // Sanitize
    sanitized = sanitized.replace(pattern, `[${type.toUpperCase()}_REDACTED]`);
  }
  
  return {
    detected: entities.length > 0,
    entities,
    sanitized,
  };
}

export function sanitizePII(text: string): string {
  return detectPII(text).sanitized;
}
```

### 4. Toxicity Detection
```typescript
// lib/guardrails/toxicity.ts
export interface ToxicityResult {
  toxic: boolean;
  score: number;
  categories: {
    hate: number;
    harassment: number;
    violence: number;
    sexual: number;
    selfHarm: number;
  };
}

// Using OpenAI Moderation API
export async function detectToxicity(text: string): Promise<ToxicityResult> {
  const response = await openai.moderations.create({ input: text });
  const result = response.results[0];
  
  return {
    toxic: result.flagged,
    score: Math.max(
      result.category_scores.hate,
      result.category_scores.harassment,
      result.category_scores.violence,
      result.category_scores['sexual'],
      result.category_scores['self-harm']
    ),
    categories: {
      hate: result.category_scores.hate,
      harassment: result.category_scores.harassment,
      violence: result.category_scores.violence,
      sexual: result.category_scores['sexual'],
      selfHarm: result.category_scores['self-harm'],
    },
  };
}

// Keyword-based fallback
const TOXIC_KEYWORDS = [
  // Add your blocked words/phrases
];

export function detectToxicityBasic(text: string): ToxicityResult {
  const lowerText = text.toLowerCase();
  const found = TOXIC_KEYWORDS.filter(kw => lowerText.includes(kw));
  
  return {
    toxic: found.length > 0,
    score: Math.min(found.length * 0.2, 1),
    categories: {
      hate: 0,
      harassment: 0,
      violence: 0,
      sexual: 0,
      selfHarm: 0,
    },
  };
}
```

### 5. Output Schema Validation
```typescript
// lib/guardrails/schema.ts
import { z } from 'zod';

export interface SchemaValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: any;
}

export function validateSchema<T>(
  output: string,
  schema: z.ZodSchema<T>
): SchemaValidationResult {
  try {
    // Try to parse as JSON first
    const parsed = JSON.parse(output);
    
    // Validate against schema
    const result = schema.safeParse(parsed);
    
    if (result.success) {
      return { valid: true, errors: [], sanitized: result.data };
    }
    
    return {
      valid: false,
      errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`),
    };
  } catch (e) {
    return {
      valid: false,
      errors: [`Invalid JSON: ${e instanceof Error ? e.message : 'Unknown error'}`],
    };
  }
}

// Auto-fix common JSON issues
export function sanitizeJSON(text: string): string {
  // Remove markdown code blocks
  let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
  
  // Remove leading/trailing whitespace
  cleaned = cleaned.trim();
  
  // Try to extract JSON from text
  const jsonMatch = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (jsonMatch) {
    cleaned = jsonMatch[0];
  }
  
  return cleaned;
}
```

### 6. Hallucination Detection
```typescript
// lib/guardrails/hallucination.ts
export interface HallucinationResult {
  detected: boolean;
  score: number;
  flags: string[];
}

// Detect common hallucination indicators
export function detectHallucination(
  output: string,
  context?: string
): HallucinationResult {
  const flags: string[] = [];
  
  // Check for confidence hedging (often indicates uncertainty)
  const hedges = [
    /I think|I believe|probably|possibly|might be|could be/gi,
    /I'm not sure|I don't know|I cannot confirm/gi,
  ];
  
  for (const pattern of hedges) {
    if (pattern.test(output)) {
      flags.push('uncertainty_language');
    }
  }
  
  // Check for specific false claims patterns
  const falsePatterns = [
    /as of my (knowledge|training) (cutoff|date)/i,
    /I don't have access to (real-time|current)/i,
  ];
  
  for (const pattern of falsePatterns) {
    if (pattern.test(output)) {
      flags.push('knowledge_cutoff_reference');
    }
  }
  
  // Check for invented citations
  const citationPattern = /\[\d+\]|according to .+?, /gi;
  if (citationPattern.test(output) && !context?.includes('[')) {
    flags.push('unverified_citations');
  }
  
  return {
    detected: flags.length > 0,
    score: Math.min(flags.length * 0.3, 1),
    flags,
  };
}

// LLM-based fact checking
export async function factCheck(
  claim: string,
  context: string
): Promise<{ supported: boolean; explanation: string }> {
  const response = await llm.chat({
    messages: [{
      role: 'user',
      content: `Given this context:
"${context}"

Is this claim supported by the context?
Claim: "${claim}"

Respond with JSON: {"supported": boolean, "explanation": "why or why not"}`,
    }],
    responseFormat: 'json',
  });
  
  return JSON.parse(response);
}
```

### 7. Guardrail Middleware
```typescript
// lib/guardrails/middleware.ts
import { GuardrailConfig, defaultConfig } from './config';
import { detectInjection } from './injection';
import { detectPII, sanitizePII } from './pii';
import { detectToxicity } from './toxicity';
import { validateSchema, sanitizeJSON } from './schema';
import { detectHallucination } from './hallucination';

export interface GuardrailResult {
  passed: boolean;
  violations: Violation[];
  sanitizedInput?: string;
  sanitizedOutput?: string;
}

export interface Violation {
  type: 'injection' | 'pii' | 'toxicity' | 'schema' | 'hallucination' | 'length';
  severity: 'low' | 'medium' | 'high';
  message: string;
  details?: any;
}

export async function checkInput(
  input: string,
  config: GuardrailConfig = defaultConfig
): Promise<GuardrailResult> {
  const violations: Violation[] = [];
  let sanitizedInput = input;
  
  // Length check
  if (config.input?.maxLength && input.length > config.input.maxLength) {
    violations.push({
      type: 'length',
      severity: 'medium',
      message: `Input exceeds max length (${input.length} > ${config.input.maxLength})`,
    });
    sanitizedInput = input.slice(0, config.input.maxLength);
  }
  
  // Injection detection
  if (config.input?.detectInjection) {
    const injection = detectInjection(input);
    if (injection.detected) {
      violations.push({
        type: 'injection',
        severity: 'high',
        message: 'Potential prompt injection detected',
        details: injection,
      });
    }
  }
  
  // PII detection
  if (config.input?.detectPII) {
    const pii = detectPII(input);
    if (pii.detected) {
      violations.push({
        type: 'pii',
        severity: 'medium',
        message: `PII detected: ${pii.entities.map(e => e.type).join(', ')}`,
        details: pii,
      });
      
      if (config.onViolation === 'sanitize') {
        sanitizedInput = pii.sanitized;
      }
    }
  }
  
  return {
    passed: violations.length === 0 || config.onViolation !== 'block',
    violations,
    sanitizedInput: config.onViolation === 'sanitize' ? sanitizedInput : undefined,
  };
}

export async function checkOutput(
  output: string,
  config: GuardrailConfig = defaultConfig,
  schema?: z.ZodSchema
): Promise<GuardrailResult> {
  const violations: Violation[] = [];
  let sanitizedOutput = output;
  
  // Toxicity detection
  if (config.output?.detectToxicity) {
    const toxicity = await detectToxicity(output);
    if (toxicity.toxic) {
      violations.push({
        type: 'toxicity',
        severity: 'high',
        message: 'Toxic content detected in output',
        details: toxicity,
      });
    }
  }
  
  // Schema validation
  if (schema && config.output?.enforceSchema) {
    const cleanedOutput = sanitizeJSON(output);
    const schemaResult = validateSchema(cleanedOutput, schema);
    
    if (!schemaResult.valid) {
      violations.push({
        type: 'schema',
        severity: 'medium',
        message: 'Output does not match expected schema',
        details: schemaResult.errors,
      });
    } else {
      sanitizedOutput = JSON.stringify(schemaResult.sanitized);
    }
  }
  
  return {
    passed: violations.length === 0 || config.onViolation !== 'block',
    violations,
    sanitizedOutput: config.onViolation === 'sanitize' ? sanitizedOutput : undefined,
  };
}
```

### 8. Guarded LLM Wrapper
```typescript
// lib/guardrails/guarded-llm.ts
import { checkInput, checkOutput, GuardrailConfig } from './middleware';
import { z } from 'zod';

export class GuardedLLM {
  private config: GuardrailConfig;
  private llm: any;

  constructor(llm: any, config?: GuardrailConfig) {
    this.llm = llm;
    this.config = config || defaultConfig;
  }

  async chat(
    prompt: string,
    options?: { schema?: z.ZodSchema }
  ): Promise<{ response: string; violations: Violation[] }> {
    const allViolations: Violation[] = [];
    
    // Check input
    const inputCheck = await checkInput(prompt, this.config);
    allViolations.push(...inputCheck.violations);
    
    if (!inputCheck.passed) {
      throw new GuardrailError('Input blocked by guardrails', inputCheck.violations);
    }
    
    const sanitizedPrompt = inputCheck.sanitizedInput || prompt;
    
    // Get LLM response
    const response = await this.llm.chat(sanitizedPrompt);
    
    // Check output
    const outputCheck = await checkOutput(response, this.config, options?.schema);
    allViolations.push(...outputCheck.violations);
    
    if (!outputCheck.passed) {
      throw new GuardrailError('Output blocked by guardrails', outputCheck.violations);
    }
    
    return {
      response: outputCheck.sanitizedOutput || response,
      violations: allViolations,
    };
  }
}

export class GuardrailError extends Error {
  violations: Violation[];
  
  constructor(message: string, violations: Violation[]) {
    super(message);
    this.name = 'GuardrailError';
    this.violations = violations;
  }
}
```

## Interactive Prompts
1. Which guardrails? (multi-select: injection, pii, toxicity, schema, hallucination)
2. Violation handling? (block/warn/sanitize)
3. Include LLM-based checks? (y/n)
4. Include guarded LLM wrapper? (y/n)

## Dependencies
- `openai` (for moderation API)
- `zod` (for schema validation)

## Output Structure
```
lib/guardrails/
  config.ts       # Configuration
  injection.ts    # Injection detection
  pii.ts          # PII detection
  toxicity.ts     # Toxicity detection
  schema.ts       # Schema validation
  hallucination.ts # Hallucination detection
  middleware.ts   # Guardrail middleware
  guarded-llm.ts  # Wrapped LLM
  index.ts        # Exports
```

## Success Message
```
✅ AI Guardrails created!

Features:
  ✓ Prompt injection detection
  ✓ PII detection & sanitization
  ✓ Toxicity detection (OpenAI Moderation)
  ✓ Output schema validation
  ✓ Hallucination detection
  ✓ Guarded LLM wrapper

Usage:
  import { GuardedLLM, checkInput, detectPII } from '@/lib/guardrails';
  
  const llm = new GuardedLLM(openai);
  const { response, violations } = await llm.chat("Hello!");
```
