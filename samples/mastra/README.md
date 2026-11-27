# Mastra starter

A standalone TypeScript agent based on the [Mastra getting-started guide](https://mastra.ai/docs).
This is the agent backend for a future Perxona presenter integration. It currently runs in
Mastra Studio and exposes Mastra's agent API; the presenter is not connected yet.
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

Set `OPENROUTER_API_KEY` in `.env`, then run:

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

The default model runs through OpenRouter using your OpenRouter key. To choose another
OpenRouter model, set `MASTRA_MODEL=openrouter/<model-id>`, where `<model-id>` is the
provider/model slug from OpenRouter. See [Mastra’s OpenRouter guide](https://mastra.ai/models/gateways/openrouter).

To use a provider directly instead, change `MASTRA_MODEL` and set that provider's credential in `.env`
using [Mastra's provider environment variables](https://mastra.ai/models/environment-variables).
No provider SDK import is needed.

## Structure and checks

- `src/mastra/index.ts` registers the agent with Mastra.
- `src/mastra/agents/assistant-agent.ts` defines its instructions and model.
- `npm run check` type-checks the source without credentials or model calls.
- `npm run build` builds the standalone server into `.mastra/`.
- `npm start` runs the built server after `npm run build`.

This starter has no tools or persistent conversation memory. When calling it outside Studio,
send the conversation history with each request.

## Connecting the presenter later

Mastra owns reasoning and produces reply text. A future browser integration can send a message
to this backend and pass the completed reply to `presenter.present(text)`.
Start that browser UI from [`../express/public/demos/embed/`](../express/public/demos/embed/)
and preserve its presenter bootstrap and audio-unlock flow. Keep provider credentials and the
Perxona secret key server-side; the presenter uses the separate publishable key.

Run this starter locally. Add authentication and usage limits before exposing an agent that
spends your model provider quota to other users.
