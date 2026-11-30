// Vercel Function: place-name search relay (free Hobby plan, no extra account).
// Mirrors worker/search.js. Identical searches are served from Vercel's CDN cache
// for 7 days, and each instance keeps at most one upstream request per 1.1 seconds.
const INTERVAL_MS = 1100;
const COOLDOWN_MS = 60000;
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 200;
const LANGUAGES = ["ko", "en", "vi"];

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function parseResults(raw) {
  if (!Array.isArray(raw)) return null;
  return raw.slice(0, 6).flatMap((entry) => {
    const lat = Number(entry.lat), lng = Number(entry.lon);
    const address = String(entry.display_name || "").slice(0, 700);
    const name = String(entry.name || address.split(",")[0]).slice(0, 150);
    if (entry.lat == null || entry.lon == null || String(entry.lat).trim() === "" ||
        String(entry.lon).trim() === "" || !name || !Number.isFinite(lat) ||
        !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    return [{ name, address, lat, lng }];
  });
}

export function createPlaceHandler(env = process.env) {
  const cache = new Map();
  let gate = 0;
  let queue = Promise.resolve();

  const appUrl = () => env.APP_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");

  async function search(url) {
    const upstream = new URL(env.GEOCODER_URL || "https://nominatim.openstreetmap.org/search");
    if (upstream.protocol !== "https:") return json({ error: "configuration" }, 503);
    const language = url.searchParams.get("language") || "en";
    const q = [url.searchParams.get("q"), url.searchParams.get("city")].filter(Boolean).join(", ");
    upstream.searchParams.set("q", q);
    upstream.searchParams.set("format", "jsonv2");
    upstream.searchParams.set("limit", "6");
    upstream.searchParams.set("accept-language", language);
    const country = url.searchParams.get("country");
    if (country) upstream.searchParams.set("countrycodes", country);

    const key = upstream.href;
    const now = Date.now();
    const cached = cache.get(key);
    if (cached?.expires > now) return ok(cached.results);
    if (now - gate < INTERVAL_MS) return json({ error: "busy" }, 429, { "Retry-After": "2" });
    gate = now + 10000;

    let response;
    try {
      response = await fetch(upstream, {
        headers: {
          "User-Agent": `SSConnectLabTravelPlanner/4.4 (+${appUrl() || url.origin})`,
          "Referer": appUrl() || url.origin,
          "Accept": "application/json",
        },
        signal: AbortSignal.timeout(7000),
        redirect: "error",
      });
    } catch {
      return json({ error: "upstream" }, 503);
    } finally {
      gate = Date.now();
    }
    if (!response.ok) {
      if (response.status === 429 || response.status === 403) gate = Date.now() + COOLDOWN_MS;
      return json({ error: "upstream" }, 503);
    }
    let results;
    try {
      results = parseResults(await response.json());
    } catch {
      results = null;
    }
    if (!results) return json({ error: "upstream" }, 503);
    if (cache.size >= CACHE_LIMIT && !cache.has(key)) cache.delete(cache.keys().next().value);
    cache.set(key, { results, expires: now + CACHE_MS });
    return ok(results);
  }

  function ok(results) {
    // Vercel's CDN shares this response with every visitor who runs the same search.
    return Response.json({ results }, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=604800, stale-while-revalidate=86400" },
    });
  }

  return async function handle(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
    const allowed = [url.origin, `https://${host}`, env.ALLOWED_ORIGIN, appUrl()].filter(Boolean);
    if (origin && !allowed.includes(origin)) return json({ error: "origin" }, 403);
    if (request.method !== "GET") return json({ error: "method" }, 405, { Allow: "GET" });
    if (env.SEARCH_ENABLED === "false") return json({ error: "disabled" }, 503);
    const q = (url.searchParams.get("q") || "").trim();
    const city = (url.searchParams.get("city") || "").trim();
    const country = (url.searchParams.get("country") || "").toLowerCase();
    const language = url.searchParams.get("language") || "en";
    if (q.length < 1 || q.length > 150 || city.length > 100 ||
        (country && !/^[a-z]{2}$/.test(country)) || !LANGUAGES.includes(language)) {
      return json({ error: "query" }, 400);
    }
    // One upstream request at a time per instance.
    const run = queue.then(() => search(url));
    queue = run.catch(() => {});
    try {
      return await run;
    } catch {
      return json({ error: "unavailable" }, 503);
    }
  };
}

const handler = createPlaceHandler();
export function GET(request) {
  return handler(request);
}
