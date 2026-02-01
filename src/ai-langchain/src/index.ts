/**
 * ai-langchain - LangChain scaffolding
 */

export function generateChainExample(): string {
  return `// LangChain Example
import { ChatOpenAI } from "@langchain/openai";
import { PromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";

const model = new ChatOpenAI({ model: "gpt-4-turbo" });
const prompt = PromptTemplate.fromTemplate("Tell me about {topic}");
const chain = prompt.pipe(model).pipe(new StringOutputParser());

export async function run(topic: string) {
  return await chain.invoke({ topic });
}`;
}

export function generateRAGExample(): string {
  return `// LangChain RAG
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import { createRetrievalChain } from "langchain/chains/retrieval";

const embeddings = new OpenAIEmbeddings();
const vectorStore = new MemoryVectorStore(embeddings);

export async function query(question: string) {
  const retriever = vectorStore.asRetriever();
  const chain = await createRetrievalChain({ llm: new ChatOpenAI(), retriever });
  return await chain.invoke({ input: question });
}`;
}
