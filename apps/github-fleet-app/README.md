# GitHub Fleet App

A ChatGPT App built in the MCP Apps pattern: an MCP server plus a widget that renders a GitHub builder profile as a card, right inside the conversation.

Ask it about a GitHub username and it shows the profile summary and the top repositories by stars as a visual card, with plain text tools underneath for the details.

## No OpenAI API key, no credits

This project uses no OpenAI API key and spends no credits. It never calls the OpenAI API. The server speaks MCP (Model Context Protocol); ChatGPT is the client and the host. The only network calls the server makes are unauthenticated reads against the public GitHub API, which also need no key of any kind. Unauthenticated GitHub calls are rate limited per IP, which is fine for a demo and for personal use.

## What it does

Tools exposed by the server:

- `get_fleet_overview`: profile summary plus top repositories by stars. This is the widget bound tool: its structured output is what the card renders.
- `get_profile`: name, bio, follower counts, public repo count.
- `get_top_repos`: most starred public repositories, up to a limit you choose.
- `get_recent_activity`: recent public events (pushes, stars, pull requests, releases).

Every tool takes an optional `username` and defaults to `CloudCorpRecords`.

The widget is a single HTML file served as a resource with the `text/html+skybridge` mime type, following the conventions used by the OpenAI Apps SDK and the examples in OpenAI's mcp-extensions work. The tool points at it with `openai/outputTemplate` and with the MCP Apps `ui.resourceUri` meta key, so both ChatGPT and standards based MCP Apps hosts can find it. The widget makes no network calls of its own; the host hands it the tool output.

## Run the server locally

You need Node 20 or newer.

```bash
cd apps/github-fleet-app
npm install
npm run build
npm start            # stdio transport, for local MCP clients
npm run start:http   # Streamable HTTP on http://localhost:8787/mcp
```

Smoke test against live public GitHub data:

```bash
npm run test:client
```

That spawns the server over stdio, lists the tools and resources, reads the widget resource, and calls the tools for real. If the unauthenticated GitHub rate limit is exhausted on your network (common on shared IPs), run `npm run test:fixture` instead: it replays recorded real API responses from `test-fixtures/` through a local stub and runs the same checks offline.

One environment note: the server reaches the GitHub API with Node's `fetch`, which honors the standard `HTTPS_PROXY` style environment variables on current Node versions. If you run the server behind a proxy, make sure your MCP client passes those variables to the server process instead of spawning it with a stripped environment. The smoke test client in this repo passes its full environment through for exactly that reason.

## Connect it to ChatGPT as a developer mode app

1. Run the server in HTTP mode (`npm run start:http`) and expose the `/mcp` endpoint over HTTPS with a tunnel or a host of your choice. ChatGPT needs a public HTTPS URL.
2. In ChatGPT, turn on developer mode (Settings, then Apps and Connectors, then Advanced settings in the web app).
3. Create a new app, give it a name, and paste your server URL ending in `/mcp`.
4. Start a new chat, add the app, and ask: "Show me the GitHub fleet overview for CloudCorpRecords." The card renders in the conversation, and the other tools answer follow up questions.

No key is entered anywhere in this flow, because the server needs none.

## Layout

- `src/server.ts`: the MCP server, tool and resource registration, stdio and Streamable HTTP transports.
- `src/github.ts`: the public GitHub API reads and the shaping of profiles, repos, and activity.
- `src/test-client.ts`: a small MCP client used as the smoke test.
- `widget/fleet-card.html`: the widget. One file, inline styles and script, renders `structuredContent` from the host.

MIT licensed, see the repo root LICENSE.
