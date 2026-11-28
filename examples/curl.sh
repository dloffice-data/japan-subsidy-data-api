#!/usr/bin/env bash
# Japan Subsidy Data API — curl examples
# Get a key by subscribing at https://rapidapi.com/dloffice/api/japan-subsidy-data-api
export RAPIDAPI_KEY="your-rapidapi-key"
HOST="japan-subsidy-data-api.p.rapidapi.com"
BASE="https://$HOST"

# 1) Open programs in Tokyo (prefecture_code 13), up to 5
curl -s "$BASE/v1/subsidies?status=open&prefecture_code=13&limit=5" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" -H "X-RapidAPI-Host: $HOST"

# 2) Keyword search
curl -s "$BASE/v1/subsidies?q=DX&status=open&limit=5" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" -H "X-RapidAPI-Host: $HOST"

# 3) Detail (replace with an id from a search result)
curl -s "$BASE/v1/subsidies/discovery:6506:11d1044570535888" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" -H "X-RapidAPI-Host: $HOST"

# 4) Coverage
curl -s "$BASE/v1/coverage" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" -H "X-RapidAPI-Host: $HOST"

# 5) Changes feed (PRO plan): what changed between two dates
curl -s "$BASE/v1/grants/changes?since=2026-11-28&until=2026-11-29" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" -H "X-RapidAPI-Host: $HOST"
