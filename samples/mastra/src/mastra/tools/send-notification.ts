import type { Urgency } from '../classify-care-event.ts';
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

const priorities: Record<Urgency, number> = { NONE: 2, LOW: 2, MEDIUM: 3, HIGH: 4, CRITICAL: 5 };

// The per-turn notification processor is the only caller; the companion has no send tool.
export async function sendNotification(message: string, urgency: Urgency) {
  try {
    const response = await fetch(baseUrl.href.replace(/\/$/, ''), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, message, priority: priorities[urgency] }),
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

}
