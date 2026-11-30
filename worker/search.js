// One Durable Object coordinates searches from every visitor and region.
const INTERVAL_MS = 1100;
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 200;

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/places") {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    }
    const origin = request.headers.get("Origin");
    const allowedOrigin = env.ALLOWED_ORIGIN || url.origin;
    if (origin && origin !== url.origin && origin !== allowedOrigin) {
      return json({ error: "origin" }, 403);
    }
    if (request.method !== "GET") return json({ error: "method" }, 405, { Allow: "GET" });
    if (env.SEARCH_ENABLED !== "true") return json({ error: "disabled" }, 503);
    const q = (url.searchParams.get("q") || "").trim();
    const city = (url.searchParams.get("city") || "").trim();
    const country = (url.searchParams.get("country") || "").toLowerCase();
    const language = url.searchParams.get("language") || "en";
    if (q.length < 1 || q.length > 150 || city.length > 100 ||
        (country && !/^[a-z]{2}$/.test(country)) || !["ko", "en", "vi"].includes(language)) {
      return json({ error: "query" }, 400);
    }
    try {
      const id = env.PLACE_SEARCH.idFromName("all-visitors-v1");
      const response = await env.PLACE_SEARCH.get(id).fetch(request);
      const headers = new Headers(response.headers);
      if (origin === allowedOrigin || origin === url.origin) {
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Expose-Headers", "Retry-After");
        headers.set("Vary", "Origin");
      }
      return new Response(response.body, { status: response.status, headers });
    } catch {
      // Free-plan quota or storage failures stop search without contacting another provider.
      return json({ error: "unavailable" }, 503);
    }
  },
};

export class PlaceSearch {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const url = new URL(request.url);
      const upstream = new URL(this.env.GEOCODER_URL);
      if (upstream.protocol !== "https:") return json({ error: "configuration" }, 503);
      const language = url.searchParams.get("language") || "en";
      const q = [url.searchParams.get("q"), url.searchParams.get("city")].filter(Boolean).join(", ");
      upstream.searchParams.set("q", q);
      upstream.searchParams.set("format", "jsonv2");
      upstream.searchParams.set("limit", "6");
      upstream.searchParams.set("accept-language", language);
      const country = url.searchParams.get("country");
      if (country) upstream.searchParams.set("countrycodes", country);
      const keyBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(upstream.href));
      const key = "cache:" + Array.from(new Uint8Array(keyBytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const now = Date.now();
      const cached = await this.ctx.storage.get(key);
      if (cached?.expires > now) return json({ results: cached.results });
      const gate = await this.ctx.storage.get("gate") || { last: 0 };
      if (now - gate.last < INTERVAL_MS) {
        return json({ error: "busy" }, 429, { "Retry-After": "2" });
      }
      // Keep a conservative gate if the object restarts during an upstream request.
      await this.ctx.storage.put("gate", { last: now + 10000 });
      let response;
      try {
        response = await fetch(upstream, {
          headers: {
            "User-Agent": `SSConnectLabTravelPlanner/4.2 (+${this.env.APP_URL || url.origin})`,
            "Accept": "application/json",
          },
          signal: AbortSignal.timeout(7000),
          redirect: "error",
        });
      } catch {
        return json({ error: "upstream" }, 503);
      } finally {
        // Count the interval from response arrival so storage latency cannot shorten it.
        await this.ctx.storage.put("gate", { last: Date.now() });
      }
      if (!response.ok) {
        if (response.status === 429 || response.status === 403) {
          await this.ctx.storage.put("gate", { last: Date.now() + 60000 });
        }
        return json({ error: "upstream" }, 503);
      }
      let raw;
      try {
        raw = await response.json();
      } catch {
        return json({ error: "upstream" }, 503);
      }
      if (!Array.isArray(raw)) return json({ error: "upstream" }, 503);
      const results = raw.slice(0, 6).flatMap((entry) => {
        const lat = Number(entry.lat), lng = Number(entry.lon);
        const address = String(entry.display_name || "").slice(0, 700);
        const name = String(entry.name || address.split(",")[0]).slice(0, 150);
        if (entry.lat == null || entry.lon == null || String(entry.lat).trim() === "" || String(entry.lon).trim() === "" ||
            !name || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
        return [{ name, address, lat, lng }];
      });
      const entries = await this.ctx.storage.list({ prefix: "cache:", limit: CACHE_LIMIT });
      if (entries.size >= CACHE_LIMIT && !entries.has(key)) {
        await this.ctx.storage.delete(entries.keys().next().value);
      }
      await this.ctx.storage.put(key, { results, expires: now + CACHE_MS });
      return json({ results });
    });
  }
}
