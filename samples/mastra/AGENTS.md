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
- The presenter is intentionally not integrated yet. When adding it, scaffold the browser
  UI from Express's Embed demo and read its AGENTS.md for the presenter contract.
- Use two-space indentation, LF, and final newlines. Do not edit generated `.mastra/` output.
