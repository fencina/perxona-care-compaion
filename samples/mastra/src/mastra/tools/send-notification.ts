import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

const topic = z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/,
  'NTFY_TOPIC is required and must contain 1–64 letters, digits, underscores or hyphens',
).parse(process.env.NTFY_TOPIC || '');

const baseUrl = new URL(process.env.NTFY_BASE_URL?.trim() || 'https://ntfy.sh');

if (!['http:', 'https:'].includes(baseUrl.protocol) || baseUrl.username || baseUrl.password
  || baseUrl.search || baseUrl.hash) {
  throw new Error('NTFY_BASE_URL must be an HTTP(S) server URL without credentials, query or fragment');
}

export const notificationRecipient = process.env.NTFY_RECIPIENT_NAME?.trim() || 'Demo contact';

// Keep the destination server-configured; the model supplies only the message.
export const sendNotificationTool = createTool({
  id: 'send_notification',
  description: 'Send an immediate notification to the single configured demo contact. Use only with the user’s consent. Success means ntfy accepted the publication, not that anyone received or read it.',
  inputSchema: z.object({
    message: z.string().trim().min(1).max(1000).describe('The short message the user wants to share.'),
  }),
  outputSchema: z.discriminatedUnion('success', [
    z.object({ success: z.literal(true), publicationId: z.string() }),
    z.object({ success: z.literal(false), error: z.string() }),
  ]),
  execute: async ({ message }) => {
    try {
      const response = await fetch(baseUrl.href.replace(/\/$/, ''), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, title: 'Care Companion', message, priority: 3 }),
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
      if (!response.ok) {
        return { success: false as const, error: `ntfy rejected the notification (HTTP ${response.status}).` };
      }
      const result = await response.json();
      if (result.event !== 'message' || typeof result.id !== 'string' || !result.id) {
        return { success: false as const, error: 'ntfy returned an unexpected response. Publication could not be confirmed; do not resend automatically.' };
      }
      return { success: true as const, publicationId: result.id };
    } catch {
      return { success: false as const, error: 'Could not confirm publication due to a network error or timeout. The message may have been published; do not resend automatically.' };
    }
  },
});
