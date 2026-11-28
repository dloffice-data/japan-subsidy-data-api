#!/usr/bin/env node
/**
 * japan-subsidy-mcp-server — a thin MCP wrapper for the Japan Subsidy Data API.
 *
 * Subscribe on RapidAPI and pass your key via the RAPIDAPI_KEY env var:
 *   https://rapidapi.com/dloffice/api/japan-subsidy-data-api
 *
 * Example MCP client config:
 *   {
 *     "mcpServers": {
 *       "japan-subsidy": {
 *         "command": "npx",
 *         "args": ["-y", "japan-subsidy-mcp-server"],
 *         "env": { "RAPIDAPI_KEY": "your-rapidapi-key" }
 *       }
 *     }
 *   }
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const HOST = "japan-subsidy-data-api.p.rapidapi.com";
const BASE = `https://${HOST}`;
const KEY = process.env.RAPIDAPI_KEY;

if (!KEY) {
  console.error(
    "RAPIDAPI_KEY is not set. Subscribe at https://rapidapi.com/dloffice/api/japan-subsidy-data-api and pass your RapidAPI key via the RAPIDAPI_KEY environment variable."
  );
  process.exit(1);
}

async function api(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { "X-RapidAPI-Key": KEY, "X-RapidAPI-Host": HOST },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Japan Subsidy Data API returned ${res.status}: ${text.slice(0, 300)}`);
  }
  return text;
}

function textResult(text) {
  return { content: [{ type: "text", text }] };
}

const server = new McpServer({ name: "japan-subsidy-mcp-server", version: "1.0.0" });

server.tool(
  "search_subsidies",
  "Search Japanese national & municipal subsidy programs （補助金・助成金）. Filters: keyword q, status (open/upcoming/closed), prefecture_code (2-digit JIS, e.g. '13' = Tokyo), municipality_code, min_amount (yen), deadline range, has_verified_detail.",
  {
    q: z.string().optional().describe("Keyword search / キーワード"),
    status: z.enum(["open", "upcoming", "closed"]).optional(),
    prefecture_code: z.string().optional().describe("2-digit JIS prefecture code, e.g. '13'"),
    municipality_code: z.string().optional(),
    min_amount: z.number().int().optional().describe("Minimum max_amount_yen"),
    deadline_from: z.string().optional().describe("YYYY-MM-DD"),
    deadline_to: z.string().optional().describe("YYYY-MM-DD"),
    has_verified_detail: z.boolean().optional(),
    limit: z.number().int().min(1).max(20).optional(),
    page: z.number().int().min(1).optional(),
  },
  async (args) => textResult(await api("/v1/subsidies", args))
);

server.tool(
  "get_subsidy",
  "Get one subsidy program by id (from search_subsidies results). Includes verified detail, has_expert_review / expert_note_count, and objective risk_flags (pre_start_status: prohibited/conditional/allowed/unknown with pre_start_evidence, first_come_first_served, requires_business_plan; unknown/null = not stated in the source, never 'no restriction').",
  { id: z.string().describe("Program id, e.g. 'discovery:6506:11d1044570535888'") },
  async ({ id }) => textResult(await api(`/v1/subsidies/${encodeURIComponent(id)}`))
);

server.tool(
  "get_coverage",
  "Catalog coverage: totals by status and tier, and field fill rates.",
  {},
  async () => textResult(await api("/v1/coverage"))
);

server.tool(
  "get_changes",
  "Changes feed (PRO plan or above): programs added, removed, or changed between two daily snapshots. since = baseline date, until = target date (default today).",
  {
    since: z.string().optional().describe("Baseline date YYYY-MM-DD"),
    until: z.string().optional().describe("Target date YYYY-MM-DD"),
  },
  async (args) => textResult(await api("/v1/grants/changes", args))
);

await server.connect(new StdioServerTransport());
