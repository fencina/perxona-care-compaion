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
| `NTFY_BASE_URL` | Optional ntfy server URL; defaults to `https://ntfy.sh`. |
| `NTFY_TOPIC` | Required topic (1–64 letters, digits, underscores or hyphens). Missing or invalid configuration prevents startup. |
| `NTFY_RECIPIENT_NAME` | Optional display name for the single notification recipient; defaults to `Demo contact`. |

The default model runs through OpenRouter using your OpenRouter key. To choose another
OpenRouter model, set `MASTRA_MODEL=openrouter/<model-id>`, where `<model-id>` is the
provider/model slug from OpenRouter. See [Mastra’s OpenRouter guide](https://mastra.ai/models/gateways/openrouter).

To use a provider directly instead, change `MASTRA_MODEL` and set that provider's credential in `.env`
using [Mastra's provider environment variables](https://mastra.ai/models/environment-variables).
No provider SDK import is needed.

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
3. Check that a notification titled **Care Companion** appears, and that the agent confirms
   publication. You can also subscribe to the same topic in the ntfy mobile app.
4. Try an ambiguous request and check that the agent clarifies before sending. With an
   unreachable `NTFY_BASE_URL`, check that it explains the failure without claiming success.
5. Clear `NTFY_TOPIC` and restart to verify that startup fails with a configuration error.

The tool sends immediately to one server-configured topic, with normal priority and an
eight-second timeout. It does not retry automatically: a timeout may occur after publication.
Success means ntfy accepted the message, not that the recipient received or read it.
There is no scheduling, receipt tracking, or emergency dispatch.

For a self-hosted server, change `NTFY_BASE_URL` and subscribe through that server's web app.
This minimal integration supports servers that allow publishing without authentication.
See ntfy's [publishing](https://docs.ntfy.sh/publish/) and
[web notification](https://docs.ntfy.sh/subscribe/web/) documentation.

## Structure and checks

- `src/mastra/index.ts` registers the agent with Mastra.
- `src/mastra/agents/assistant-agent.ts` defines its instructions and model.
- `src/mastra/tools/send-notification.ts` defines the ntfy notification tool.
- `npm run check` type-checks the source without credentials or model calls.
- `npm run build` builds the standalone server into `.mastra/`.
- `npm start` runs the built server after `npm run build`.

This starter has no persistent conversation memory. When calling it outside Studio,
send the conversation history with each request.

## Connecting Express Studio

Run this server on port 4111, then follow the
[Express Studio setup](../express/README.md#mastra-assistant-in-studio).
Set `MASTRA_BASE_URL=http://localhost:4111` in Express's `.env` and choose
**Mastra Assistant** in Express Studio. Express sends conversation history to
`POST /api/agents/assistant-agent/generate`; Studio passes the completed reply to
`presenter.present(text)`. Launch the presenter with an avatar, scene and voice
first to hear replies. Embed also uses this agent automatically when
`MASTRA_BASE_URL` is set. Open `/demos/embed/` and send a message to hear
its reply; no Connect chatbot is required. Select its voice with Express’s
`DEMO_FIXED_VOICE_ID`. Each sample keeps its own dependencies and credentials.

Run this starter locally. Add authentication and usage limits before exposing an agent that
spends your model provider quota to other users.
