import test from "node:test";
import assert from "node:assert/strict";
import worker, { PlaceSearch } from "../worker/search.js";

function state() {
  const data = new Map();
  let pending = Promise.resolve();
  return {
    storage: {
      get: async (key) => structuredClone(data.get(key)),
      put: async (key, value) => data.set(key, structuredClone(value)),
      delete: async (key) => data.delete(key),
      list: async ({ prefix, limit }) => new Map([...data.entries()].filter(([key]) => key.startsWith(prefix)).slice(0, limit)),
    },
    blockConcurrencyWhile(callback) {
      const next = pending.then(callback);
      pending = next.catch(() => {});
      return next;
    },
  };
}
const config = { GEOCODER_URL: "https://nominatim.openstreetmap.org/search" };
const request = (q = "Tokyo Station") => new Request("https://planner.test/api/places?q=" + encodeURIComponent(q) + "&language=en&country=jp");
const fixture = [{ name: "Tokyo Station", display_name: "Tokyo Station, Japan", lat: "35.6812", lon: "139.7671" }];

test("concurrent visitors share the gate, cache, and persisted cooldown", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(url.searchParams.get("countrycodes"), "jp");
    assert.match(options.headers["User-Agent"], /SSConnectLabTravelPlanner.*planner.test/);
    return Response.json(fixture);
  });
  const ctx = state();
  const search = new PlaceSearch(ctx, config);
  const responses = await Promise.all([search.fetch(request("first")), search.fetch(request("second"))]);
  assert.deepEqual(responses.map((response) => response.status), [200, 429]);
  const cached = await search.fetch(request("first"));
  assert.equal(cached.status, 200);
  assert.deepEqual((await cached.json()).results[0], { name: "Tokyo Station", address: "Tokyo Station, Japan", lat: 35.6812, lng: 139.7671 });
  const restarted = new PlaceSearch(ctx, config);
  assert.equal((await restarted.fetch(request("third"))).status, 429);
  assert.equal(calls, 1);
});

test("provider errors trigger a shared cooldown without an automatic retry", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return new Response("limited", { status: 429 }); });
  const search = new PlaceSearch(state(), config);
  assert.equal((await search.fetch(request())).status, 503);
  assert.equal((await search.fetch(request("another"))).status, 429);
  assert.equal(calls, 1);
});

test("cache separates language and runtime providers, expired results are refreshed", async (t) => {
  let now = 1700000000000;
  let calls = 0;
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async () => { calls++; return Response.json(fixture); });
  const ctx = state();
  const search = new PlaceSearch(ctx, config);
  await search.fetch(request());
  now += 1100;
  await search.fetch(new Request(request().url.replace("language=en", "language=ko")));
  now += 1100;
  await new PlaceSearch(ctx, { GEOCODER_URL: "https://alternate.test/search" }).fetch(request());
  assert.equal(calls, 3);
  now += 8 * 86400000;
  await search.fetch(request());
  assert.equal(calls, 4);
});

test("free quota errors, disabled search, invalid queries and origins fail closed", async (t) => {
  t.mock.method(globalThis, "fetch", () => { throw new Error("must not contact upstream"); });
  const env = {
    SEARCH_ENABLED: "true",
    PLACE_SEARCH: { idFromName: () => "one", get: () => ({ fetch: async () => { throw new Error("free quota exhausted"); } }) },
  };
  assert.equal((await worker.fetch(request(), env)).status, 503);
  assert.equal((await worker.fetch(request(), { SEARCH_ENABLED: "false" })).status, 503);
  assert.equal((await worker.fetch(request("a".repeat(151)), env)).status, 400);
  const external = new Request(request(), { headers: { Origin: "https://unrelated.test" } });
  assert.equal((await worker.fetch(external, env)).status, 403);
});
