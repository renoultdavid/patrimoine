/**
 * Relais ultra-rapide Yahoo Finance + Google News FR RSS pour le tableau de bord Patrimoine
 * Hébergement : Cloudflare Workers (gratuit, 100 000 requêtes / jour, sans carte bancaire)
 *
 * Compatible à 100 % avec l'ancien Google Apps Script :
 *   - ?ticker=CW8.PA&range=1d           (optionnel : &interval=1m|5m|15m|1d)
 *   - ?rss=bourse%20march%C3%A9s
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function getCacheTtl(range) {
  if (range === "1d") return 45;     // 45 s en intraday
  if (range === "5d") return 180;    // 3 min
  if (range === "1mo" || range === "3mo") return 600; // 10 min
  return 1800;                       // 30 min pour 6mo / 1y / 5y / max
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const reqUrl = new URL(request.url);
    const rss = reqUrl.searchParams.get("rss");

    // 1) Flux RSS Google News FR
    if (rss) {
      const q = encodeURIComponent(rss);
      const newsUrl = `https://news.google.com/rss/search?q=${q}&hl=fr&gl=FR&ceid=FR:fr`;
      const cacheKey = new Request(newsUrl, { method: "GET" });
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      const res = await fetch(newsUrl, {
        headers: { "User-Agent": USER_AGENT },
      });
      const xml = await res.text();
      const response = new Response(xml, {
        status: res.status,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=180",
        },
      });
      if (res.ok) ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }

    // 2) Cours / Historique Yahoo Finance v8
    const ticker = reqUrl.searchParams.get("ticker");
    if (!ticker) {
      return new Response(
        JSON.stringify({
          ok: true,
          message: "Relais Cloudflare Patrimoine actif ! Utilisez ?ticker=CW8.PA&range=1d ou ?rss=bourse",
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    const range = reqUrl.searchParams.get("range") || "1d";
    const interval =
      reqUrl.searchParams.get("interval") ||
      (range === "1d" ? "1m" : range === "5d" ? "15m" : "1d");

    const ttl = getCacheTtl(range);
    const cacheKey = new Request(
      `https://cache.patrimoine.local/${encodeURIComponent(ticker)}/${encodeURIComponent(range)}/${encodeURIComponent(interval)}`,
      { method: "GET" }
    );
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
    let lastStatus = 502;
    let body = "";

    for (const host of hosts) {
      const yUrl = `https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includePrePost=true`;
      try {
        const res = await fetch(yUrl, {
          headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        });
        lastStatus = res.status;
        body = await res.text();
        if (res.ok && body.includes('"chart"')) break;
      } catch (_e) {
        lastStatus = 502;
      }
    }

    const response = new Response(body || JSON.stringify({ error: "Yahoo unavailable" }), {
      status: lastStatus,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": `public, max-age=${ttl}`,
      },
    });
    if (lastStatus === 200 && body.includes('"chart"')) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  },
};

