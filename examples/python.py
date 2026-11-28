"""Japan Subsidy Data API — Python example (standard library only).

Get a key by subscribing at https://rapidapi.com/dloffice/api/japan-subsidy-data-api
Usage: RAPIDAPI_KEY=... python3 python.py
"""
import json
import os
import urllib.request

HOST = "japan-subsidy-data-api.p.rapidapi.com"
BASE = f"https://{HOST}"
KEY = os.environ["RAPIDAPI_KEY"]


def get(path: str) -> dict:
    req = urllib.request.Request(
        BASE + path,
        headers={"X-RapidAPI-Key": KEY, "X-RapidAPI-Host": HOST},
    )
    with urllib.request.urlopen(req) as res:
        return json.load(res)


if __name__ == "__main__":
    # Open programs in Tokyo
    data = get("/v1/subsidies?status=open&prefecture_code=13&limit=5")
    print(f"total open in Tokyo: {data['total']}")
    for s in data["subsidies"]:
        print("-", s["title"], "| deadline:", s["deadline"]["date"])

    # Detail of the first hit, including objective risk flags
    if data["subsidies"]:
        detail = get(f"/v1/subsidies/{data['subsidies'][0]['id']}")
        print("risk_flags:", detail.get("risk_flags"))
