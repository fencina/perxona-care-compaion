import { careStorage } from './care-memory.ts';
import { Mastra } from '@mastra/core';
import { MastraCompositeStore } from '@mastra/core/storage';
import { DuckDBStore } from '@mastra/duckdb';
import { resolve } from 'node:path';
import { assistantAgent } from './agents/assistant-agent.ts';

const observabilityStorage = new DuckDBStore({
  id: 'care-observability',
  path: resolve('care-data/observability.duckdb'),
});

export const mastra = new Mastra({
  storage: new MastraCompositeStore({
    id: 'care-composite',
    default: careStorage,
    domains: {
      observability: await observabilityStorage.getStore('observability'),
    },
  }),
  agents: { assistantAgent },
});
