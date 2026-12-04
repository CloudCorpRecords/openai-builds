// GitHub Fleet App: an MCP server with a widget, in the MCP Apps pattern
// used by the OpenAI Apps SDK and the openai/mcp-extensions examples.
//
// The server speaks MCP. ChatGPT (or any MCP client) is the host and the
// client. There is no OpenAI API key and no OpenAI API call anywhere in
// this project: the only network calls are unauthenticated reads against
// the public GitHub API.

import { createServer as createHttpServer } from "node:http";
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import {
  DEFAULT_USERNAME,
  getOverview,
  getProfile,
  getRecentActivity,
  getTopRepos,
} from "./github.js";

const WIDGET_URI = "ui://widget/github-fleet-card.html";

// server.ts is compiled to dist/server.js, so the widget lives one level up.
const widgetHtml = readFileSync(
  new URL("../widget/fleet-card.html", import.meta.url),
  "utf8",
);

const RepoOut = z.object({
  name: z.string(),
  url: z.string(),
  stars: z.number(),
  forks: z.number(),
  language: z.string().nullable(),
  description: z.string().nullable(),
});

const ProfileOut = {
  username: z.string(),
  name: z.string().nullable(),
  bio: z.string().nullable(),
  avatarUrl: z.string(),
  profileUrl: z.string(),
  followers: z.number(),
  following: z.number(),
  publicRepos: z.number(),
  accountCreatedAt: z.string(),
};

const OverviewOut = { ...ProfileOut, topRepos: z.array(RepoOut) };

const usernameParam = {
  username: z
    .string()
    .optional()
    .describe(`GitHub username. Defaults to ${DEFAULT_USERNAME}.`),
};

function buildServer(): McpServer {
  const server = new McpServer({ name: "github-fleet-app", version: "0.1.0" });

  // The widget: a single HTML resource served with the skybridge mime type
  // that ChatGPT and MCP Apps hosts render inline in the conversation.
  server.registerResource(
    "github-fleet-card",
    WIDGET_URI,
    {
      title: "GitHub Fleet Card",
      description:
        "Card view of a GitHub builder profile and their top repositories.",
      mimeType: "text/html+skybridge",
      _meta: {
        "openai/widgetPrefersBorder": true,
        "openai/widgetCSP": { connect_domains: [], resource_domains: [] },
      },
    },
    async () => ({
      contents: [
        {
          uri: WIDGET_URI,
          mimeType: "text/html+skybridge",
          text: widgetHtml,
          _meta: {
            "openai/widgetPrefersBorder": true,
            "openai/widgetCSP": { connect_domains: [], resource_domains: [] },
          },
        },
      ],
    }),
  );

  // The widget bound tool. openai/outputTemplate points ChatGPT at the
  // widget; the ui.resourceUri entry is the MCP Apps standard spelling.
  server.registerTool(
    "get_fleet_overview",
    {
      title: "GitHub fleet overview",
      description:
        "Profile summary plus top repositories by stars for a GitHub username, rendered as a card. Reads only the public GitHub API. No key of any kind is required.",
      inputSchema: usernameParam,
      outputSchema: OverviewOut,
      annotations: { readOnlyHint: true },
      _meta: {
        "openai/outputTemplate": WIDGET_URI,
        "openai/widgetAccessible": true,
        "openai/toolInvocation/invoking": "Loading GitHub profile",
        "openai/toolInvocation/invoked": "GitHub profile loaded",
        ui: { resourceUri: WIDGET_URI },
      },
    },
    async ({ username }) => {
      const overview = await getOverview(username ?? DEFAULT_USERNAME);
      const top = overview.topRepos[0];
      return {
        content: [
          {
            type: "text" as const,
            text: `${overview.name ?? overview.username} (@${overview.username}): ${overview.publicRepos} public repos, ${overview.followers} followers.${
              top
                ? ` Top repo by stars: ${top.name} with ${top.stars} stars.`
                : ""
            }`,
          },
        ],
        structuredContent: overview,
      };
    },
  );

  server.registerTool(
    "get_profile",
    {
      title: "GitHub profile summary",
      description:
        "Name, bio, follower counts and public repo count for a GitHub username, from the public GitHub API.",
      inputSchema: usernameParam,
      outputSchema: ProfileOut,
      annotations: { readOnlyHint: true },
    },
    async ({ username }) => {
      const profile = await getProfile(username ?? DEFAULT_USERNAME);
      return {
        content: [
          {
            type: "text" as const,
            text: `${profile.name ?? profile.username} (@${profile.username}): ${profile.publicRepos} public repos, ${profile.followers} followers, following ${profile.following}.`,
          },
        ],
        structuredContent: profile,
      };
    },
  );

  server.registerTool(
    "get_top_repos",
    {
      title: "Top repositories by stars",
      description:
        "The most starred public repositories for a GitHub username, from the public GitHub API.",
      inputSchema: {
        ...usernameParam,
        limit: z
          .number()
          .int()
          .min(1)
          .max(20)
          .optional()
          .describe("How many repositories to return. Defaults to 5."),
      },
      outputSchema: { username: z.string(), repos: z.array(RepoOut) },
      annotations: { readOnlyHint: true },
    },
    async ({ username, limit }) => {
      const user = username ?? DEFAULT_USERNAME;
      const repos = await getTopRepos(user, limit ?? 5);
      return {
        content: [
          {
            type: "text" as const,
            text: repos
              .map((r) => `${r.name}: ${r.stars} stars`)
              .join("; "),
          },
        ],
        structuredContent: { username: user, repos },
      };
    },
  );

  server.registerTool(
    "get_recent_activity",
    {
      title: "Recent public activity",
      description:
        "Recent public events for a GitHub username (pushes, stars, pull requests, releases), from the public GitHub API.",
      inputSchema: {
        ...usernameParam,
        limit: z
          .number()
          .int()
          .min(1)
          .max(30)
          .optional()
          .describe("How many events to return. Defaults to 10."),
      },
      outputSchema: {
        username: z.string(),
        events: z.array(
          z.object({
            type: z.string(),
            summary: z.string(),
            repo: z.string(),
            createdAt: z.string(),
          }),
        ),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ username, limit }) => {
      const user = username ?? DEFAULT_USERNAME;
      const events = await getRecentActivity(user, limit ?? 10);
      return {
        content: [
          {
            type: "text" as const,
            text: events.map((e) => `${e.createdAt}: ${e.summary}`).join("\n"),
          },
        ],
        structuredContent: { username: user, events },
      };
    },
  );

  return server;
}

async function main(): Promise<void> {
  if (process.argv.includes("--http")) {
    // Streamable HTTP, stateless: a fresh server per request. This is the
    // shape a hosted ChatGPT developer mode app connects to.
    const port = Number(process.env.PORT ?? 8787);
    const httpServer = createHttpServer(async (req, res) => {
      try {
        if (req.url === "/health") {
          res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
          return;
        }
        if (req.url !== "/mcp") {
          res.writeHead(404).end();
          return;
        }
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const body = chunks.length
          ? JSON.parse(Buffer.concat(chunks).toString("utf8"))
          : undefined;
        const server = buildServer();
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
      } catch (err) {
        if (!res.headersSent) res.writeHead(500).end();
        console.error("request failed:", err);
      }
    });
    httpServer.listen(port, () => {
      console.error(
        `github-fleet-app listening on http://localhost:${port}/mcp`,
      );
    });
    return;
  }

  const server = buildServer();
  await server.connect(new StdioServerTransport());
  console.error("github-fleet-app running on stdio");
}

main().catch((err) => {
  console.error("fatal:", err);
  process.exit(1);
});
