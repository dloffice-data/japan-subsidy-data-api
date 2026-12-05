#!/usr/bin/env node
/**
 * japan-subsidy-mcp-server — a thin MCP wrapper for the Japan Subsidy Data API.
 *
 * Auth (either one):
 *   - RapidAPI: subscribe at https://rapidapi.com/dloffice/api/japan-subsidy-data-api
 *     and pass your key via the RAPIDAPI_KEY env var.
 *   - Direct API token: pass SUBSIDY_API_TOKEN (Bearer token for
 *     https://subsidy-api.dl-office.workers.dev). SUBSIDY_API_BASE overrides
 *     the direct API base URL. SUBSIDY_API_TOKEN takes precedence when both
 *     are set.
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

const DIRECT_BASE = (process.env.SUBSIDY_API_BASE || "https://subsidy-api.dl-office.workers.dev").replace(/\/+$/, "");
const DIRECT_TOKEN = process.env.SUBSIDY_API_TOKEN;
const RAPID_HOST = "japan-subsidy-data-api.p.rapidapi.com";
const RAPID_KEY = process.env.RAPIDAPI_KEY;

let BASE, HEADERS;
if (DIRECT_TOKEN) {
  BASE = DIRECT_BASE;
  HEADERS = { Authorization: `Bearer ${DIRECT_TOKEN}` };
} else if (RAPID_KEY) {
  BASE = `https://${RAPID_HOST}`;
  HEADERS = { "X-RapidAPI-Key": RAPID_KEY, "X-RapidAPI-Host": RAPID_HOST };
} else {
  console.error(
    "No API credential is set. Set RAPIDAPI_KEY (subscribe at https://rapidapi.com/dloffice/api/japan-subsidy-data-api) or SUBSIDY_API_TOKEN (direct API Bearer token)."
  );
  process.exit(1);
}

async function api(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, { headers: HEADERS });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Japan Subsidy Data API returned ${res.status}: ${text.slice(0, 300)}`);
  }
  return text;
}

function textResult(text) {
  return { content: [{ type: "text", text }] };
}

const server = new McpServer({ name: "japan-subsidy-mcp-server", version: "1.1.0" });

server.tool(
  "search_subsidies",
  "Search Japanese national & municipal subsidy programs （補助金・助成金）, verified against official sources. Default return scope: only the current verified layer — programs whose detail has been verified against the primary source and whose application round has not ended (the response reports scope: 'current'). Pass include_recheck=true to widen the search to the full catalog, including records pending re-verification (equivalent to scope=all); the owner token class is exempt and always searches the full catalog. Filters: keyword q, status (open/upcoming/closed), prefecture_code (2-digit JIS, e.g. '13' = Tokyo), municipality_code (5-digit JIS), min_amount (yen), deadline range, has_verified_detail, updated_since (ISO date/datetime). Eligibility facets (structured from verified source text; records without structured facets never match the facet filters): applicant = applicant-type code(s), comma-separated OR — sme, small_business, sole_proprietor, individual, large_company, agriculture_forestry_fishery, medical_corp, welfare_corp, npo, local_government, educational_corp, business_cooperative, founder, general_business, other (programs open to businesses in general also match any business-type code); expense = eligible-expense category code(s), comma-separated OR — equipment, construction, design, rent, personnel, advertising, it_system, outsourcing, training, travel, exhibition, rd, materials, interest, utility_energy, logistics, certification, other; employees = applicant headcount (excludes only programs whose source-stated employee limit conflicts; unstated limits stay included); capital_yen = applicant capital in yen (excludes only programs whose source-stated capital ceiling is below this value); without_condition = disqualifier code(s) to exclude, comma-separated OR — tax_delinquency, organized_crime, duplicate_subsidy, prior_recipient, repeat_application, deemed_large_company, public_order_business, insolvency_status, other (excludes only records where the condition is structured; unknown-condition records stay included). Each result includes facets when structured. Unknown filter codes or invalid numbers return HTTP 400. Plan limits (enforced by the API): daily request caps by plan class — public 200/day, trial 100/day (1,000/month), paid_pro 300/day, paid_ultra 1,000/day, standard 1,000/day (20,000/month), partner 5,000/day (100,000/month). On non-bulk plan classes, list paging is capped at page 5 when no filter is set and page 10 when at least one filter is set (page size is fixed at 20).",
  {
    q: z.string().optional().describe("Keyword search / キーワード"),
    status: z.enum(["open", "upcoming", "closed"]).optional(),
    prefecture_code: z.string().optional().describe("2-digit JIS prefecture code, e.g. '13'"),
    municipality_code: z.string().optional().describe("5-digit JIS municipality code, e.g. '13101'"),
    min_amount: z.number().int().optional().describe("Minimum max_amount_yen"),
    deadline_from: z.string().optional().describe("YYYY-MM-DD"),
    deadline_to: z.string().optional().describe("YYYY-MM-DD"),
    has_verified_detail: z.boolean().optional(),
    include_recheck: z.boolean().optional().describe("Widen the return scope to the full catalog, including records outside the current verified layer (default false)"),
    updated_since: z.string().optional().describe("Only programs updated at/after this ISO date or datetime"),
    applicant: z.string().optional().describe("Applicant-type code(s), comma-separated (OR). See tool description for codes."),
    expense: z.string().optional().describe("Eligible-expense category code(s), comma-separated (OR). See tool description for codes."),
    employees: z.number().int().optional().describe("Applicant headcount; excludes only conflicting stated limits"),
    capital_yen: z.number().int().optional().describe("Applicant capital in yen; excludes only programs with a stated ceiling below this"),
    without_condition: z.string().optional().describe("Disqualifier code(s) to exclude, comma-separated (OR). See tool description for codes."),
    limit: z.number().int().min(1).max(20).optional(),
    page: z.number().int().min(1).optional(),
  },
  async (args) => textResult(await api("/v1/subsidies", args))
);

server.tool(
  "get_subsidy",
  "Get one subsidy program by id (from search_subsidies results). A program outside the default return scope (detail not verified against the primary source, or its application round has ended) returns HTTP 404 with error code out_of_default_scope; pass include_recheck=true to fetch it anyway (the owner token class is exempt). The detail response includes: verified_detail (fields verified verbatim against the official source) and verification metadata (source_verified_at, last_change_at/type, source_changed_since_verified); facets (applicant types, expense categories, capital/employee limits, each with verbatim evidence in the detail view); negative_conditions (structured disqualifiers with evidence; null means unknown, never 'no restriction'); unverified_fields (for max_amount_yen / subsidy_rate, the machine-readable reason a value is unverified); risk_flags (pre_start_status: prohibited/conditional/allowed/unknown with pre_start_evidence, first_come_first_served, requires_business_plan; unknown/null = not stated in the source, never 'no restriction'); expert_notes (expert knowledge released in stages — release_stage, total_count, released_count, and the released notes themselves; stage 2 currently releases exclusion conditions, pre-application procedures and document-defect notes, rejection patterns are not released; on the free BASIC plan and trial tokens the notes are summary-only — type and summary, with detail_level: 'summary' — while paid plans and direct trusted token classes receive the full structured detail including source_url and applicability scope); region_profile (official statistics for the program's region: population and age structure, future population projection, industry, a statistics-dashboard series, and real-estate market stats — available on all plans; null when the region has no profile); related_cases (public case studies from Mirasapo Plus matched to this program; null means no matched case was found, not that none exist). Plan limits (enforced by the API): detail lookups are metered by unique program id per day — public 30, trial 30, paid_pro 80, paid_ultra 200 unique ids/day. A burst of 50 distinct detail ids within 10 minutes returns HTTP 429 and blocks detail access for 1 hour.",
  {
    id: z.string().describe("Program id, e.g. 'discovery:6506:11d1044570535888'"),
    include_recheck: z.boolean().optional().describe("Fetch even when the program is outside the default verified-layer scope (default false)"),
  },
  async ({ id, include_recheck }) =>
    textResult(await api(`/v1/subsidies/${encodeURIComponent(id)}`, { include_recheck }))
);

server.tool(
  "get_company",
  "Look up a Japanese company by its 13-digit corporate number （法人番号） via gBizINFO (METI). Returns basic profile (name, address, representative, capital, employees, founding year, industries, business summary), past government subsidy awards (title, amount, decision date, granting ministry), and certifications. Available on all plans. A 13-digit number is required (other lengths return 400); an unknown number returns 404. Company-name search is not supported — the corporate number is the key.",
  { corporate_number: z.string().describe("13-digit corporate number （法人番号）, e.g. '4000012090001'") },
  async ({ corporate_number }) => textResult(await api(`/v1/companies/${encodeURIComponent(corporate_number)}`))
);

server.tool(
  "get_changes",
  "Change feed for the subsidy catalog: events detected between snapshots. Event types (filter with type, comma-separated OR): added, removed, deadline_changed, status_changed, content_changed, verified_updated, source_changed, source_link_dead. since/until bound the detection window (ISO date or datetime; event_at is when the change was detected, not when it occurred). Paginate with page/limit, or follow the next_since cursor in the response for a continuous feed. Feed depth by plan class: paid_ultra receives full event detail for the most recent 31 days; public, trial and paid_pro receive counts only (summary_only: true, no event rows); owner, partner and standard classes are unlimited. A since value older than the class window is clamped, and the response then reports window_clamped and earliest_since.",
  {
    since: z.string().optional().describe("Window start, ISO date or datetime"),
    until: z.string().optional().describe("Window end, ISO date or datetime (default: now)"),
    type: z.string().optional().describe("Event type code(s), comma-separated (OR)"),
    limit: z.number().int().min(1).max(20).optional(),
    page: z.number().int().min(1).optional(),
  },
  async (args) => textResult(await api("/v1/changes", args))
);

server.tool(
  "get_coverage",
  "Catalog coverage: totals by status, field fill rates (two layers: overall and open programs), filter-facet counts, and measured freshness metrics (observed values only, not an SLA).",
  {},
  async () => textResult(await api("/v1/coverage"))
);

await server.connect(new StdioServerTransport());
