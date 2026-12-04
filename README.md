# openai-builds

Rene Turcios builds in the OpenAI ecosystem. This repo is the proof of work: a working ChatGPT App built on MCP and MCP Apps, plus the notes on the Codex driven workflow behind his other projects, including Xod, his desktop agent app. Everything here runs with no OpenAI API key and no API credits, because the ecosystem surface he builds on is the client side: ChatGPT Apps, MCP servers and widgets, and Codex in the repo.

## What is in here

- `apps/github-fleet-app/`: a ChatGPT App in the MCP Apps pattern. An MCP server (TypeScript, official `@modelcontextprotocol/sdk`) reads public GitHub data and a widget renders it as a card inside ChatGPT. Pattern follows the OpenAI Apps SDK and the examples in [openai/mcp-extensions](https://github.com/openai/mcp-extensions).
- `codex-workflows/`: short notes on how Rene uses ChatGPT and Codex to plan, build, verify, and ship his projects.

## The no key note

Nothing in this repo uses an OpenAI API key, and nothing here calls the OpenAI API. The app speaks MCP; ChatGPT is the client and the host. Its only data source is the public GitHub API, read without authentication. If you can run an MCP client, you can run everything in this repo for free.

## Run it

```bash
cd apps/github-fleet-app
npm install
npm run build
npm run test:client   # smoke test against live public GitHub data
npm start             # stdio transport
npm run start:http    # Streamable HTTP on http://localhost:8787/mcp
```

To connect the app to ChatGPT in developer mode, follow the steps in `apps/github-fleet-app/README.md`.

## Elsewhere

- GitHub: [github.com/CloudCorpRecords](https://github.com/CloudCorpRecords)
- Xod, the desktop agent app: [github.com/CloudCorpRecords/xod](https://github.com/CloudCorpRecords/xod)

MIT licensed, see LICENSE.
