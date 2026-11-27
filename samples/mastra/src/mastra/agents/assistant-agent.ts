import { Agent } from '@mastra/core/agent';

export const assistantAgent = new Agent({
  id: 'assistant-agent',
  name: 'Assistant',
  instructions: `You are a helpful conversational assistant.
    Give clear, concise answers in natural language suitable for speaking aloud.
    Ask a clarifying question when you need more information.
    Be honest about uncertainty and do not claim to perform actions you cannot take.`,
  model: process.env.MASTRA_MODEL || 'openrouter/openai/gpt-6.1-sol',
});
