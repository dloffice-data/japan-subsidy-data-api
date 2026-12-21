[English](./README.md) | [日本語](./README.ja.md)

# Japan Subsidy Data API（日本の補助金データAPI）

[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/dloffice-data/japan-subsidy-data-api)

**日本の国・自治体補助金14,000件超（2026-12-21時点で収録14,287件・公募中2,494件）／毎日更新。**

日本の補助金情報は、国（jGrantsを含む）と1,700以上の自治体に分散し、WebページやPDFの公募要領として、共通の形式なく公開されています。本APIは公式情報を毎日収集し、JIS地域コード付きの統一スキーマに正規化します。何百もの公式サイトを自力で巡回しなくても、制度の検索と日次の変更取得ができます。

- **無料で開始（BASIC・月100回・カード／メール不要）:** https://subsidy-api.dl-office.workers.dev/go/free?src=github_readme_ja（トークン即時発行）
- **公募前インテリジェンス:** 反復制度516群を追跡し、うち323群は4要素（実施主体・時期パターン・選考方式・事前準備項目）完備（親群の二重計上を除外）。次回公募の見込みは185群で算出可能（公式予告5・パターン推定86・通年随時94）。遠隔MCPは全12ツールを公開
- **RapidAPI掲載:** https://rapidapi.com/dloffice-data/api/japan-subsidy-data-api
- **OpenAPI仕様:** [openapi.yaml](./openapi.yaml) / [openapi.json](./openapi.json)
- **実レスポンスのサンプル:** [samples/](./samples/)

> **デジタル庁公式JグランツMCPとの違い:** 公式版は無料で、自分のPCにインストールして起動し、対象はJグランツ掲載制度です。本APIは遠隔MCP（Streamable HTTP、インストール不要）で、国・自治体14,287件を収録し、反復制度516群の次回公募見込み（185群で算出可能）と事前準備項目、公募要領105制度・233文書の構造化要点まで返します。
>
> ```bash
> claude mcp add --transport http japan-subsidy https://subsidy-api.dl-office.workers.dev/mcp
> ```

## 素のLLMとの違い：公募前インテリジェンスの実測例

「小規模事業者持続化補助金の次回公募はいつごろ？　今から何を準備すればいい？」——この種の質問は、Web検索や素のLLMだと「例年どおりなら来春ごろ」「事業計画を準備しましょう」といった一般論で終わりがちです。本MCPに同じ質問を投げると、根拠つきの構造化データが返ります（以下は2026-12-13に遠隔MCPを実際に叩いた実応答。データ基準日2026-12-12）。

| 論点 | 一般論で終わりやすい形 | 本MCPの実応答 |
|---|---|---|
| 次回公募の時期 | 「例年春ごろ」 | 持続化補助金（一般型通常枠）：**2026年12月〜2027年2月**の見込み。ただし `official_notice: null`＝公式予告はなし、`pattern_estimate`＝過去パターンからの推定と明示 |
| 推定の根拠 | 示されない | 過去**33回**の公募開始月（2020-04〜2026-11）と間隔中央値**2か月**からの機械的算出、と算出根拠まで返る |
| 今やるべき準備 | 「事業計画を書く」 | GビズIDプライム／メンバー取得（**数週間**かかる、暫定アカウント不可）、電子申請システムへの経営計画・補助事業計画の入力、商工会・商工会議所への事業支援計画書（様式4）の発行依頼——公募要領の引用つき |
| 公式予告がある場合 | 推定と混ざる | 例：グローバルサウス未来志向型共創等事業費補助金は公式予告**2026年12月14日**開始（jグランツ出典URLつき）と、パターン推定レンジを別フィールドで返す |
| 根拠が足りない場合 | それらしく推測する | 推測で埋めず `not_computable`（算出不可）と理由を返す。例：観光地・観光産業における省力化投資補助事業は確認済み公募回1回のため算出不可 |

製造業の省力化・設備投資でも同様で、「中堅・中小・スタートアップ企業の賃上げに向けた省力化等の大規模成長投資補助金」では、過去10回の開始月と間隔中央値4か月から次回見込み（2026年10〜12月、推定）を返すだけでなく、「金融機関の確認書・表明書は稟議を伴うため公募開始の1〜2か月前から事前協議」「GビズIDプライムの郵送申請は最大1か月かかり、取得遅れによる期限延長は認められない」といった、公募が始まってからでは間に合わない準備項目が根拠引用つきで返ります。

## 仕組み

1. jGrantsおよび各自治体の公式サイトから、毎日自動収集します。
2. 統一スキーマへ正規化します（JIS X 0401の都道府県・市区町村コード、締切、金額）。
3. 前日スナップショットとの差分を検知し、全レコードに出典となる公式URLを付与します。

## エンドポイント

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/v1/subsidies` | 制度の検索・絞り込み |
| GET | `/v1/subsidies/{id}` | 制度詳細 |
| GET | `/v1/companies/{corporate_number}` | 法人番号による企業検索：基本情報・過去の補助金交付実績・認定情報（gBizINFO連携） |
| GET | `/v1/changes` | 変更フィード：イベント8種（追加／削除／締切変更／状態変更／内容変更／照合更新／出典変更／出典リンク切れ）、カーソル方式 |
| GET | `/v1/grants/changes` | 旧・日次差分フィード：追加／削除／変更（PROプラン） |
| GET | `/v1/programs` | 制度群ごとの次回公募の見込み（公式予告と時期パターンの推定は分離して返す） |
| GET | `/v1/programs/{group_key}` | 制度群の詳細（事前準備リストを含む） |
| GET | `/v1/coverage` | 収録状況と充足率 |
| GET | `/v1/openapi.json` | 本APIのOpenAPI仕様 |

### 検索条件

`q`（キーワード）、`status`（`open`／`upcoming`／`closed`）、`prefecture_code`（JIS X 0401、例：`13`＝東京都）、`municipality_code`、`min_amount`、`deadline_from`、`deadline_to`、`has_verified_detail`、`applicant`（対象者区分コード、OR）、`expense`（対象経費カテゴリ、OR）、`employees`（従業員数）、`capital_yen`（資本金）、`without_condition`（対象外条件コード、OR）、`updated_since`、`limit`（最大20）、`page`。

### 詳細の追加情報

- `expert_notes`：採択実務の知見（対象外になる条件、申請前に済ませる手続き、書類の不備パターン）です。段階的に開放しており、現在は第2段（対象外条件・事前手続き・書類不備を開放、不採択パターンは未開放）です。各知見には出典URLと最終確認日が付きます。公募中の現行回については件数のみ（`has_expert_review`／`expert_note_count`）を返します。無料のBASICプランと trial トークンでは要約のみ（type と summary、`detail_level: "summary"`）で、構造化された詳細は有料プランと直接トークンの信頼クラスでのみ返します。また、検索・詳細のデフォルト返却スコープは現在の照合済み層（詳細が一次情報と照合済みで公募回が終了していない制度、Stage 2 の制度群）のみで、`scope=all`（または `include_recheck=true`）で全カタログに広げられます。
- `negative_conditions`：対象外条件を9コードに構造化し、原典の文言を根拠として付けたものです。`null` は「出典に明記がない」ことを意味し、「制限なし」ではありません。確認できなかった項目は `unverified_fields` に機械可読な理由つきで列挙されます。
- `risk_flags`：出典テキストから導出した客観フラグです。`pre_start_status`（4値：`prohibited`＝交付決定前の着手不可／`conditional`＝事前着手届出等の手続きで着手分も対象になり得る／`allowed`＝着手可／`unknown`＝明記なし）と、その根拠抜粋 `pre_start_evidence`、`first_come_first_served`（先着順）、`requires_business_plan`（事業計画書必須）。`unknown`／`null` は「出典に明記がない」ことを意味し、推測では埋めません。「制限なし」と解釈しないでください。
- `region_profile`：対象地域の人口・2050年までの将来推計・産業構成です（出典は国勢調査2020／経済センサス2021／国立社会保障・人口問題研究所の地域別将来推計人口。出典クレジットは `region_profile.sources` に含まれます）。**全プラン（無料のBASICプランを含む）で利用できます。**

## レスポンス例

`GET /v1/subsidies/{id}`（抜粋。完全な実物は [samples/](./samples/) にあります）：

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

## 実演：AIエージェントがこのAPIを引く流れ

> これは 2026-12-02 に本番API（https://subsidy-api.dl-office.workers.dev）を実際に叩いて得た応答をもとに構成した実演です。制度名・金額・締切・件数はすべて実応答の値で、JSON は表示用に抜粋・整形しています（全文の取得結果は作成元の証跡ファイルに保存）。
> 実演は REST API で行いました。MCP ツール（`search_subsidies`／`get_subsidy`）は同じエンドポイントに対応します（MCPサーバーは公開済み。後述の「MCPサーバー」節を参照）。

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

## クイックスタート

無料BASICトークン（月100回、カード・メール不要）を https://subsidy-api.dl-office.workers.dev/go/free?src=github_readme_ja で即時発行し、APIを直接呼びます：

```bash
export SUBSIDY_API_TOKEN="your-api-token"

curl -s "https://subsidy-api.dl-office.workers.dev/v1/subsidies?status=open&prefecture_code=13&limit=5" \
  -H "Authorization: Bearer $SUBSIDY_API_TOKEN"
```

有料プランはRapidAPI経由でも利用できます。無料トークンは差し替えなしで有料クラスへ切り替わります。

コピペ用サンプル：[examples/curl.sh](./examples/curl.sh)・[examples/python.py](./examples/python.py)・[examples/typescript.ts](./examples/typescript.ts)

## MCPサーバー

AIエージェントから直接検索できるよう、読み取り専用のMCP（Model Context Protocol）サーバーを2形態で用意しています。

**遠隔MCP（キーなしで試せる）** — ホスト型のstreamable-HTTPエンドポイントです。トークンなしでは限定プレビュー（基本検索とカバレッジ件数）、`Authorization: Bearer <API token>` を送ると詳細・知見・差分フィード・公募文書の要点まで全ツールが使えます。

```bash
claude mcp add --transport http japan-subsidy https://subsidy-api.dl-office.workers.dev/mcp
```

遠隔ツール（全12件）：`search_subsidies`、`get_subsidy`、`get_company`、`get_coverage`、`get_changes`、`list_subsidy_documents`、`get_document_digest`、`read_document_content`、`list_program_groups`、`get_program_group`、`get_usage`、`get_export_manifest`＋プロンプト3件＋ガイドラインリソース。トークンなしでも一覧には全12件が出て、認証必須ツールは得られるものと無料開始案内を返します。

**Microsoft Copilot Studio（Custom MCP）** — エージェントの Tools → Add a tool → Model Context Protocol で、Server URL に `https://subsidy-api.dl-office.workers.dev/mcp`（streamable HTTP）を設定します。認証は API key、Type は Header、ヘッダー名 `Authorization`、値 `Bearer <API token>` です。トークンなしでも、接続確認用のキーなしプレビュー（基本検索とカバレッジ件数、日次20回）が使えます。

**ローカルnpmパッケージ** — 同じAPIへの薄いstdioラッパーです。RapidAPIキー（`RAPIDAPI_KEY`）か直接APIトークン（`SUBSIDY_API_TOKEN`）のどちらかを環境変数で渡します。コードには埋め込みません。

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

ローカルツール：`search_subsidies`、`get_subsidy`、`get_company`、`get_coverage`、`get_changes`（差分フィード `/v1/changes` 対応）の5件＋プロンプト3件＋ガイドラインリソース。ソース：[mcp-server/](./mcp-server/)。サンドボックス実行用の `Dockerfile` も同梱しています。

接続後は、たとえば次のように聞けます：

- 「東京都で今月締切のIT関連の補助金を、事前着手NGかどうかも含めて教えて」
- 「昨日から追加・変更された補助金を教えて」

## プラン

| プラン | 料金 | リクエスト |
|---|---|---|
| BASIC | $0／月 | 100回／月 |
| PRO | $9／月 | 3,000回／月（差分フィード含む） |
| ULTRA | $29／月 | 20,000回／月 |

エラー応答と0件応答は、リクエスト枠に数えません。

無料枠の役割分担：キーなしの遠隔MCPプレビューは接続確認と基本検索用（縮小フィールド、日次上限あり）。無料BASICプランは実案件でのフル機能評価用（月100回）。差分フィード・専門知見の詳細・大容量は有料プランで開放します。

## 利用条件

自社アプリ・社内システム・AIエージェント内での検索・表示利用（そのための一時的なキャッシュを含みます）は問題ありません。データセット自体の転売・再配布は、全部・実質的な一部のいずれも禁止します。制度別の実務知見・申請案内キットが必要な法人・士業様は、desirelines.office@gmail.com へお問い合わせください（カスタム提供）。

## データ品質

- `verification_status`：`verified`（詳細を一次情報と照合し検収を通過）または `catalog_only`（基本情報のみ）。`verification` ブロックの `verified_at` は詳細の照合日（未照合のレコードでは常に `null` で、巡回日から補完することはありません）、`status_checked_at` はカタログ側がURLの生存とステータスを最後に確認した日です。
- `null`／`unknown` は「未確認、または出典に明記がない」ことを意味します。「制限なし」「可」と解釈せず、必ず `official_url` で確認してください。
- 本番・AIエージェント用途では、`status = open` かつ `verification_status = verified` のレコードを推奨します。
- 充足率は推定ではなく実測です。公募中について、都道府県コードは全国対象を除くほぼ全件に付与されています（全国対象の制度は設計上 `prefecture_code: null` です）。最新の実測値は `GET /v1/coverage` でいつでも確認できます（レスポンス例は英語版READMEに掲載）。
- 品質監査：層化サンプルを毎月、出典テキストと突き合わせて検品しています。導出ロジックの修正時は必ず全件再導出と変化分全件の再確認を行います。最終監査：**2026-11-28**（50件。届出条件付きの誤検出、禁止の見落とし2件、「着手可」の過大判定1件を検出・修正。事前着手フラグは根拠抜粋付きの4値化に再設計し、監査事例はゴールデン回帰テストとして保持）。ライブのサマリーは `GET /v1/coverage` の `quality` でも返します。

## 既知の制限

- 全国対象の制度は、設計上 `prefecture_code: null` です（特定の都道府県に紐づきません）。
- `risk_flags` は、公式要領に規則の明記がない場合は推測せず `null`／`unknown` を返します。
- 要領がPDFやスキャン画像の場合、自動抽出で詳細を取りこぼすことがあります。金額・補助率は機械可読な形で明記がない場合は `null` です。最終的な正本は常に `official_url` です。

## データの出典・免責・掲載除外のご依頼

本データは、公開されている一次情報を機械的に抽出・構造化（加工）したものです。原出典は各レコードの `organizer`（実施機関）および `official_url` に帰属します。`risk_flags` は公募要領テキストからの自動抽出による参考指標です。着手可否・要件の最終確認は、必ず `official_url` の最新の公式要領で行ってください。本サービスは、申請書類の作成・添削・提出代行（行政書士法および社会保険労務士法に基づく業務を含みます。雇用関係の助成金に関する支援も対象外です）を行いません。

**掲載除外・収集停止のご依頼：** 権利者様・実施自治体様は、いつでも掲載の除外または収集の停止をご依頼いただけます。dL-office 窓口（**takk@muse.ai**）へご連絡いただければ、速やかに（原則3営業日以内）除外対応いたします。

## ライセンス

本リポジトリのサンプルコードとMCPサーバーはMITライセンスです。APIデータは上記の利用条件に従います。
