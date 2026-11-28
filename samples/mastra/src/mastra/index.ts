import { careStorage } from './care-memory.ts';
import { Mastra } from '@mastra/core';
import { MastraCompositeStore } from '@mastra/core/storage';
import { DuckDBStore } from '@mastra/duckdb';
import { resolve } from 'node:path';
import { VercelDeployer } from '@mastra/deployer-vercel';
import { assistantAgent } from './agents/assistant-agent.ts';

const observabilityStorage = process.env.VERCEL ? null : new DuckDBStore({
  id: 'care-observability',
  path: resolve('care-data/observability.duckdb'),
});

export const mastra = new Mastra({
  deployer: process.env.VERCEL ? new VercelDeployer({ maxDuration: 120, regions: ['hnd1'] }) : undefined,
  server: {
    middleware: [async (c, next) => {
      const token = process.env.MASTRA_API_TOKEN;
      if (process.env.VERCEL && !token) return c.json({ error: 'Agent authentication is not configured' }, 503);
      if (token && c.req.header('Authorization') !== `Bearer ${token}`) {
        return c.json({ error: 'Unauthorized' }, 401);
      }
      await next();
    }],
  },
  storage: observabilityStorage ? new MastraCompositeStore({
    id: 'care-composite',
    default: careStorage,
    domains: {
      observability: await observabilityStorage.getStore('observability'),
    },
  }) : careStorage,
  agents: { assistantAgent },
});
