import test from "node:test";
import assert from "node:assert/strict";
import { createPlaceHandler } from "../api/places.js";

const env = { VERCEL_PROJECT_PRODUCTION_URL: "planner.example" };
const request = (q, headers = {}) => new Request(
  "https://planner.example/api/places?q=" + encodeURIComponent(q) + "&language=ko&country=jp", { headers });
const fixture = [{ name: "오사카역", display_name: "오사카역, 일본", lat: "34.7025", lon: "135.4959" }];

test("Vercel relay serializes, rate-limits, caches, and sets CDN caching", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(url.searchParams.get("accept-language"), "ko");
    assert.match(options.headers["User-Agent"], /SSConnectLabTravelPlanner.*planner\.example/);
    return Response.json(fixture);
  });
  const handle = createPlaceHandler(env);
  const [first, second] = await Promise.all([handle(request("a")), handle(request("b"))]);
  assert.deepEqual([first.status, second.status], [200, 429]);
  assert.match(first.headers.get("Cache-Control"), /s-maxage=604800/);
  assert.equal(second.headers.get("Cache-Control"), "no-store");
  assert.deepEqual((await first.json()).results[0], { name: "오사카역", address: "오사카역, 일본", lat: 34.7025, lng: 135.4959 });
  assert.equal((await handle(request("a"))).status, 200, "cached result skips the gate");
  assert.equal(calls, 1);
});

test("Vercel relay rejects other origins and invalid input, honours provider cooldown", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return new Response("x", { status: 429 }); });
  const handle = createPlaceHandler(env);
  assert.equal((await handle(request("a", { Origin: "https://evil.example" }))).status, 403);
  assert.equal((await handle(request(""))).status, 400);
  assert.equal((await handle(request("a", { Origin: "https://planner.example" }))).status, 503);
  assert.equal((await handle(request("b"))).status, 429);
  assert.equal(calls, 1);
  assert.equal((await createPlaceHandler({ SEARCH_ENABLED: "false" })(request("a"))).status, 503);
});
