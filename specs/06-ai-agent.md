# ai-agent

## Purpose
Scaffold AI agent architectures with tool calling, memory, planning, and execution loops. Supports ReAct, Plan-and-Execute, and multi-agent patterns.

## Usage
```bash
npx ai-agent
npx ai-agent --pattern react
npx ai-agent --pattern multi-agent --agents 3
```

## Agent Patterns

### 1. ReAct (Reasoning + Acting)
Single agent with thought-action-observation loop

### 2. Plan-and-Execute
Planner agent + executor agent

### 3. Multi-Agent
Multiple specialized agents with orchestration

### 4. Tool-Use Agent
Simple agent focused on tool calling

## What It Generates

### 1. Agent Core
```typescript
// lib/agent/core.ts
import { Tool, AgentState, AgentConfig } from './types';

export class Agent {
  private tools: Map<string, Tool> = new Map();
  private state: AgentState;
  private config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
    this.state = { messages: [], memory: [] };
  }

  registerTool(tool: Tool) {
    this.tools.set(tool.name, tool);
  }

  async run(input: string): Promise<string> {
    this.state.messages.push({ role: 'user', content: input });
    
    while (true) {
      const response = await this.think();
      
      if (response.type === 'final') {
        return response.content;
      }
      
      if (response.type === 'tool_call') {
        const result = await this.executeTool(response.tool, response.args);
        this.state.messages.push({ role: 'tool', content: result, tool: response.tool });
      }
    }
  }
  
  private async think() { ... }
  private async executeTool(name: string, args: any) { ... }
}
```

### 2. Tool Definition
```typescript
// lib/agent/tools/base.ts
export interface Tool {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
  execute: (args: any) => Promise<string>;
}

// lib/agent/tools/web-search.ts
export const webSearchTool: Tool = {
  name: 'web_search',
  description: 'Search the web for information',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' },
    },
    required: ['query'],
  },
  async execute({ query }) {
    // Implementation
    return `Search results for: ${query}`;
  },
};
```

### 3. Memory System
```typescript
// lib/agent/memory.ts
export interface Memory {
  add(content: string, metadata?: Record<string, any>): Promise<void>;
  search(query: string, topK?: number): Promise<MemoryItem[]>;
  clear(): Promise<void>;
}

export class VectorMemory implements Memory {
  constructor(private vectorStore: VectorStore) {}
  
  async add(content: string, metadata?: Record<string, any>) {
    const embedding = await generateEmbedding(content);
    await this.vectorStore.upsert({ content, embedding, metadata });
  }
  
  async search(query: string, topK = 5) {
    const queryEmbedding = await generateEmbedding(query);
    return this.vectorStore.query(queryEmbedding, topK);
  }
  
  async clear() {
    await this.vectorStore.deleteAll();
  }
}

export class ConversationMemory implements Memory {
  private messages: Message[] = [];
  private maxMessages: number;
  
  constructor(maxMessages = 50) {
    this.maxMessages = maxMessages;
  }
  
  // Sliding window implementation
}
```

### 4. ReAct Loop
```typescript
// lib/agent/patterns/react.ts
const REACT_PROMPT = `You are an AI assistant that uses tools to answer questions.

Available tools:
{{tools}}

Use this format:
Thought: Think about what to do
Action: tool_name
Action Input: {"arg": "value"}
Observation: Tool result
... (repeat as needed)
Thought: I now know the answer
Final Answer: Your response

Question: {{input}}`;

export async function reactLoop(
  input: string,
  tools: Tool[],
  maxIterations = 10
): Promise<string> {
  let scratchpad = '';
  
  for (let i = 0; i < maxIterations; i++) {
    const response = await llm.complete(
      REACT_PROMPT
        .replace('{{tools}}', formatTools(tools))
        .replace('{{input}}', input) + scratchpad
    );
    
    if (response.includes('Final Answer:')) {
      return extractFinalAnswer(response);
    }
    
    const { tool, args } = parseToolCall(response);
    const result = await executeTool(tools, tool, args);
    scratchpad += `\nObservation: ${result}\n`;
  }
  
  throw new Error('Max iterations reached');
}
```

### 5. Multi-Agent Orchestration
```typescript
// lib/agent/patterns/multi-agent.ts
export class AgentOrchestrator {
  private agents: Map<string, Agent> = new Map();
  
  registerAgent(name: string, agent: Agent) {
    this.agents.set(name, agent);
  }
  
  async route(input: string): Promise<{ agent: string; response: string }> {
    // Determine which agent should handle this
    const selectedAgent = await this.selectAgent(input);
    const response = await this.agents.get(selectedAgent)!.run(input);
    return { agent: selectedAgent, response };
  }
  
  private async selectAgent(input: string): Promise<string> {
    // LLM-based routing or rule-based
  }
}
```

### 6. Example Agent Setup
```typescript
// agents/research-agent.ts
import { Agent } from '@/lib/agent';
import { webSearchTool, calculatorTool, wikipediaTool } from '@/lib/agent/tools';

const researchAgent = new Agent({
  name: 'research-agent',
  model: 'gpt-4-turbo-preview',
  systemPrompt: 'You are a research assistant...',
  maxIterations: 10,
});

researchAgent.registerTool(webSearchTool);
researchAgent.registerTool(calculatorTool);
researchAgent.registerTool(wikipediaTool);

export default researchAgent;
```

## Interactive Prompts
1. Which agent pattern? (react/plan-execute/multi-agent/tool-use)
2. LLM provider? (openai/anthropic)
3. Include memory system? (y/n)
4. Which tools to include? (multi-select)
5. Create example agent? (y/n)

## Dependencies
- `openai` / `@anthropic-ai/sdk`
- `zod` (schema validation)
- Vector store client (if memory enabled)

## Output Structure
```
lib/agent/
  core.ts           # Agent class
  types.ts          # Type definitions
  memory.ts         # Memory systems
  patterns/
    react.ts        # ReAct pattern
    plan-execute.ts # Plan-and-execute
    multi-agent.ts  # Multi-agent
  tools/
    base.ts         # Tool interface
    web-search.ts   # Web search tool
    calculator.ts   # Calculator tool
agents/
  example-agent.ts  # Example setup
```

## Success Message
```
✅ AI agent framework created!

Pattern: ReAct
LLM: OpenAI (gpt-4-turbo-preview)

Components:
  ✓ Agent core with tool calling
  ✓ ReAct reasoning loop
  ✓ Vector memory system
  ✓ 3 built-in tools

Usage:
  import agent from '@/agents/example-agent';
  const response = await agent.run("Research quantum computing");

Add custom tools in lib/agent/tools/
```
