// Offline smoke test: spawns the server over stdio and checks
// initialize -> tools/list -> prompts/list -> resources/list.
// No API token and no network access are required.
import { spawn } from "node:child_process";

const server = spawn("node", ["index.js"], {
  cwd: new URL(".", import.meta.url).pathname,
  // Dummy credential: the server refuses to start without one, but this
  // test never calls a tool, so no request is made with it.
  env: { ...process.env, RAPIDAPI_KEY: "", SUBSIDY_API_TOKEN: "smoke-test-dummy" },
  stdio: ["pipe", "pipe", "pipe"],
});
server.stderr.on("data", (d) => process.stderr.write("[server stderr] " + d));

let buf = "";
const pending = new Map();
let nextId = 1;
server.stdout.on("data", (d) => {
  buf += d.toString();
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});

function send(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 10000);
    pending.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

function assert(cond, label) {
  if (!cond) throw new Error(`assertion failed: ${label}`);
  console.log(`ok: ${label}`);
}

try {
  const init = await send("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "smoke-test", version: "0.0.1" },
  });
  assert(init.result?.serverInfo?.name === "japan-subsidy-mcp-server", "initialize returns serverInfo");
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized", params: {} }) + "\n");

  const tools = (await send("tools/list", {})).result.tools.map((t) => t.name).sort();
  assert(
    JSON.stringify(tools) ===
      JSON.stringify(["get_changes", "get_company", "get_coverage", "get_program_group", "get_subsidy", "list_program_groups", "search_subsidies"]),
    `tools/list = ${tools.join(", ")}`
  );

  const prompts = (await send("prompts/list", {})).result.prompts.map((p) => p.name).sort();
  assert(prompts.length === 3, `prompts/list = ${prompts.join(", ")}`);

  const resources = (await send("resources/list", {})).result.resources;
  assert(resources.length === 1, `resources/list = ${resources.map((r) => r.uri).join(", ")}`);

  console.log("SMOKE TEST OK");
} finally {
  server.kill();
}
