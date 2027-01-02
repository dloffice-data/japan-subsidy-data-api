# japan-subsidy-mcp-server

MCP server (stdio) for the **Japan Subsidy Data API** — a local client that connects to the remote MCP server (12 read-only tools) and REST API for primary-source verified Japanese national and municipal subsidies: **14,073 catalog programs** and **956 recurring program groups** with pre-call outlooks and preparation checklists (live counts via the `get_coverage` tool). This package exposes a 7-tool subset over stdio.

Subsidy information in Japan is scattered across the national government (including jGrants) and more than 1,700 municipalities, published as web pages and PDF guideline documents in no common format. This API collects it daily from official sources and normalizes it into one schema, so you can search programs and pull daily changes instead of scraping hundreds of official sites yourself.

## Install

```bash
npx -y japan-subsidy-mcp-server
```

Example MCP client configuration:

```json
{
  "mcpServers": {
    "japan-subsidy": {
      "command": "npx",
      "args": ["-y", "japan-subsidy-mcp-server"],
      "env": {
        "SUBSIDY_API_TOKEN": "<your token>"
      }
    }
  }
}
```

## Authentication

Set either environment variable:

- `SUBSIDY_API_TOKEN` — direct API token for https://subsidy-api.dl-office.workers.dev
- `RAPIDAPI_KEY` — RapidAPI key (the API is also listed on RapidAPI)

**Free BASIC token (100 requests/month, no card or email):** https://subsidy-api.dl-office.workers.dev/go/free?src=npm

Without a token, only a limited preview is available (basic search and coverage counts).

## Remote MCP (no install)

The same API is available as a remote MCP server (Streamable HTTP):

```bash
claude mcp add --transport http japan-subsidy https://subsidy-api.dl-office.workers.dev/mcp
```

## Links

- Website: https://subsidy-public.dl-office.workers.dev
- Repository (API docs, OpenAPI spec, response samples): https://github.com/dloffice-data/japan-subsidy-data-api
- RapidAPI: https://rapidapi.com/dloffice-data/api/japan-subsidy-data-api

## License

MIT — see [LICENSE](./LICENSE).
