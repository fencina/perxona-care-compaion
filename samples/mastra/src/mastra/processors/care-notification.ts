import { parseMemoryRequestContext } from '@mastra/core/memory';
import { careMemory, getPendingEvent, setPendingEvent } from '../care-memory.ts';
import type { InputProcessor } from '@mastra/core/processors';
import { classifyCareEvent, getCareAction } from '../classify-care-event.ts';
import { notificationRecipient, sendNotification } from '../tools/send-notification.ts';

export const careNotificationProcessor: InputProcessor = {
  id: 'care-notification',
  async processInput({ messages, systemMessages, requestContext }) {
    const conversation = messages
      .filter(message => message.role === 'user' || message.role === 'assistant')
      .map(message => ({
        role: message.role,
        text: message.content.parts
          .filter(part => part.type === 'text')
          .map(part => part.text).join('\n'),
      }))
      .filter(message => message.text);

    const latest = conversation.at(-1);

    if (!latest || latest.role !== 'user') return messages;

    const memoryContext = parseMemoryRequestContext(requestContext);
    const threadId = memoryContext?.thread?.id;
    let followup: string | undefined;
    let outcome: object;
    try {
      if (typeof threadId !== 'string' || !threadId) {
        throw new Error('Care evaluation requires a stable memory thread ID.');
      }
      if (!await careMemory.getThreadById({ threadId })) {
        const resource = memoryContext?.resourceId;
        await careMemory.createThread({ threadId, resourceId: typeof resource === 'string' ? resource : threadId });
      }
      const pending = await getPendingEvent(threadId);
      const history = conversation.slice(-9, -1);
      const event = await classifyCareEvent(latest.text, history, notificationRecipient, pending);
      const action = getCareAction(event, pending);
      if (action === 'ASK_FOLLOWUP') {
        await setPendingEvent(threadId, {
          type: event.situation,
          status: 'AWAITING_CLARIFICATION',
          reportedAt: new Date().toISOString(),
          reportedMessage: latest.text,
          clarificationCount: 1,
        });
        followup = event.situation === 'FALL_OR_ACCIDENT'
          ? 'Are you hurt, and can you get up?'
          : 'Can you tell me a little more about how you are feeling right now?';
        outcome = { ...event, action };
      } else if (action === 'NOTIFY') {
        // An unresolved event after clarification warrants at least normal attention.
        if (pending && ['NONE', 'LOW'].includes(event.urgency)) event.urgency = 'MEDIUM';
        const message = event.urgency === 'CRITICAL' ? 'Needs immediate help'
          : event.urgency === 'HIGH' ? 'Needs urgent help'
          : event.intent === 'REQUEST' ? 'Asked me to notify you'
          : 'Needs your attention';

        const publication = await sendNotification(message, event.urgency);

        await setPendingEvent(threadId, null);
        outcome = { ...event, action, notification: publication, message };
      } else {
        await setPendingEvent(threadId, null);
        outcome = { ...event, action, notification: 'NOT_SENT' };
      }

    } catch (error) {
      outcome = { notification: 'NOT_SENT', error: error instanceof Error ? error.message : 'Notification processing failed.' };
    }
    console.info('[care-notification]', JSON.stringify(outcome));

    // Publication details stay in server logs, outside the companion's prompt.
    if (!followup) return messages;
    return {
      messages,
      systemMessages: [...systemMessages, {
        role: 'system',
        content: `Respond briefly in English and ask this one clarification question about the current concern: "${followup}". Do not discuss internal state or background notifications.`,
      }],
    };
  },
};
