/**
 * Japan Subsidy Data API — TypeScript example (Node 18+, built-in fetch).
 * Get a key by subscribing at https://rapidapi.com/dloffice/api/japan-subsidy-data-api
 * Usage: RAPIDAPI_KEY=... npx tsx typescript.ts
 */
const HOST = "japan-subsidy-data-api.p.rapidapi.com";
const BASE = `https://${HOST}`;
const KEY = process.env.RAPIDAPI_KEY!;

async function get(path: string): Promise<any> {
  const res = await fetch(BASE + path, {
    headers: { "X-RapidAPI-Key": KEY, "X-RapidAPI-Host": HOST },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

const data = await get("/v1/subsidies?status=open&prefecture_code=13&limit=5");
console.log(`total open in Tokyo: ${data.total}`);
for (const s of data.subsidies) {
  console.log("-", s.title, "| deadline:", s.deadline.date);
}
