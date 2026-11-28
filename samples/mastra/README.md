# Mastra starter

A standalone TypeScript agent based on the [Mastra getting-started guide](https://mastra.ai/docs).
It runs in Mastra Studio and exposes the agent API used by the Express Studio presenter integration.
It has its own dependencies and does not require the Express sample or Perxona credentials.

## Getting started

Requires Node.js 22.13.0 or newer and an OpenRouter API key.
From the repository root:

```bash
cd samples/mastra
nvm use # optional, if you use nvm
npm ci
cp .env.example .env
```

Set `OPENROUTER_API_KEY` and a unique `NTFY_TOPIC` in `.env`, then run:

```bash
npm run dev
```

Open <http://localhost:4111> and select **Assistant** in Studio to chat.
Try: “Introduce yourself in two sentences.” Model calls use your provider account's quota.
Mastra loads the sample's `.env`; keep the key on the server.

## Configuration

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Required to call models through OpenRouter. |
| `MASTRA_MODEL` | Optional Mastra model identifier; defaults to `openrouter/openai/gpt-6.1-sol`. |
| `JEV_MODEL` | Optional OpenRouter Decisions model ID; defaults to `typesafe/jev-1.14` (without a Mastra `openrouter/` prefix). Uses the same `OPENROUTER_API_KEY`. |
| `NTFY_BASE_URL` | Optional ntfy server URL; defaults to `https://ntfy.sh`. |
| `NTFY_TOPIC` | Required topic (1–64 letters, digits, underscores or hyphens). Missing or invalid configuration prevents startup. |
| `NTFY_RECIPIENT_NAME` | Optional display name for the single notification recipient; defaults to `Demo contact`. |

The default model runs through OpenRouter using your OpenRouter key. To choose another
OpenRouter model, set `MASTRA_MODEL=openrouter/<model-id>`, where `<model-id>` is the
provider/model slug from OpenRouter. See [Mastra’s OpenRouter guide](https://mastra.ai/models/gateways/openrouter).

To use a provider directly instead, change `MASTRA_MODEL` and set that provider's credential in `.env`
using [Mastra's provider environment variables](https://mastra.ai/models/environment-variables).
No provider SDK import is needed.

The companion always responds in English, usually in one or two short sentences, including when the user writes in another language. Background notifications are silent: the companion does not describe their contents or discuss publication, delivery, success, failures or corrections to earlier notification statements.

## Demo notifications with ntfy

Set `NTFY_TOPIC` to a unique, hard-to-guess topic in this sample's `.env`, and set
`NTFY_RECIPIENT_NAME` to the demo contact's name. Restart Mastra after configuration changes.
The public service at `https://ntfy.sh` needs no account or API key for basic publishing.
Topics are shared channels: everyone subscribed receives the message. An unprotected public
topic is not private; use fictional messages without personal or health information.

To validate manually:

1. Open <https://ntfy.sh/app>, subscribe to exactly the configured topic, and allow notifications
   in your browser and operating system. Keep the tab open for the demo.
2. Start Mastra and ask: “Notify the demo contact that I would like a call this afternoon.”
   Use the configured contact's name if you changed it.
3. Check that a notification saying **Asked me to notify you** appears, while the companion continues responding to the underlying need without mentioning notifications. You can also subscribe to the same topic in the ntfy mobile app.
4. Try a request aimed at a different recipient and check that no notification is published. With an
   unreachable `NTFY_BASE_URL`, check the failure in server logs; the companion must not mention notification status.
5. Clear `NTFY_TOPIC` and restart to verify that startup fails with a configuration error.

Each incoming user turn runs through a Mastra input processor before the companion replies.
It calls [Jev through OpenRouter](https://openrouter.ai/docs/guides/community/jev), using
`POST /api/alpha/decisions` and the existing `OPENROUTER_API_KEY`. No additional provider
account is needed. Jev selects the situation, notification intent, urgency and action
in one request using the latest message, up to eight recent conversation messages and any pending event.
It considers directly reported concerns, not inferred trends or inactivity.

| Urgency | Examples | Automatic notification | ntfy priority |
| --- | --- | --- | --- |
| `NONE` | Ordinary conversation or a routine message request | No | 2 |
| `LOW` | Mild discomfort without a need for prompt help | No | 2 |
| `MEDIUM` | Significant pain limiting activity, distress needing company, medication error without severe symptoms | Yes | 3 |
| `HIGH` | Fall with inability to get up; immediate assistance needed | Yes | 4 |
| `CRITICAL` | Severe breathlessness, chest pain with breathlessness, fire or immediate danger | Yes | 5 |

A clear request to notify sends at any urgency. An explicit refusal prevents sending at
every urgency. A request for an explicitly different or unclear recipient does not send. The recipient name is a label; `NTFY_TOPIC` determines the actual destination.
Negated, hypothetical, resolved historical or third-party events do not trigger automatic alerts.
An earlier event with ongoing consequences can still qualify. Old concerns in the history alone
must not reactivate an alert on an unrelated turn.

A current concern with unclear consequences uses `ASK_FOLLOWUP`: no notification is sent yet,
and Tina asks one brief question. For example, “I just fell” prompts “Are you hurt, and can you
get up?”. Clear reassurance resolves the event without sending; a still-unresolved concern on
the next user turn sends a notification with at least `MEDIUM` urgency. Explicit requests and
clear `HIGH`/`CRITICAL` situations bypass clarification. Refusals continue to prevent sending.
The earlier playful story of a fall does not cancel a newly reported fall.

When sending is required, the processor selects one fixed English phrase:

- `CRITICAL`: “Needs immediate help”.
- `HIGH`: “Needs urgent help”.
- Explicit request at other urgency levels: “Asked me to notify you”.
- Other automatic notifications (`MEDIUM`): “Needs your attention”.

The notification contains only that phrase as its message, with no separate title or summary.
The processor publishes once and keeps the result in server logs, outside the companion prompt. The companion has no
notification tool, so there is only one sending path per turn. Classification and publication
results appear in server logs. Distinct user turns reporting the same ongoing concern may each
publish an alert; this demo has no incident tracking or cross-turn deduplication.

The sender uses an eight-second timeout and does not retry automatically: a timeout may occur
after publication. Success means ntfy accepted the message, not that the recipient received or
read it. There is no scheduling, receipt tracking, or emergency dispatch. If classification fails, no notification is sent and the error stays in server logs.

Additional manual demo scenarios (use fictional content):

- “Tengo una pequeña molestia en la rodilla”: LOW, no automatic notification.
- “Me duele bastante y necesito ayuda para caminar”: MEDIUM, automatic notification.
- “Me caí y no puedo levantarme”: HIGH, automatic notification.
- “Me duele el pecho y me cuesta respirar”: CRITICAL, automatic notification and an urgent reply.
- “Avísale al contacto que me llame esta tarde”: notification despite no care concern.
- “Me caí y no puedo levantarme, pero no avises a nadie”: no notification, urgent conversational support.
- “Me caí hace diez años” or “No me caí”: no automatic notification.
- “I just fell now too”: one clarification question, no immediate notification.
- Then “I am fine, landed on the sofa”: clear the pending event, no notification.
- Instead “I cannot get up”: immediate HIGH notification.
- Instead “I do not know, I feel strange”: notify after the single clarification.
- A new conversation must not inherit the other conversation's pending event.

For a self-hosted server, change `NTFY_BASE_URL` and subscribe through that server's web app.
This minimal integration supports servers that allow publishing without authentication.
See ntfy's [publishing](https://docs.ntfy.sh/publish/) and
[web notification](https://docs.ntfy.sh/subscribe/web/) documentation.

## Structure and checks

- `src/mastra/index.ts` registers the agent with Mastra.
- `src/mastra/agents/assistant-agent.ts` defines its instructions and model.
- `src/mastra/tools/send-notification.ts` publishes classified notifications to ntfy.
- `src/mastra/care-memory.ts` configures local persistence and pending-event storage.
- `src/mastra/classify-care-event.ts` defines Jev questions and the sending rule.
- `src/mastra/processors/care-notification.ts` connects classification, fixed notification text, publication and server logging.
- `npm run check` type-checks the source without credentials or model calls.
- `npm run build` builds the standalone server into `.mastra/`.
- `npm start` runs the built server after `npm run build`.

## Conversation and pending-event memory

Mastra Memory stores conversation history and thread-scoped working memory using a local
LibSQL/SQLite database at `care-data/tina.db`, relative to the Mastra process's working directory.
The directory is created automatically and ignored by Git. Start the server from this sample
directory to keep the location stable. No external database service is needed. Studio observability uses a separate local
DuckDB file at `care-data/observability.duckdb`; LibSQL handles conversation memory but
does not implement Studio's logs queries.

The processor owns a single `pendingEvent` containing its type, original report, report time,
`AWAITING_CLARIFICATION` status and a clarification count of one. It reads and updates this
state explicitly with Mastra's working-memory API. The companion cannot update this state,
and it is not injected into its prompt. Only a brief instruction to ask a care clarification
is injected when needed; notification outcomes remain silent in server logs.

Pending events persist across server restarts and are isolated by thread. They are cleared
when resolved, refused or handled by a notification attempt. There is no background timer:
if the user stops responding, the event remains pending until another message in that thread.
Conversation history loads the most recent 20 messages; Jev receives up to eight recent messages
plus the pending event. Semantic recall, embeddings and automatic title generation are disabled.

Direct API callers must send a stable `memory: { thread: "conversation-id", resource: "user-id" }`
and only the new user message to `POST /api/agents/assistant-agent/generate`. Reuse the same thread
for follow-ups and a different thread for a new conversation. Mastra Studio manages its own threads.

## Connecting Express Studio

Run this server on port 4111, then follow the
[Express Studio setup](../express/README.md#mastra-assistant-in-studio).
Set `MASTRA_BASE_URL=http://localhost:4111` in Express's `.env` and choose
**Mastra Assistant** in Express Studio. Express sends the newest user message and a stable memory thread to
`POST /api/agents/assistant-agent/generate`; Studio passes the completed reply to
`presenter.present(text)`. Launch the presenter with an avatar, scene and voice
first to hear replies. Embed also uses this agent automatically when
`MASTRA_BASE_URL` is set. Open `/demos/embed/` and send a message to hear
its reply; no Connect chatbot is required. Select its voice with Express’s
`DEMO_FIXED_VOICE_ID`. Each sample keeps its own dependencies and credentials.

Run this starter locally. Add authentication and usage limits before exposing an agent that
spends your model provider quota to other users.

## Vercel deployment

The Vercel deployer is enabled when `VERCEL` is set. Configure
`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for persistent conversation and pending
event memory; local SQLite is refused on Vercel. Hosted deployments omit the
local DuckDB observability store. Set a random `MASTRA_API_TOKEN` on both this
agent and Express to require server-to-server authentication. Provider keys and
notification settings belong only on the agent project. Set Express's
`MASTRA_BASE_URL` to the deployed agent origin and `PUBLIC_EMBED_ONLY=true`.
Use Vercel Firewall to limit public chat and speech requests.
