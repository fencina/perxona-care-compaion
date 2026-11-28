import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { LibSQLStore } from '@mastra/libsql';
import { Memory } from '@mastra/memory';
import { z } from 'zod';

if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
  throw new Error('TURSO_DATABASE_URL is required on Vercel for persistent conversation memory');
}
if (!process.env.TURSO_DATABASE_URL) {
  mkdirSync(resolve('care-data'), { recursive: true });
}

export const careStorage = new LibSQLStore({
  id: 'care-storage',
  url: process.env.TURSO_DATABASE_URL ?? `file:${resolve('care-data/tina.db')}`,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

// Pending-event state belongs to the processor, not to the spoken conversation.
class CareMemory extends Memory {
  override getWorkingMemoryInstruction() {
    return '';
  }
}

export const careMemory = new CareMemory({
  storage: careStorage,
  options: {
    lastMessages: 20,
    semanticRecall: false,
    generateTitle: false,
    workingMemory: {
      enabled: true,
      scope: 'thread',
      agentManaged: false,
      template: '{"pendingEvent":null}',
    },
  },
});

export const pendingEventSchema = z.object({
  type: z.string(),
  status: z.literal('AWAITING_CLARIFICATION'),
  reportedAt: z.string(),
  reportedMessage: z.string(),
  clarificationCount: z.literal(1),
});
export type PendingCareEvent = z.infer<typeof pendingEventSchema>;

export async function getPendingEvent(threadId: string) {
  const stored = await careMemory.getWorkingMemory({ threadId });
  if (!stored) return null;
  const result = pendingEventSchema.safeParse(JSON.parse(stored).pendingEvent);
  return result.success ? result.data : null;
}

export async function setPendingEvent(threadId: string, pendingEvent: PendingCareEvent | null) {
  await careMemory.updateWorkingMemory({
    threadId,
    workingMemory: JSON.stringify({ pendingEvent }),
  });
}
