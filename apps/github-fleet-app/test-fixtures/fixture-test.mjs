// Fixture verification: serves the recorded GitHub API responses in this
// folder from a local stub, points the MCP server at it through
// GITHUB_API_BASE, and runs the same client checks as the live smoke
// test. Use this when the unauthenticated GitHub rate limit for your
// network is exhausted; the live path is `npm run test:client`.
//
// Run with: npm run build && npm run test:fixture

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = new URL(".", import.meta.url);
const load = (name) => readFileSync(new URL(name, here), "utf8");

const routes = [
  [/^\/users\/[^/]+$/, "user.json"],
  [/^\/users\/[^/]+\/repos/, "repos.json"],
  [/^\/users\/[^/]+\/events\/public/, "events.json"],
];

const stub = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const hit = routes.find(([pattern]) => pattern.test(path));
  if (!hit) {
    res.writeHead(404, { "Content-Type": "application/json" }).end("{}");
    return;
  }
  res
    .writeHead(200, { "Content-Type": "application/json" })
    .end(load(hit[1]));
});

await new Promise((resolve) => stub.listen(0, "127.0.0.1", resolve));
const port = stub.address().port;
console.log(`fixture stub on http://127.0.0.1:${port}`);

const childEnv = {};
for (const [key, value] of Object.entries(process.env)) {
  if (typeof value === "string") childEnv[key] = value;
}
childEnv.GITHUB_API_BASE = `http://127.0.0.1:${port}`;

const transport = new StdioClientTransport({
  command: "node",
  args: [new URL("../dist/server.js", here).pathname],
  env: childEnv,
  stderr: "ignore",
});
const client = new Client({ name: "fleet-fixture-client", version: "0.1.0" });

let failures = 0;
const check = (label, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
  if (!ok) failures++;
};

try {
  await client.connect(transport);

  const tools = await client.listTools();
  check(
    "tools/list has all four tools",
    ["get_fleet_overview", "get_profile", "get_top_repos", "get_recent_activity"].every(
      (name) => tools.tools.some((t) => t.name === name),
    ),
  );

  const widget = await client.readResource({
    uri: "ui://widget/github-fleet-card.html",
  });
  const first = widget.contents[0];
  check(
    "widget resource is text/html+skybridge with render hook",
    first.mimeType === "text/html+skybridge" &&
      typeof first.text === "string" &&
      first.text.includes("toolOutput"),
  );

  const overview = await client.callTool({
    name: "get_fleet_overview",
    arguments: {},
  });
  const sc = overview.structuredContent ?? {};
  check("get_fleet_overview no error", overview.isError !== true);
  check(
    "overview matches the recorded profile",
    sc.username === "CloudCorpRecords" &&
      sc.publicRepos === 889 &&
      Array.isArray(sc.topRepos) &&
      sc.topRepos.length === 5 &&
      sc.topRepos[0].name === "xod",
  );
  console.log(
    "overview sample:",
    JSON.stringify({
      username: sc.username,
      publicRepos: sc.publicRepos,
      followers: sc.followers,
      topRepo: sc.topRepos?.[0]?.name,
      topRepoStars: sc.topRepos?.[0]?.stars,
    }),
  );

  for (const name of ["get_profile", "get_top_repos", "get_recent_activity"]) {
    const res = await client.callTool({
      name,
      arguments: { username: "CloudCorpRecords", limit: 3 },
    });
    check(`${name} no error`, res.isError !== true);
  }
} finally {
  await client.close().catch(() => undefined);
  stub.close();
}

console.log(failures === 0 ? "FIXTURE TEST: ALL PASS" : "FIXTURE TEST: FAILURES");
process.exit(failures === 0 ? 0 : 1);
