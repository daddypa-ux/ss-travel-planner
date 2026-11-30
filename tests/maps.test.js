import test from "node:test";
import assert from "node:assert/strict";
import { localizeMapStyle, mapLabelField } from "../src/utils/maps.js";

const style = {
  version: 8,
  layers: [
    { id: "water", type: "fill" },
    { id: "place_city", type: "symbol", layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]] } },
    { id: "poi", type: "symbol", layout: { "text-field": "{name:latin}\n{name:nonlatin}", "text-size": 12 } },
    { id: "road_shield", type: "symbol", layout: { "text-field": "{ref}" } },
    { id: "housenumber", type: "symbol", layout: { "text-field": "{housenumber}" } },
  ],
};

test("map labels use the selected language with a local-name fallback", () => {
  const { style: localized, labelLayers } = localizeMapStyle(style, "ko");
  assert.deepEqual(labelLayers, ["place_city", "poi"]);
  assert.deepEqual(localized.layers[1].layout["text-field"], mapLabelField("ko"));
  assert.equal(localized.layers[2].layout["text-size"], 12);
  assert.equal(localized.layers[3].layout["text-field"], "{ref}");
  assert.equal(localized.layers[4].layout["text-field"], "{housenumber}");
  assert.deepEqual(mapLabelField("vi"), ["coalesce", ["get", "name:vi"], ["get", "name"]]);
  assert.equal(style.layers[1].layout["text-field"][1][1], "name:en", "source style is not mutated");
});
