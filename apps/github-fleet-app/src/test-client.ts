// Smoke test client: spawns the server over stdio, lists tools and
// resources, reads the widget, and calls tools against live public
// GitHub data. Run with: npm run build && npm run test:client

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const serverPath = new URL("./server.js", import.meta.url).pathname;

// Pass our environment through: the SDK's default child environment is a
// small allowlist, which would strip proxy variables (HTTPS_PROXY and
// friends) that the server's fetch may need to reach the GitHub API.
const childEnv: Record<string, string> = {};
for (const [key, value] of Object.entries(process.env)) {
  if (typeof value === "string") childEnv[key] = value;
}

const transport = new StdioClientTransport({
  command: "node",
  args: [serverPath],
  env: childEnv,
});

const client = new Client({ name: "fleet-test-client", version: "0.1.0" });

try {
  await client.connect(transport);

  const tools = await client.listTools();
  console.log("TOOLS:", tools.tools.map((t) => t.name).join(", "));

  const overviewTool = tools.tools.find((t) => t.name === "get_fleet_overview");
  const meta = (overviewTool as any)?._meta ?? {};
  console.log("OVERVIEW TOOL outputTemplate:", meta["openai/outputTemplate"]);
  console.log("OVERVIEW TOOL ui.resourceUri:", meta?.ui?.resourceUri);

  const resources = await client.listResources();
  console.log(
    "RESOURCES:",
    resources.resources.map((r) => `${r.uri} [${r.mimeType}]`).join(", "),
  );

  const widget = await client.readResource({
    uri: "ui://widget/github-fleet-card.html",
  });
  const first = widget.contents[0] as any;
  console.log(
    "WIDGET mimeType:",
    first.mimeType,
    "| html bytes:",
    typeof first.text === "string" ? first.text.length : 0,
    "| has render hook:",
    typeof first.text === "string" && first.text.includes("toolOutput"),
  );

  const overview = await client.callTool({
    name: "get_fleet_overview",
    arguments: {},
  });
  console.log("OVERVIEW isError:", overview.isError === true);
  if (overview.isError) {
    console.log(
      "OVERVIEW error content:",
      JSON.stringify(overview.content).slice(0, 500),
    );
  } else {
    console.log(
      "OVERVIEW structuredContent:",
      JSON.stringify(overview.structuredContent, null, 2).slice(0, 1500),
    );
  }

  const repos = await client.callTool({
    name: "get_top_repos",
    arguments: { username: "CloudCorpRecords", limit: 3 },
  });
  console.log("TOP REPOS isError:", repos.isError === true);

  const activity = await client.callTool({
    name: "get_recent_activity",
    arguments: { username: "CloudCorpRecords", limit: 3 },
  });
  console.log("ACTIVITY isError:", activity.isError === true);
} finally {
  await client.close().catch(() => undefined);
}

process.exit(0);
