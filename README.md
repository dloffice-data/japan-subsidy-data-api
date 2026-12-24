[English](./README.md) | [日本語](./README.ja.md)

# Japan Subsidy Data API

[![Canopii Trust Score](https://index.canopii.dev/api/badge/io.github.dloffice-data/japan-subsidy-mcp-server)](https://index.canopii.dev/server/io.github.dloffice-data/japan-subsidy-mcp-server) [![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/dloffice-data/japan-subsidy-data-api)

**14,000+ Japanese national & municipal subsidy programs (14,287 catalogued, 2,494 open as of 2026-12-21) — updated daily.**

Subsidy information in Japan is scattered across the national government (including jGrants) and more than 1,700 municipalities, published as web pages and PDF guideline documents in no common format. This API collects it daily from official sources and normalizes it into one schema with JIS region codes, so you can search programs and pull daily changes instead of scraping hundreds of official sites yourself.

- **Start free (BASIC, 100 requests/month, no card or email):** https://subsidy-api.dl-office.workers.dev/go/free?src=github_readme — instant token issuance
- **Pre-call intelligence:** 516 recurring program groups tracked, 323 with full Stage 2 coverage (organizer, typical call timing, selection method, preparation items; parent groups excluded to avoid double counting), next-round outlook computable for 185 groups (5 official notices, 86 pattern estimates, 94 rolling); remote MCP exposes all 12 tools
- **Also on RapidAPI:** https://rapidapi.com/dloffice-data/api/japan-subsidy-data-api
- **OpenAPI spec:** [openapi.yaml](./openapi.yaml) / [openapi.json](./openapi.json)
- **Real response samples:** [samples/](./samples/)

> **vs. the official J-Grants MCP server:** Japan's Digital Agency publishes a free official MCP server for jGrants, which you install and run locally and which covers programs listed on jGrants. This API is a remote MCP server (Streamable HTTP, no install) covering 14,287 national and municipal programs, grouped into 516 recurring program groups with next-round outlook (computable for 185 groups) and pre-call preparation items, plus structured digests of 233 guideline documents across 105 programs.
>
> ```bash
> claude mcp add --transport http japan-subsidy https://subsidy-api.dl-office.workers.dev/mcp
> ```

## Why not just ask an LLM? A measured example

"When is the next round of the Small Business Sustainability Subsidy （小規模事業者持続化補助金）, and what should we prepare now?" Web search or a bare LLM tends to answer this kind of question in generalities — "usually around spring", "start drafting your business plan". The same question through this MCP returns structured data with its basis attached (below: actual responses from the remote MCP on 2026-12-13; data as of 2026-12-12).

| Question | Where generalities stop | What this MCP actually returns |
|---|---|---|
| When is the next round? | "Around spring, as usual" | Sustainability Subsidy (general frame): expected **Dec 2026 – Feb 2027**, explicitly labeled `pattern_estimate` with `official_notice: null` — no official announcement yet |
| Basis for the estimate | Not shown | Computed from the start months of the past **33 rounds** (2020-04 to 2026-11) and a median interval of **2 months** — the basis is part of the response |
| What to prepare now | "Write a business plan" | Get a G-Biz ID Prime/Member account (takes **several weeks**; provisional accounts not accepted), enter the management and subsidy project plans in the e-application system, request the business support plan (Form 4) from the local chamber of commerce — each with a quote from the official guidelines |
| When an official notice exists | Blended with estimates | E.g. the Global South co-creation subsidy returns an official start date of **2026-12-14** (with the jGrants source URL) in a separate field from its pattern-estimate range |
| When the basis is insufficient | A plausible guess | `not_computable` with a reason instead of a guess. E.g. the tourism labor-saving investment subsidy: only 1 confirmed past round, so no estimate |

The same applies to manufacturing capex: for the large-scale growth investment subsidy for labor-saving （省力化等の大規模成長投資補助金）, the response gives the next-round outlook (Oct–Dec 2026, estimate, from 10 past rounds with a 4-month median interval) plus preparation items that cannot wait until the call opens — bank confirmation letters require internal bank approval, so consultation must start 1–2 months before the call; a G-Biz ID Prime by post takes up to a month and late acquisition is never grounds for a deadline extension — each with its source quote.

## How it works

1. Daily automated collection from jGrants and municipal official websites.
2. Normalization into one schema (JIS X 0401 prefecture / municipality codes, deadlines, amounts).
3. Change detection against the previous day's snapshot, and every record carries its official source URL.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v1/subsidies` | Search & filter programs |
| GET | `/v1/subsidies/{id}` | Program detail |
| GET | `/v1/companies/{corporate_number}` | Company lookup by corporate number: basic info, past subsidy awards, certifications (via gBizINFO) |
| GET | `/v1/changes` | Change feed: 8 event types (added / removed / deadline_changed / status_changed / content_changed / verified_updated / source_changed / source_link_dead), cursor pagination |
| GET | `/v1/grants/changes` | Legacy daily diff feed: added / removed / changed (PRO plan) |
| GET | `/v1/programs` | Program groups with next-round outlook — official notices and pattern-based estimates, kept strictly separate |
| GET | `/v1/programs/{group_key}` | Program group detail, incl. the pre-application preparation checklist |
| GET | `/v1/coverage` | Catalog coverage & fill rates |
| GET | `/v1/openapi.json` | This API's OpenAPI spec |

### Search filters

`q` (keyword), `status` (`open` / `upcoming` / `closed`), `prefecture_code` (JIS X 0401, e.g. `13` = Tokyo), `municipality_code`, `min_amount`, `deadline_from`, `deadline_to`, `has_verified_detail`, `applicant` (applicant-type codes, OR), `expense` (expense-category codes, OR), `employees`, `capital_yen`, `without_condition` (exclusion-condition codes, OR), `updated_since`, `limit` (max 20), `page`.

**Default return scope:** search and detail responses cover only the current verified layer by default — programs whose detail has been verified against the primary source and whose application round has not ended, and program groups (`/v1/programs`) that reached Stage 2. Pass `scope=all` (or `include_recheck=true`) to widen to the full catalog; records outside the layer otherwise return 404 (`out_of_default_scope`) on detail endpoints. The owner token class is exempt.

### Detail extras

- `expert_notes` — practical review notes (what makes an application fail, procedures to complete before applying, common document defects), released in stages. Currently released (stage 2): exclusion conditions, pre-application procedures and document defects; rejection patterns are not yet released. Each released note carries its source URL and last-verified date. For programs whose application round is still current, only the count is returned (`has_expert_review` / `expert_note_count`). On the free BASIC plan and trial tokens the notes are summary-only (type and summary; `detail_level: "summary"`); the full structured detail is returned on paid plans and direct trusted token classes.
- `negative_conditions` — structured exclusion conditions (9 codes, e.g. deemed large company, tax delinquency, duplicate subsidies) with the source wording as evidence. `null` means "not stated in the source", never "no restriction". Fields that could not be confirmed are listed in `unverified_fields` with machine-readable reasons.
- `risk_flags` — objective, source-derived flags: `pre_start_status` (four-valued: `prohibited` / `conditional` = a prior filing such as a pre-start notification can make pre-decision work eligible / `allowed` / `unknown`) with `pre_start_evidence` quoting the source passage, `first_come_first_served`, `requires_business_plan`. `unknown` / `null` means the source does not state it — never guessed, and never to be read as "no restriction".
- `region_profile` — population, population projection to 2050, and industry structure for the program's target area (built from e-Stat 2020 Census / 2021 Economic Census and IPSS regional population projections; sources and the e-Stat credit line are in `region_profile.sources`). **Available on all plans, including the free BASIC plan.**

## Example response

`GET /v1/subsidies/{id}` (trimmed; full captures in [samples/](./samples/)):

```json
{
  "id": "discovery:6506:11d1044570535888",
  "title": "伊万里市中小企業DX・GX(デジタル・グリーントランスフォーメーション)支援事業費補助金",
  "organizer": "伊万里市（総合政策部 企業誘致・商工振興課）",
  "area": { "prefecture_code": "41", "municipality_code": "41205", "area_text": "伊万里市（市内に店舗・事業所）" },
  "max_amount_yen": 500000,
  "subsidy_rate_text": "補助対象経費の3分の2以内",
  "deadline": { "date": "2026-11-30", "status_label": "公募中" },
  "status": "open",
  "verification_status": "verified",
  "has_expert_review": true,
  "expert_note_count": 1,
  "provenance": {
    "official_url": "https://www.city.imari.lg.jp/26288.htm",
    "source_type": "municipal_scrape"
  },
  "risk_flags": {
    "pre_start_status": "allowed",
    "pre_start_evidence": "交付決定前の着手・支払も対象（令和8年4月1日から令和9年1月31日までに契約・発注・支払が完了した経費を対象とする）。",
    "first_come_first_served": null,
    "requires_business_plan": true
  }
}
```

## Demo: an AI agent using this API

A worked example captured from the production API on 2026-12-02 (walkthrough in Japanese; every value below is a real response).

> これは 2026-12-02 に本番API（https://subsidy-api.dl-office.workers.dev）を実際に叩いて得た応答をもとに構成した実演です。制度名・金額・締切・件数はすべて実応答の値で、JSON は表示用に抜粋・整形しています（全文の取得結果は作成元の証跡ファイルに保存）。
> 実演は REST API で行いました。MCP ツール（`search_subsidies`／`get_subsidy`）は同じエンドポイントに対応します（MCP パッケージは公開準備中）。

## シナリオ

ユーザー（AIエージェントへの依頼）:

> 長野県茅野市で、製造業の中小企業が今使える補助金を教えて。対象外になる条件と、申請の前にやっておくべき手続きもあわせて知りたい。

---

## Step 1: 検索 — 「製造 × 中小企業 × 公募中 × 照合済み詳細あり」

```
GET /v1/subsidies?status=open&has_verified_detail=true&applicant=sme&q=製造&limit=5
```

応答（抜粋）:

```json
{
"total": 23,
"count": 5,
"subsidies": [
{ "id": "jgrants:195:226a60ace5274b92",
"title": "令和8年度排出削減が困難な産業におけるエネルギー・製造プロセス転換支援事業(事業I/鉄鋼)",
"subsidy_rate_text": "原則1/3以内", "deadline": { "date": "2026-12-11", "status_label": "公募中"}},
{ "id": "jgrants:70:c625eda9fd20aafb",
"title": "製造業等労務環境改善・競争力強化促進補助金",
"organizer": "茅野市（産業経済部 商工課 工業・産業振興係）",
"max_amount_yen": 550000, "deadline": { "date": "2027-02-28", "status_label": "公募中"}},
{ "id": "jgrants:219:eb85387988af1605",
"title": "GX地域共創補助金2026", "max_amount_yen": 25000000000,
"subsidy_rate_text": "最大1/2（大企業の場合は最大1/3）", "deadline": { "date": "2026-12-14", "status_label": "公募中"}}
]
}
```

エージェントの読み：全国対象の大型制度が並ぶ中で、依頼の地域（茅野市）に一致する市制度が1件ヒット。次にその詳細を引く。

## Step 2: 詳細 — 対象外条件は「根拠つき」で返る

```
GET /v1/subsidies/jgrants:70:c625eda9fd20aafb
```

応答（抜粋）:

```json
{
"title": "製造業等労務環境改善・競争力強化促進補助金",
"max_amount_yen": 550000,
"deadline": { "date": "2027-02-28", "status_label": "公募中"},
"verification_status": "verified",
"negative_conditions": {
"conditions": ["deemed_large_company"],
"status": "structured",
"evidence": { "deemed_large_company": "みなし大企業"}
},
"verified_detail": {
"target_text": "300名以下",
"deep": { "items": [
{ "label": "対象者", "value": "市内に主たる事業所を有する中小企業者；製造業、情報サービス業、一部の専門・技術サービス業（製造業に関するデザイン業、機械設計業）；みなし大企業は除く"},
{ "label": "対象外条件", "value": "みなし大企業；リースの利用；過去に本補助金を受けた設備等の取り換え"}
]}
},
"region_profile": {
"name": "長野県茅野市", "jis_code": "20214",
"population": { "total": 56400, "census_year": 2020},
"real_estate_market": { "latest_quarter": { "quarter": "2026Q2", "transaction_count": 17, "median_unit_price_yen": 15833}}
},
"related_cases": { "cases": [
{ "title": "株式会社エスケー精工", "prefecture": "長野県", "industry": "製造業",
"summary": "地元採用を中心に行い、若者や子育て世代の女性、高齢者、障がい者など、労働意欲のある幅広い人材を育成。…設備投資の補助金獲得などに際しては外部機関の支援を積極的に活用。…"}
]}
}
```

エージェントの読み：
- 対象外条件はコード（`deemed_large_company`）だけでなく、**原典の文言（evidence）つき**で返る。「みなし大企業は除く」「リース利用は対象外」「過去に受けた設備の取り換えは対象外」まで詳細側で確認できる。
- 地域プロフィール（人口 56,400人＝2020年国勢調査、不動産取引の中央値単価など）と、同じ長野県・製造業の活用事例（ミラサポplus 由来）まで1回の呼び出しで揃う。

## Step 3: 事前着手の可否 — 「発注してからでは遅い」制度を機械可読に

同じ検索結果にあった大型制度で、着手タイミングの制約を確認する。

```
GET /v1/subsidies/jgrants:219:eb85387988af1605 （GX地域共創補助金2026）
```

応答（抜粋）:

```json
{
"title": "GX地域共創補助金2026",
"max_amount_yen": 25000000000,
"deadline": { "date": "2026-12-14", "status_label": "公募中"},
"risk_flags": {
"pre_start_status": "prohibited",
"pre_start_evidence": "原則として交付決定後に事業開始（契約・発注）が可能となり、交付決定日より前に発注、購入、契約等を実施した経費は原則補助対象とならない。"
},
"negative_conditions": { "conditions": ["other"], "evidence": { "other": "代理申請不可"}}
}
```

エージェントの読み：`pre_start_status` は4値（prohibited／conditional／allowed／unknown）で返り、判定の根拠文がそのまま付く。「交付決定前の発注は対象外」が、要領を読まなくても機械的に判定できる。unknown の場合は「未確認」であって「制限なし」ではない、という扱いが API の仕様として明記されている。

## Step 4: 知見（expert_notes）— 終了した公募回からは「落ちる条件」と「事前手続き」が返る

```
GET /v1/subsidies/discovery:141:80698291d3810fcc （ものづくり・商業・サービス生産性向上促進補助金、公募終了回）
```

応答（抜粋）:

```json
{
"title": "ものづくり・商業・サービス生産性向上促進補助金",
"status": "closed",
"expert_notes": {
"release_stage": 1,
"total_count": 40,
"released_count": 5,
"notes": [
{ "type": "exclusion_condition",
"summary": "単なる設備導入・既存プロセスの改善だけの事業は適格性で対象外。事業を「革新的な新製品・新サービスの開発」として定義し直し、新規性と未普及性を計画の冒頭で示す。…",
"source_url": "https://portal.monodukuri-hojo.jp/denshi.html", "last_verified_at": "2026-11-25"},
{ "type": "pre_procedure",
"summary": "GビズIDプライムは公募の逆算の最前段に置く（オンライン最短即日／郵送は最大1か月）。申請準備の最初にGビズIDプライムの取得状況を確認し、未取得ならマイナンバーカードによるオンライン申請で即日〜数日で済ませる。…",
"source_url": "https://www.digital.go.jp/policies/base_registry/corporate", "last_verified_at": "2026-11-25"}
]
}
}
```

エージェントの読み：知見は段階開放されており、第1段では**終了済み公募回**の「対象外条件」と「事前手続き」が本体ごと返る（この制度では知見40件中5件）。出典URLと最終確認日が各ノートに付く。現行回の知見はまだ返らない（件数のみ）。

---

## エージェントの最終回答（この実演での生成例）

> 茅野市で製造業の中小企業が今使える制度として、市の「製造業等労務環境改善・競争力強化促進補助金」があります（上限55万円、締切2027-02-28、公募中・原典照合済み）。
> 注意点は3つです。①みなし大企業は対象外です。②リース利用と、過去にこの補助金を受けた設備の取り換えは対象外条件に明記されています。③対象は「市内に主たる事業所を有する中小企業者」で、従業員数の目安は300名以下です。
> あわせて、全国対象のGX地域共創補助金2026（上限250億円、締切2026-12-14）も候補ですが、こちらは**交付決定前の発注・契約は原則対象外**と明記されているため、発注タイミングの調整が必要です。
> 申請準備の進め方としては、ものづくり補助金の終了回に付いた知見が参考になります。「GビズIDプライムは公募の逆算の最前段に置く（郵送は最大1か月）」といった事前手続きの知見が、出典つきで返ってきます。

## この実演で使った実数値（2026-12-02 時点）

- 検索 `q=製造, applicant=sme, status=open, has_verified_detail=true` の総件数：**23件**
- 茅野市の制度：上限 **550,000円**、締切 **2027-02-28**
- 茅野市プロフィール：人口 **56,400人**（2020年国勢調査）、不動産取引 2026Q2 は **17件**・中央値単価 **15,833円**
- GX地域共創補助金2026：上限 **25,000,000,000円**、補助率「最大1/2（大企業の場合は最大1/3）」、締切 **2026-12-14**
- ものづくり補助金の知見：総数 **40件**、第1段で開放 **5件**（対象外条件2件・事前手続き3件）

## Quickstart

Get a free BASIC token (100 requests/month, no card or email) at
https://subsidy-api.dl-office.workers.dev/go/free?src=github_readme , then call the API directly:

```bash
export SUBSIDY_API_TOKEN="your-api-token"

curl -s "https://subsidy-api.dl-office.workers.dev/v1/subsidies?status=open&prefecture_code=13&limit=5" \
  -H "Authorization: Bearer $SUBSIDY_API_TOKEN"
```

Paid plans are also available via RapidAPI; a free token upgrades in
place to a paid class with no token swap.

More copy-paste examples: [examples/curl.sh](./examples/curl.sh) · [examples/python.py](./examples/python.py) · [examples/typescript.ts](./examples/typescript.ts)

Real responses captured from the production API: [samples/search.json](./samples/search.json) · [samples/detail.json](./samples/detail.json) · [samples/coverage.json](./samples/coverage.json)

## MCP server

Two ways to connect an AI agent, both read-only:

**Remote MCP (no key needed to try)** — a hosted streamable-HTTP endpoint.
Without a token it serves a limited preview (basic search and coverage
counts); send `Authorization: Bearer <API token>` for full access to all
tools, including detail, expert notes, the changes feed and official
document digests.

```bash
claude mcp add --transport http japan-subsidy https://subsidy-api.dl-office.workers.dev/mcp
```

Remote tools (all 12): `search_subsidies`, `get_subsidy`, `get_company`,
`get_coverage`, `get_changes`, `list_subsidy_documents`,
`get_document_digest`, `read_document_content`, `list_program_groups`,
`get_program_group`, `get_usage`, `get_export_manifest`, plus 3 prompts and a guidelines resource. Without a
token, `tools/list` still shows all 12; locked tools return what they
provide plus the free-start link.

**Microsoft Copilot Studio (Custom MCP)** — in your agent, open
Tools → Add a tool → Model Context Protocol, and set Server URL to
`https://subsidy-api.dl-office.workers.dev/mcp` (streamable HTTP).
For authentication, choose API key, type Header, header name
`Authorization`, value `Bearer <API token>`. Without a token, a
keyless preview (basic search and coverage counts, 20 requests/day)
is available for connection checks.

**Local npm package** — a thin stdio wrapper around the same API. Pass
either a RapidAPI key (`RAPIDAPI_KEY`) or a direct API token
(`SUBSIDY_API_TOKEN`) via environment variable — nothing is hardcoded.

```json
{
  "mcpServers": {
    "japan-subsidy": {
      "command": "npx",
      "args": ["-y", "japan-subsidy-mcp-server"],
      "env": { "SUBSIDY_API_TOKEN": "your-api-token" }
    }
  }
}
```

Local tools: `search_subsidies`, `get_subsidy`, `get_company`,
`get_coverage`, `get_changes` (backed by the `/v1/changes` feed), plus
3 prompts and a guidelines resource. Source: [mcp-server/](./mcp-server/).
A `Dockerfile` is included for sandboxed runs.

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

Failed requests (errors) and zero-result responses are not counted
against your quota.

Free tiers, by purpose: the keyless remote-MCP preview is for
connection checks and basic search (reduced fields, daily cap). The
free BASIC plan is for evaluating the full API on real cases
(100 requests/month). Paid plans unlock the changes feed, full expert
notes, and higher volume.

## Terms

Using the data inside your own applications, internal systems, and AI agents — including searching, displaying it to your users, and temporary caching for those purposes — is welcome. Reselling or redistributing the dataset itself, in whole or in substantial part, is not permitted. Per-program practical guidance and application kits are available on a custom basis for businesses and professionals (contact: desirelines.office@gmail.com).

## Data quality

- `verification_status` — `verified` (detail checked against the primary source and passed review) or `catalog_only` (basic catalog data only). In the `verification` block, `verified_at` is the date the detail was checked (always `null` for catalog-only records — never backfilled from patrol dates) and `status_checked_at` is the date the catalog pipeline last checked the record's URL liveness and status.
- `null` / `unknown` values mean "unverified, or not stated in the source". Never interpret them as "no restriction" or "permitted" — always confirm at `official_url`.
- For production and AI-agent use, prefer records with `status = open` and `verification_status = verified`.
- Coverage is measured, not estimated: for open programs, prefecture codes are assigned to nearly all non-nationwide programs (nationwide programs carry `prefecture_code: null` by design). Live figures are always available from `GET /v1/coverage` — example (captured 2026-11-28):

```json
{
  "generated_at": "2026-11-28T18:28:16+09:00",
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

## Glama MCP Server Listing

[![dloffice-data/japan-subsidy-data-api MCP server](https://glama.ai/mcp/servers/dloffice-data/japan-subsidy-data-api/badges/score.svg)](https://glama.ai/mcp/servers/dloffice-data/japan-subsidy-data-api)

View [Japan Subsidy Data API on Glama](https://glama.ai/mcp/servers/dloffice-data/japan-subsidy-data-api) to:
- Browse the server's 12 tools and check its quality score.
- Test the server online using MCP Inspector before installing.

## License

Sample code and the MCP server in this repository are MIT-licensed. API data is provided under the terms above.
