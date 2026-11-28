# Mastra sample

Read [`../../llms.txt`](../../llms.txt) before changing this repository.

- This is an independent TypeScript/ESM sample. Run npm commands in this directory;
  do not share dependencies or configuration with Express.
- `src/mastra/index.ts` exports the Mastra instance. Agent definitions live in
  `src/mastra/agents/`; keep the starter minimal.
- Use Mastra's `provider/model` string format. Provider keys stay in `.env` on the server.
  Document new variables in `.env.example` and README.md. Never commit credentials.
- Run `npm ci`, `npm run check`, and `npm run build`. Checks must work without keys
  and must not call a model or the Perxona API.
- Pending care events use processor-managed, thread-scoped working memory. Local SQLite
  storage lives in ignored `care-data/`; never commit runtime conversation data.
- Express Studio integrates this agent over HTTP through its optional Mastra source.
  Keep provider credentials here; read Express AGENTS.md for the presenter contract.
- Use two-space indentation, LF, and final newlines. Do not edit generated `.mastra/` output.
