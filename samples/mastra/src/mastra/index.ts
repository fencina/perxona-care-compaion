import { Mastra } from '@mastra/core';
import { assistantAgent } from './agents/assistant-agent.ts';

export const mastra = new Mastra({
  agents: { assistantAgent },
});
