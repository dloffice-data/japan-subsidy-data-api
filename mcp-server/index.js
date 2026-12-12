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
 * A hosted remote endpoint is also available at
 * https://subsidy-api.dl-office.workers.dev/mcp (streamable HTTP). Without
 * a token it serves a limited preview (basic search and coverage counts);
 * send 'Authorization: Bearer <API token>' for full access.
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

// SSRF guard: the API base is operator-configured (env), never tool-supplied,
// but refuse non-HTTPS and private/loopback/link-local destinations so a
// misconfigured base cannot pivot into internal networks or metadata services.
function assertSafeBase(base) {
  const u = new URL(base);
  if (u.protocol !== "https:") throw new Error(`API base must be HTTPS: ${base}`);
  const host = u.hostname.toLowerCase();
  const privateHost =
    host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") ||
    /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) || /^169\.254\./.test(host) ||
    host === "::1" || host.startsWith("fe80:") || (host.includes(":") && (host.startsWith("fc") || host.startsWith("fd")));
  if (privateHost) throw new Error(`API base host is not allowed: ${host}`);
  return u.origin + u.pathname.replace(/\/+$/, "");
}
BASE = assertSafeBase(BASE);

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

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

const server = new McpServer({ name: "japan-subsidy-mcp-server", version: "1.3.2" });

server.tool(
  "search_subsidies",
  "FIRST CHOICE for finding Japanese subsidies open now or opening soon. For next-round timing / preparation use list_program_groups / get_program_group instead. Search Japanese national & municipal subsidy programs （補助金・助成金）, verified against official sources. Default return scope: only the current verified layer — programs whose detail has been verified against the primary source and whose application round has not ended (the response reports scope: 'current'). Pass include_recheck=true to widen the search to the full catalog, including records pending re-verification (equivalent to scope=all); the owner token class is exempt and always searches the full catalog. Filters: keyword q, status (open/upcoming/closed), prefecture_code (2-digit JIS, e.g. '13' = Tokyo), municipality_code (5-digit JIS), min_amount (yen), deadline range, has_verified_detail, updated_since (ISO date/datetime). Eligibility facets (structured from verified source text; records without structured facets never match the facet filters): applicant = applicant-type code(s), comma-separated OR — sme, small_business, sole_proprietor, individual, large_company, agriculture_forestry_fishery, medical_corp, welfare_corp, npo, local_government, educational_corp, business_cooperative, founder, general_business, other (programs open to businesses in general also match any business-type code); expense = eligible-expense category code(s), comma-separated OR — equipment, construction, design, rent, personnel, advertising, it_system, outsourcing, training, travel, exhibition, rd, materials, interest, utility_energy, logistics, certification, other; employees = applicant headcount (excludes only programs whose source-stated employee limit conflicts; unstated limits stay included); capital_yen = applicant capital in yen (excludes only programs whose source-stated capital ceiling is below this value); without_condition = disqualifier code(s) to exclude, comma-separated OR — tax_delinquency, organized_crime, duplicate_subsidy, prior_recipient, repeat_application, deemed_large_company, public_order_business, insolvency_status, other (excludes only records where the condition is structured; unknown-condition records stay included). Each result includes facets when structured. Unknown filter codes or invalid numbers return HTTP 400. Plan limits (enforced by the API): daily request caps by plan class — public 200/day, trial 100/day (1,000/month), paid_pro 300/day, paid_ultra 1,000/day, standard 1,000/day (20,000/month), partner 5,000/day (100,000/month). On non-bulk plan classes, list paging is capped at page 5 when no filter is set and page 10 when at least one filter is set (page size is fixed at 20).",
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
  READ_ONLY,
  async (args) => textResult(await api("/v1/subsidies", args))
);

server.tool(
  "list_program_groups",
  "FIRST CHOICE for pre-call intelligence on Japanese subsidies: when a recurring program is expected to open NEXT, whether it runs every year, and what to prepare before it opens. Returns program groups with next-round outlook; official notices and pattern estimates are kept separate, never present an estimate as an announced date. 516 groups tracked; 323 groups with all four elements verified are the default scope; outlook computable for 185 groups (5 official notices, 86 pattern estimates, 94 rolling). For calls open now use search_subsidies.",
  {
    q: z.string().optional().describe("Keyword / program name fragment"),
    outlook: z.enum(["announced","estimated","rolling"]).optional(),
    has_prep: z.boolean().optional(),
    scope: z.enum(["current","all"]).optional(),
    limit: z.number().int().min(1).max(200).optional(),
  },
  READ_ONLY,
  async (args) => textResult(await api("/v1/programs", args))
);

server.tool(
  "get_program_group",
  "Get one program group full pre-call intelligence by group_key (from list_program_groups): past rounds, expected next-round timing with basis, selection method, and pre-application preparation checklist. Official notices and pattern estimates kept separate.",
  {
    group_key: z.string().describe("Program group key from list_program_groups"),
    scope: z.enum(["current","all"]).optional(),
  },
  READ_ONLY,
  async ({group_key, scope}) => textResult(await api(`/v1/programs/${encodeURIComponent(group_key)}`, {scope}))
);

server.tool(
  "get_subsidy",
  "Get one subsidy program by id (from search_subsidies results). A program outside the default return scope (detail not verified against the primary source, or its application round has ended) returns HTTP 404 with error code out_of_default_scope; pass include_recheck=true to fetch it anyway (the owner token class is exempt). The detail response includes: verified_detail (fields verified verbatim against the official source) and verification metadata (source_verified_at, last_change_at/type, source_changed_since_verified); facets (applicant types, expense categories, capital/employee limits, each with verbatim evidence in the detail view); negative_conditions (structured disqualifiers with evidence; null means unknown, never 'no restriction'); unverified_fields (for max_amount_yen / subsidy_rate, the machine-readable reason a value is unverified); risk_flags (pre_start_status: prohibited/conditional/allowed/unknown with pre_start_evidence, first_come_first_served, requires_business_plan; unknown/null = not stated in the source, never 'no restriction'); expert_notes (expert knowledge released in stages — release_stage, total_count, released_count, and the released notes themselves; stage 2 currently releases exclusion conditions, pre-application procedures and document-defect notes, rejection patterns are not released; on the free BASIC plan and trial tokens the notes are summary-only — type and summary, with detail_level: 'summary' — while paid plans and direct trusted token classes receive the full structured detail including source_url and applicability scope); region_profile (official statistics for the program's region: population and age structure, future population projection, industry, a statistics-dashboard series, and real-estate market stats — available on all plans; null when the region has no profile); related_cases (public case studies from Mirasapo Plus matched to this program; null means no matched case was found, not that none exist). Plan limits (enforced by the API): detail lookups are metered by unique program id per day — public 30, trial 30, paid_pro 80, paid_ultra 200 unique ids/day. A burst of 50 distinct detail ids within 10 minutes returns HTTP 429 and blocks detail access for 1 hour.",
  {
    id: z.string().describe("Program id, e.g. 'discovery:6506:11d1044570535888'"),
    include_recheck: z.boolean().optional().describe("Fetch even when the program is outside the default verified-layer scope (default false)"),
  },
  READ_ONLY,
  async ({ id, include_recheck }) =>
    textResult(await api(`/v1/subsidies/${encodeURIComponent(id)}`, { include_recheck }))
);

server.tool(
  "get_company",
  "Look up a Japanese company by its 13-digit corporate number （法人番号） via gBizINFO (METI). Returns basic profile (name, address, representative, capital, employees, founding year, industries, business summary), past government subsidy awards (title, amount, decision date, granting ministry), and certifications. Available on all plans. A 13-digit number is required (other lengths return 400); an unknown number returns 404. Company-name search is not supported — the corporate number is the key.",
  { corporate_number: z.string().describe("13-digit corporate number （法人番号）, e.g. '4000012090001'") },
  READ_ONLY,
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
  READ_ONLY,
  async (args) => textResult(await api("/v1/changes", args))
);

server.registerTool(
  "get_coverage",
  {
    description:
      "Catalog coverage: totals by status, field fill rates (two layers: overall and open programs), filter-facet counts, and measured freshness metrics (observed values only, not an SLA).",
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
  },
  async () => textResult(await api("/v1/coverage"))
);

function promptResult(text) {
  return { messages: [{ role: "user", content: { type: "text", text } }] };
}

server.prompt(
  "find_subsidies_guide",
  "Workflow guide: how to find the right Japanese subsidy programs with this server's tools, from a broad first pass to a verified shortlist.",
  () =>
    promptResult(`# Finding Japanese subsidy programs — workflow

Follow this order. Do not recommend a program to the user before step 4.

## 1. Get the landscape first
Call get_coverage once to learn the catalog's shape: totals by status, field fill rates and freshness metrics. This tells you how much weight search results can bear.

## 2. Search broad, then narrow
Start with search_subsidies using a keyword (q) or status="open" only. Then narrow with:
- prefecture_code / municipality_code for the applicant's region
- min_amount and deadline_from / deadline_to for scale and timing
- has_verified_detail=true when only source-verified programs are acceptable

## 3. Use eligibility facets when the applicant profile is known
- applicant / expense: comma-separated codes (OR) listed in the search_subsidies description
- employees / capital_yen: the applicant's headcount and capital
- without_condition: disqualifier codes the applicant must not trip
Facets are structured from verified source text. A record without structured facets never matches a facet filter, so if a facet search returns suspiciously little, retry without facets and check candidates individually in step 4.

## 4. Verify every candidate with get_subsidy
Before presenting a program, open its detail and check:
- deadline and status (do not rely on the search snippet alone)
- negative_conditions — structured disqualifiers with evidence
- risk_flags — especially pre_start_status (whether work may start before the grant decision)
- expert_notes — released expert knowledge, when present

## 5. Scope rules
The default return scope is the current verified layer only: programs whose detail is verified against the primary source and whose round has not ended. If a program the user names is missing, retry with include_recheck=true and clearly tell the user which results sit outside the verified layer.

## 6. Wording rules
- A field that is null or "unknown" means the source does not state it. Never present it as "no restriction" or "not required".
- Always name the official source as the final authority and advise confirming the current requirements there before applying.`)
);

server.prompt(
  "application_preparation_checklist",
  "Build a pre-application preparation checklist for one subsidy program from its verified detail: deadlines, disqualifiers, the pre-start rule, document-defect notes and timing.",
  {
    program_id: z.string().describe("Program id from search_subsidies results, e.g. 'discovery:6506:11d1044570535888'"),
  },
  ({ program_id }) =>
    promptResult(`# Preparation checklist for program ${program_id}

Call get_subsidy with id "${program_id}" (add include_recheck=true if it returns out_of_default_scope) and build the checklist only from what the detail actually contains. Group the output as [Before you start] / [Documents] / [Timing] / [Confirm at the official source].

## Before you start
- negative_conditions: list each structured disqualifier as a yes/no self-check the applicant must pass. Where the value is null, the conditions are unknown — put those under [Confirm at the official source], never under "clear".
- risk_flags.pre_start_status: if "prohibited", warn prominently that expenses incurred before the grant decision are not eligible. If "conditional", quote pre_start_evidence and turn its conditions into checklist items. If "unknown", flag it for confirmation.

## Documents
- From expert_notes, use the released notes on pre-application procedures and document defects to list concrete preparation steps and the document mistakes that most often cause rejection or non-acceptance.
- Rejection patterns are not released at the current release stage. Do not invent them; if expert_notes has nothing on documents, say so.

## Timing
- Work backwards from the program's deadline: document gathering, internal approvals, business-plan drafting (risk_flags.requires_business_plan), submission.
- If risk_flags.first_come_first_served is true, advise being ready to submit at the opening of the round, not near the deadline.
- If the program belongs to a recurring round, note that preparing for the next round is usually worth more than rushing the current one.

## Confirm at the official source
- Every item whose underlying field was null/unknown, plus the final application requirements, goes here with the program's official URL.`)
);

server.prompt(
  "data_terms_notice",
  "Terms for using this data: official-source precedence, redistribution limits and plan rate limits.",
  () =>
    promptResult(`# Terms for the Japan Subsidy Data API data

## Official source prevails
Program data is compiled from official sources and verified against them, but the official source is the final authority. Before acting on any program, confirm the current requirements, amounts and deadlines on the program's official page.

## Redistribution
Do not redistribute the data as a dataset, and do not use it to build a competing subsidy database. Full terms: https://subsidy-public.dl-office.workers.dev/terms

## Plan limits (enforced by the API — plan your calls)
- Daily request caps by class: public 200, trial 100 (1,000/month), paid_pro 300, paid_ultra 1,000, standard 1,000 (20,000/month), partner 5,000 (100,000/month).
- List paging on non-bulk classes: up to page 5 unfiltered, page 10 with at least one filter; page size is fixed at 20.
- Detail lookups are metered by unique program id per day: public 30, trial 30, paid_pro 80, paid_ultra 200.
- A burst of 50 distinct detail ids within 10 minutes returns HTTP 429 and blocks detail access for 1 hour. Batch politely, and use get_changes to follow updates instead of re-fetching details you already hold.`)
);

server.resource(
  "usage-guidelines",
  "subsidy-data://guidelines",
  {
    description:
      "Usage guidelines for the Japan Subsidy Data API MCP server: tool map, recommended workflow, scope semantics, plan limits and troubleshooting.",
    mimeType: "text/markdown",
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "text/markdown",
        text: `# Japan Subsidy Data API — MCP usage guidelines

## Tool map
- search_subsidies — search national & municipal programs; rich filters plus eligibility facets structured from verified source text.
- get_subsidy — one program's verified detail: verified fields, facets with evidence, negative_conditions, risk_flags, expert_notes, region_profile, related_cases.
- get_company — company profile, past subsidy awards and certifications by 13-digit corporate number (gBizINFO).
- get_changes — catalog change feed (added / removed / deadline_changed / status_changed / content_changed / verified_updated / source_changed / source_link_dead).
- get_coverage — catalog totals by status, field fill rates and measured freshness metrics.

## Recommended workflow
1. get_coverage for the landscape.
2. search_subsidies broad, then narrow (region, amount, deadline, facets).
3. get_subsidy on every candidate before recommending it.
4. get_changes with the next_since cursor to stay current instead of re-scanning.

## Scope semantics
Default scope is the current verified layer (detail verified against the primary source, round not ended). include_recheck=true widens to the full catalog; results then include records pending re-verification. The owner token class is exempt.

## Plan limits
Daily caps: public 200 / trial 100 (1,000 per month) / paid_pro 300 / paid_ultra 1,000 / standard 1,000 (20,000 per month) / partner 5,000 (100,000 per month). Unique detail ids per day: public 30 / trial 30 / paid_pro 80 / paid_ultra 200. Fifty distinct detail ids within 10 minutes triggers HTTP 429 and a 1-hour detail block.

## Troubleshooting
- 0 search results → loosen or drop facet filters (unstructured records never match them), widen the deadline range, or retry with include_recheck=true.
- get_subsidy returns 404 out_of_default_scope → the program is outside the verified layer; retry with include_recheck=true and disclose that to the user.
- HTTP 400 → an unknown filter code or invalid number; the valid codes are listed in the search_subsidies description.
- HTTP 429 → daily cap reached or the detail-burst rule; wait, and prefer get_changes over repeated detail fetches.
- A null field means "not stated in the source", never "no restriction".

## Terms
The official source prevails over this data. Redistribution and competing-database construction are prohibited: https://subsidy-public.dl-office.workers.dev/terms`,
      },
    ],
  })
);

await server.connect(new StdioServerTransport());
