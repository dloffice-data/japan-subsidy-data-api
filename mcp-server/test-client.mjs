// Throwaway local test client for the MCP wrapper: spawns the server over
// stdio, runs initialize -> tools/list -> tools/call for every tool.
// Token is taken from the environment (SUBSIDY_API_TOKEN), never printed.
import { spawn } from "node:child_process";

const server = spawn("node", ["index.js"], {
  cwd: new URL(".", import.meta.url).pathname,
  env: process.env,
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
  return new Promise((resolve) => {
    pending.set(id, resolve);
    server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
function notify(method, params) {
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}

const init = await send("initialize", {
  protocolVersion: "2024-11-05",
  capabilities: {},
  clientInfo: { name: "local-test", version: "0.0.1" },
});
console.log("initialize:", init.result ? `ok server=${init.result.serverInfo.name} v${init.result.serverInfo.version}` : JSON.stringify(init).slice(0, 300));
notify("notifications/initialized", {});

const list = await send("tools/list", {});
const tools = list.result.tools;
console.log("tools/list:", tools.map((t) => t.name).join(", "));

async function call(name, args, check) {
  const r = await send("tools/call", { name, arguments: args });
  if (r.error) {
    console.log(`CALL ${name}: JSON-RPC ERROR`, JSON.stringify(r.error).slice(0, 200));
    return false;
  }
  const text = r.result.content?.[0]?.text ?? "";
  let parsed = null;
  try { parsed = JSON.parse(text); } catch {}
  const ok = parsed ? check(parsed) : false;
  console.log(`CALL ${name}: ${r.result.isError ? "TOOL-ERROR " + text.slice(0, 200) : ok ? "ok" : "PARSED-BUT-CHECK-FAILED"} (${text.length} chars)`);
  return ok && !r.result.isError;
}

let allOk = true;
allOk &= await call("search_subsidies", { applicant: "sme", expense: "equipment", limit: 3 }, (j) => typeof j.total === "number" && Array.isArray(j.subsidies));
allOk &= await call("search_subsidies", { without_condition: "tax_delinquency", status: "open", limit: 3 }, (j) => typeof j.total === "number");
allOk &= await call("search_subsidies", { employees: 10, capital_yen: 10000000, limit: 3 }, (j) => typeof j.total === "number");
allOk &= await call("get_subsidy", { id: "discovery:141:80698291d3810fcc" }, (j) => j.expert_notes && typeof j.expert_notes.released_count === "number" && "region_profile" in j && "related_cases" in j);
allOk &= await call("get_company", { corporate_number: "4000012090001" }, (j) => j.corporate_number === "4000012090001" && "subsidies" in j);
allOk &= await call("get_changes", { limit: 3 }, (j) => Array.isArray(j.events) && typeof j.total === "number");
allOk &= await call("get_coverage", {}, (j) => typeof j === "object" && j !== null);

console.log(allOk ? "ALL CALLS OK" : "SOME CALLS FAILED");
server.kill();
process.exit(allOk ? 0 : 1);
