[English](./README.md) | [日本語](./README.ja.md)

# Japan Subsidy Data API

**10,800+ Japanese national & municipal subsidy programs — 1,300 currently open — updated daily.**

Subsidy information in Japan is scattered across the national government (including jGrants) and more than 1,700 municipalities, published as web pages and PDF guideline documents in no common format. This API collects it daily from official sources and normalizes it into one schema with JIS region codes, so you can search programs and pull daily changes instead of scraping hundreds of official sites yourself.

- **Subscribe on RapidAPI:** https://rapidapi.com/dloffice/api/japan-subsidy-data-api
- **OpenAPI spec:** [openapi.yaml](./openapi.yaml) / [openapi.json](./openapi.json)
- **Real response samples:** [samples/](./samples/)

## How it works

1. Daily automated collection from jGrants and municipal official websites.
2. Normalization into one schema (JIS X 0401 prefecture / municipality codes, deadlines, amounts).
3. Change detection against the previous day's snapshot, and every record carries its official source URL.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v1/subsidies` | Search & filter programs |
| GET | `/v1/subsidies/{id}` | Program detail |
| GET | `/v1/coverage` | Catalog coverage & fill rates |
| GET | `/v1/grants/changes` | Daily diff feed: added / removed / changed (PRO plan) |
| GET | `/v1/openapi.json` | This API's OpenAPI spec |

### Search filters

`q` (keyword), `status` (`open` / `upcoming` / `closed`), `prefecture_code` (JIS X 0401, e.g. `13` = Tokyo), `municipality_code`, `min_amount`, `deadline_from`, `deadline_to`, `has_verified_detail`, `updated_since`, `limit` (max 20), `page`.

### Detail extras

- `has_expert_review` / `expert_note_count` — whether separate practical review notes exist for the program, and how many. **Only the count is returned; the notes themselves are never returned by this API** (they are available on a custom basis — see Terms).
- `risk_flags` — objective, source-derived flags: `pre_start_status` (four-valued: `prohibited` / `conditional` = a prior filing such as a pre-start notification can make pre-decision work eligible / `allowed` / `unknown`) with `pre_start_evidence` quoting the source passage, `first_come_first_served`, `requires_business_plan`. `unknown` / `null` means the source does not state it — never guessed, and never to be read as "no restriction".

## Example response

`GET /v1/subsidies/{id}` (trimmed; full captures in [samples/](./samples/)):

```json
{
  "id": "discovery:1770:3a45877637d050df",
  "title": "包装資材等転換支援補助金",
  "organizer": "旭川市（産業振興課）",
  "area": { "prefecture_code": "01", "municipality_code": "01204", "area_text": "旭川市（市内）" },
  "max_amount_yen": 1500000,
  "subsidy_rate_text": "補助対象経費の4分の3以内",
  "deadline": { "date": "2026-11-30", "status_label": "公募中" },
  "status": "open",
  "verification_status": "verified",
  "has_expert_review": true,
  "expert_note_count": 1,
  "provenance": {
    "official_url": "https://www.city.asahikawa.hokkaido.jp/500/542/54501/545/d084416.html",
    "source_type": "municipal_scrape"
  },
  "risk_flags": {
    "pre_start_status": "conditional",
    "pre_start_evidence": "補助対象期間（令和8年4月1日から12月31日まで）内であれば、既に発注、契約、納品又は支払を行っている経費も確認書類の提出により対象となる旨の記載あり（事前着手届出の記載はなし）",
    "first_come_first_served": true,
    "requires_business_plan": true
  }
}
```

## Quickstart

Subscribe on RapidAPI (free BASIC plan available), then call the gateway with your RapidAPI key:

```bash
export RAPIDAPI_KEY="your-rapidapi-key"

curl -s "https://japan-subsidy-data-api.p.rapidapi.com/v1/subsidies?status=open&prefecture_code=13&limit=5" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: japan-subsidy-data-api.p.rapidapi.com"
```

More copy-paste examples: [examples/curl.sh](./examples/curl.sh) · [examples/python.py](./examples/python.py) · [examples/typescript.ts](./examples/typescript.ts)

Real responses captured from the production API: [samples/search.json](./samples/search.json) · [samples/detail.json](./samples/detail.json) · [samples/coverage.json](./samples/coverage.json)

## MCP server

A thin MCP (Model Context Protocol) server wraps this API so AI agents can search Japanese subsidies directly. The RapidAPI key is passed via environment variable — nothing is hardcoded.

```json
{
  "mcpServers": {
    "japan-subsidy": {
      "command": "npx",
      "args": ["-y", "japan-subsidy-mcp-server"],
      "env": { "RAPIDAPI_KEY": "your-rapidapi-key" }
    }
  }
}
```

Tools: `search_subsidies`, `get_subsidy`, `get_coverage`, `get_changes`. Source: [mcp-server/](./mcp-server/).

Once connected, you can ask things like:

- 「東京都で今月締切のIT関連の補助金を、事前着手NGかどうかも含めて教えて」
  ("Find IT-related subsidies in Tokyo that close this month, and for each one tell me whether starting work before the grant decision is prohibited.")
- "Which subsidy programs were added or changed since yesterday?"

## Plans

| Plan | Price | Requests |
|---|---|---|
| BASIC | $0 / month | 100 / month |
| PRO | $9 / month | 3,000 / month, incl. the changes feed |
| ULTRA | $29 / month | 20,000 / month |

## Terms

Using the data inside your own applications, internal systems, and AI agents — including searching, displaying it to your users, and temporary caching for those purposes — is welcome. Reselling or redistributing the dataset itself, in whole or in substantial part, is not permitted. Per-program practical guidance and application kits are available on a custom basis for businesses and professionals (contact via the RapidAPI listing page).

## Data quality

- `verification_status` — `verified` (detail checked against the primary source and passed review) or `catalog_only` (basic catalog data only). In the `verification` block, `verified_at` is the date the detail was checked (always `null` for catalog-only records — never backfilled from patrol dates) and `status_checked_at` is the date the catalog pipeline last checked the record's URL liveness and status.
- `null` / `unknown` values mean "unverified, or not stated in the source". Never interpret them as "no restriction" or "permitted" — always confirm at `official_url`.
- For production and AI-agent use, prefer records with `status = open` and `verification_status = verified`.
- Coverage is measured, not estimated: for open programs, prefecture codes are assigned to nearly all non-nationwide programs (nationwide programs carry `prefecture_code: null` by design). Live figures are always available from `GET /v1/coverage` — example (captured 2026-11-28):

```json
{
  "generated_at": "2026-11-28T18:17:39+09:00",
  "total": 10767,
  "by_status": { "open": 1267, "upcoming": 4786, "closed": 4714 },
  "fill_rates_open": {
    "verified_detail": { "filled": 799, "total": 1267, "rate": 0.6306 },
    "prefecture_code_non_nationwide": { "filled": 1112, "total": 1138, "rate": 0.9772 },
    "organizer": { "filled": 1025, "total": 1267, "rate": 0.809 },
    "max_amount_yen": { "filled": 826, "total": 1267, "rate": 0.6519 },
    "subsidy_rate_text": { "filled": 474, "total": 1267, "rate": 0.3741 }
  }
}
```

- Quality audits: a stratified sample of records is checked against source texts monthly; derivation-logic fixes are always followed by a full re-derivation and a review of every changed record. Last audit: **2026-11-28** (50 records; conditional-filing false positives, two missed prohibitions and one overstated "allowed" found and fixed; the pre-start flag was redesigned as a four-valued status with source evidence, and the audit cases are kept as golden regression tests). The live summary is also returned by `GET /v1/coverage` under `quality`.

## Known limitations

- Nationwide programs have `prefecture_code: null` by design (they are not tied to one prefecture).
- `risk_flags` are `null` / `unknown` whenever the official guideline does not state the rule explicitly. They are never inferred.
- Some guideline documents are PDFs or scanned images where automated extraction can miss details; amounts and rates are `null` when not stated in a machine-readable form. The `official_url` is always the authoritative source.

## Data sources, disclaimers & removal requests

This dataset is mechanically extracted and structured from publicly available primary sources. The original source of each record is attributed to its `organizer` and `official_url`. `risk_flags` are reference indicators automatically extracted from official guideline texts; always confirm start-of-work eligibility and all requirements in the latest official guidelines at `official_url` before acting. This service does not provide application document preparation, drafting, correction, or filing agency services, including services reserved under Japan's Certified Administrative Procedures Legal Specialist Act and Certified Social Insurance and Labor Consultant Act (the latter covering employment-related grants and subsidies, which are likewise outside the scope of support).

**Removal requests:** Rights holders and issuing municipalities may at any time request exclusion of a program or cessation of collection. Contact dL-office at **takk@muse.ai** and the relevant data will be promptly excluded, in principle within 3 business days.

## License

Sample code and the MCP server in this repository are MIT-licensed. API data is provided under the RapidAPI listing terms above.
