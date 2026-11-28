[English](./README.md) | [日本語](./README.ja.md)

# Japan Subsidy Data API（日本の補助金データAPI）

**日本の国・自治体補助金10,800件超／公募中1,300件／毎日更新。**

日本の補助金情報は、国（jGrantsを含む）と1,700以上の自治体に分散し、WebページやPDFの公募要領として、共通の形式なく公開されています。本APIは公式情報を毎日収集し、JIS地域コード付きの統一スキーマに正規化します。何百もの公式サイトを自力で巡回しなくても、制度の検索と日次の変更取得ができます。

- **RapidAPIで購読:** https://rapidapi.com/dloffice/api/japan-subsidy-data-api
- **OpenAPI仕様:** [openapi.yaml](./openapi.yaml) / [openapi.json](./openapi.json)
- **実レスポンスのサンプル:** [samples/](./samples/)

## 仕組み

1. jGrantsおよび各自治体の公式サイトから、毎日自動収集します。
2. 統一スキーマへ正規化します（JIS X 0401の都道府県・市区町村コード、締切、金額）。
3. 前日スナップショットとの差分を検知し、全レコードに出典となる公式URLを付与します。

## エンドポイント

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/v1/subsidies` | 制度の検索・絞り込み |
| GET | `/v1/subsidies/{id}` | 制度詳細 |
| GET | `/v1/coverage` | 収録状況と充足率 |
| GET | `/v1/grants/changes` | 日次差分フィード：追加／削除／変更（PROプラン） |
| GET | `/v1/openapi.json` | 本APIのOpenAPI仕様 |

### 検索条件

`q`（キーワード）、`status`（`open`／`upcoming`／`closed`）、`prefecture_code`（JIS X 0401、例：`13`＝東京都）、`municipality_code`、`min_amount`、`deadline_from`、`deadline_to`、`has_verified_detail`、`updated_since`、`limit`（最大20）、`page`。

### 詳細の追加情報

- `has_expert_review`／`expert_note_count`：制度別の実務レビュー知見が存在するかと、その件数です。**返すのは件数のみで、知見の内容自体は本APIでは返しません**（カスタム提供にて対応します。「利用条件」参照）。
- `risk_flags`：出典テキストから導出した客観フラグです。`pre_start_status`（4値：`prohibited`＝交付決定前の着手不可／`conditional`＝事前着手届出等の手続きで着手分も対象になり得る／`allowed`＝着手可／`unknown`＝明記なし）と、その根拠抜粋 `pre_start_evidence`、`first_come_first_served`（先着順）、`requires_business_plan`（事業計画書必須）。`unknown`／`null` は「出典に明記がない」ことを意味し、推測では埋めません。「制限なし」と解釈しないでください。

## レスポンス例

`GET /v1/subsidies/{id}`（抜粋。完全な実物は [samples/](./samples/) にあります）：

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

## クイックスタート

RapidAPIで購読（無料のBASICプランあり）し、RapidAPIキーでゲートウェイを呼びます：

```bash
export RAPIDAPI_KEY="your-rapidapi-key"

curl -s "https://japan-subsidy-data-api.p.rapidapi.com/v1/subsidies?status=open&prefecture_code=13&limit=5" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: japan-subsidy-data-api.p.rapidapi.com"
```

コピペ用サンプル：[examples/curl.sh](./examples/curl.sh)・[examples/python.py](./examples/python.py)・[examples/typescript.ts](./examples/typescript.ts)

## MCPサーバー

AIエージェントから直接検索できるよう、薄いMCP（Model Context Protocol）サーバーを用意しています。RapidAPIキーは環境変数で渡し、コードには埋め込みません。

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

ツール：`search_subsidies`、`get_subsidy`、`get_coverage`、`get_changes`。ソース：[mcp-server/](./mcp-server/)。

接続後は、たとえば次のように聞けます：

- 「東京都で今月締切のIT関連の補助金を、事前着手NGかどうかも含めて教えて」
- 「昨日から追加・変更された補助金を教えて」

## プラン

| プラン | 料金 | リクエスト |
|---|---|---|
| BASIC | $0／月 | 100回／月 |
| PRO | $9／月 | 3,000回／月（差分フィード含む） |
| ULTRA | $29／月 | 20,000回／月 |

## 利用条件

自社アプリ・社内システム・AIエージェント内での検索・表示利用（そのための一時的なキャッシュを含みます）は問題ありません。データセット自体の転売・再配布は、全部・実質的な一部のいずれも禁止します。制度別の実務知見・申請案内キットが必要な法人・士業様は、RapidAPIの掲載ページからお問い合わせください（カスタム提供）。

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
