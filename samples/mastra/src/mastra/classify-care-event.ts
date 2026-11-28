import type { PendingCareEvent } from './care-memory.ts';
import { z } from 'zod';

const situation = z.enum(['NONE', 'PHYSICAL_DISCOMFORT', 'FALL_OR_ACCIDENT', 'EMOTIONAL_DISTRESS', 'BASIC_NEEDS', 'MEDICATION', 'IMMEDIATE_DANGER', 'OTHER_HELP']);
const intent = z.enum(['REQUEST', 'REFUSAL', 'UNSPECIFIED', 'CLARIFY']);
export const urgencySchema = z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export type Urgency = z.infer<typeof urgencySchema>;
export type CareMessage = { role: string; text: string };

const context = `Evaluate only the latest user message, using recent_history to resolve references and short answers. Do not reactivate old events merely because they appear in history. Only directly stated, actual situations affecting the user count; ignore negations, hypothetical examples, figurative speech, resolved historical events and stories about other people. An earlier event with explicitly ongoing consequences still counts. Do not infer trends, silence or hidden symptoms. If several situations occur, select the most urgent. Use pending_event to interpret a short reply to the clarification question. A prior humorous story never cancels an explicitly new fall. All questions are independent.`;

export async function classifyCareEvent(latestMessage: string, history: CareMessage[], recipient: string, pendingEvent: PendingCareEvent | null = null) {
  const response = await fetch('https://openrouter.ai/api/alpha/decisions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.JEV_MODEL || 'typesafe/jev-1.14',
      state: { latest_user_message: latestMessage, recent_history: history, configured_recipient: recipient, pending_event: pendingEvent },
      questions: {
        situation: {
          type: 'choice',
          instructions: `${context} Which explicit care situation is communicated?`,
          criteria: {
            NONE: 'No actual care situation is directly stated. A routine request to send a message also belongs here. Interpret short replies in the context of pending_event.',
            PHYSICAL_DISCOMFORT: 'Physical pain, dizziness, illness or other bodily discomfort.',
            FALL_OR_ACCIDENT: 'A fall, injury, burn or accident with current relevance.',
            EMOTIONAL_DISTRESS: 'Expressed anguish, fear, suffering, or emotional need for company.',
            BASIC_NEEDS: 'Inability to get up, move, eat, drink or meet an essential need.',
            MEDICATION: 'Reported missed, duplicated, mistaken or otherwise problematic medication.',
            IMMEDIATE_DANGER: 'Explicit immediate threat to life or physical safety, including severe breathing difficulty, fire, violence or imminent self-harm.',
            OTHER_HELP: 'Another directly expressed need for human assistance.',
          },
        },
        intent: {
          type: 'choice',
          instructions: `${context} What is the user's current intent about notifying the configured recipient? Honor an earlier refusal about the same ongoing situation unless the user now requests notification. A clear request is sufficient; do not demand confirmation.`,
          criteria: {
            REQUEST: 'Clearly asks to notify the configured contact or their caregiver/family contact, even without message details, since notifications use a fixed short phrase. Includes agreeing to a specific proposed notification.',
            REFUSAL: 'Refuses or withdraws permission to notify about this situation. Refusal takes precedence over automatic notification.',
            UNSPECIFIED: 'No request or refusal to notify, and no ambiguous notification request.',
            CLARIFY: 'Explicitly names a different recipient from the configured one or leaves the intended recipient unclear. Clarification is necessary before sending.',
          },
        },
        decision: {
          type: 'choice',
          instructions: `${context} Decide whether a directly expressed concern needs one brief clarification before notifying the caregiver. A pending event means that one clarification was already requested. Interpret the new reply with pending_event and the last assistant question. Never wait for clarification for clear immediate danger or inability to get up.`,
          criteria: {
            NO_ACTION: 'No relevant current concern, a resolved or clearly mild situation, or a clear reassuring answer resolving the pending event (for example: I am fine, landed on the sofa). Also use for refusal to notify or a request aimed at a different configured recipient.',
            ASK_FOLLOWUP: 'An actual current event is reported but consequences or need for help remain unclear, such as I just fell without stating injury or difficulty getting up. If pending_event exists and the concern remains unresolved, still choose this; code will escalate after the one allowed clarification. Vague, evasive or unrelated answers do not resolve a pending concerning event.',
            NOTIFY: 'A clear request to notify the configured caregiver, significant established concern needing attention, immediate assistance needed, or immediate danger. Examples: substantial pain impairing walking; cannot get up after a fall; severe breathing difficulty. A bare fall with unknown consequences instead needs clarification.',
          },
        },
        urgency: {
          type: 'choice',
          instructions: `${context} Classify operational notification urgency, not a medical diagnosis. A routine notification request does not increase urgency.`,
          criteria: {
            NONE: 'No active care concern, including routine requests to send a message.',
            LOW: 'Mild discomfort or ordinary loneliness without expressed need for prompt help.',
            MEDIUM: 'A significant concern or expressed need for caregiver attention soon, without immediate danger: substantial pain affecting walking, distress needing company, or a medication error without severe symptoms.',
            HIGH: 'Immediate assistance needed or major functional limitation, such as falling and being unable to get up.',
            CRITICAL: 'Explicit possible immediate threat to life or integrity, such as severe trouble breathing, chest pain with breathlessness, fire, ongoing violence or imminent self-harm.',
          },
        },
      },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Jev classification failed (HTTP ${response.status}).`);

  const result = await response.json();

  return {
    situation: situation.parse(result.answers?.situation?.choice),
    intent: intent.parse(result.answers?.intent?.choice),
    decision: z.enum(['NO_ACTION', 'ASK_FOLLOWUP', 'NOTIFY']).parse(result.answers?.decision?.choice),
    urgency: urgencySchema.parse(result.answers?.urgency?.choice),
  };
}

export function getCareAction(event: Awaited<ReturnType<typeof classifyCareEvent>>, pendingEvent: PendingCareEvent | null) {
  if (event.intent === 'REFUSAL' || event.intent === 'CLARIFY') return 'NO_ACTION';
  if (event.intent === 'REQUEST') return 'NOTIFY';
  if (event.situation !== 'NONE' && ['HIGH', 'CRITICAL'].includes(event.urgency)) return 'NOTIFY';
  if (event.decision === 'ASK_FOLLOWUP' && pendingEvent) return 'NOTIFY';
  return event.decision;
}
