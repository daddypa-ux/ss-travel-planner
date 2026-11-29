import test from "node:test";
import assert from "node:assert/strict";
import {
  createBlankPlan,
  createDemoPlan,
  totalFor,
  visibleItems,
  dayDate,
} from "../src/data/plan.js";
import {
  normalizePlan,
  createShareUrl,
  loadPlanFromUrl,
  loadPlanFromLocal,
  savePlanToLocal,
  STORAGE_KEY,
} from "../src/utils/storage.js";
import { parseCoordinates } from "../src/utils/maps.js";
import { loadTrips, removeTrip, saveTrip } from "../src/utils/trips.js";

const local = new Map();
globalThis.localStorage = {
  getItem: (key) => local.get(key) ?? null,
  setItem: (key, value) => local.set(key, value),
  removeItem: (key) => local.delete(key),
  key: (index) => [...local.keys()][index] ?? null,
  get length() { return local.size; },
};
globalThis.window = {
  location: { href: "https://example.test/planner?other=1", search: "" },
};

test("v1 기존 일정 및 링크에 필드가 없어도 예산과 장소를 보존한다", () => {
  const p = normalizePlan({
    title: "원래 일정",
    daysCount: 3,
    exchangeRate: 9.1,
    items: {
      1: [
        {
          id: "old",
          time: "13:00",
          place: "교토",
          category: "spot",
          cost: 2100,
          memo: "보존할 메모",
        },
      ],
    },
  });
  assert.equal(p.title, "원래 일정");
  assert.equal(p.items[1][0].cost, 2100);
  assert.equal(p.items[1][0].memo, "보존할 메모");
  assert.equal(p.daysCount, 3);
  assert.equal(p.exchangeRate, 9.1);
  assert.equal(p.currency, "JPY");
  assert.equal(p.baseCurrency, "KRW");
  assert.equal(p.items[14].length, 0);
  assert.deepEqual(p.packing, []);
});
test("일정 정규화를 반복해도 ID가 바뀌지 않고 중복 ID는 구분된다", () => {
  const raw = createBlankPlan();
  raw.items[1] = [
    { id: "same", place: "A" },
    { id: "same", place: "B" },
  ];
  const once = normalizePlan(raw);
  const twice = normalizePlan(once);
  assert.equal(new Set(once.items[1].map((x) => x.id)).size, 2);
  assert.deepEqual(once.items, twice.items);
});
test("잘못된 형식을 거부하고 음수·비정상 값과 날짜를 정규화한다", () => {
  assert.throws(() => normalizePlan(null));
  assert.throws(() => normalizePlan({ items: { 1: "bad" } }));
  const raw = {
    ...createBlankPlan(),
    version: 3,
    currency: undefined,
    baseCurrency: undefined,
    exchangeRate: null,
    startDate: "2026-02-30",
    daysCount: 100,
    travelers: -2,
    items: {
      1: [{ place: "A", cost: -150, category: "invalid", time: "27:70" }],
    },
  };
  const p = normalizePlan(raw);
  assert.equal(p.startDate, "");
  assert.equal(p.exchangeRate, 9.1);
  assert.equal(p.daysCount, 14);
  assert.equal(p.travelers, 1);
  assert.equal(p.items[1][0].cost, 0);
  assert.equal(p.items[1][0].time, "");
  assert.equal(p.items[1][0].category, "spot");
});
test("여행 기간을 줄이면 숨겨진 일정은 합계에서 제외되지만 원본에는 보관된다", () => {
  const p = createDemoPlan();
  assert.equal(totalFor(visibleItems(p)), 35500);
  p.daysCount = 1;
  assert.equal(totalFor(visibleItems(p)), 18300);
  assert.equal(p.items[3].length, 2);
});
test("공유 링크는 선택한 여행 기간만 포함하고 정상 복원된다", () => {
  const p = createDemoPlan();
  p.daysCount = 1;
  p.startDate = "2026-12-15";
  const url = new URL(createShareUrl(p));
  window.location.search = url.search;
  const restored = loadPlanFromUrl();
  assert.equal(restored.startDate, "2026-12-15");
  assert.equal(restored.items[1].length, 5);
  assert.equal(restored.items[3].length, 0);
  assert.equal(totalFor(visibleItems(restored)), 18300);
  window.location.search = "?plan=invalid";
  assert.throws(() => loadPlanFromUrl());
  window.location.search = "";
});
test("저장 성공·실패를 구분하고 손상된 로컬 데이터로 충돌하지 않는다", () => {
  assert.equal(savePlanToLocal(createDemoPlan()), true);
  assert.equal(loadPlanFromLocal().title, createDemoPlan().title);
  local.set(STORAGE_KEY, "{broken");
  assert.equal(loadPlanFromLocal(), null);
  const original = localStorage.setItem;
  localStorage.setItem = () => {
    throw new Error("quota");
  };
  assert.equal(savePlanToLocal(createBlankPlan()), false);
  localStorage.setItem = original;
});
test("여행 날짜는 월말과 연말을 넘어 정확히 표시된다", () => {
  assert.equal(
    dayDate("2026-12-31", 2, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }),
    "2027. 01. 01.",
  );
});
test("핀 좌표는 두 값이 모두 유효해야 하며 0도 보존한다", () => {
  assert.deepEqual(parseCoordinates(" 0， -0.5 "), { lat: 0, lng: -0.5 });
  assert.deepEqual(parseCoordinates("1e-7, 180"), { lat: 0.0000001, lng: 180 });
  for (const input of ["34.7", ",135.5", "91,135.5", "34.7,181", "NaN,0", "1,2,3"]) {
    assert.equal(parseCoordinates(input), null);
  }
  const normalized = normalizePlan({
    items: { 1: [
      { place: "A", lat: null, lng: 135 },
      { place: "B", lat: 34.7, lng: false },
      { place: "C", lat: 0, lng: "0" },
    ] },
  });
  assert.equal("lat" in normalized.items[1][0], false);
  assert.equal("lng" in normalized.items[1][1], false);
  assert.equal(normalized.items[1][2].lat, 0);
  assert.equal(normalized.items[1][2].lng, 0);
});
test("도시 힌트, 지도 핀과 사용자 준비물은 저장·백업·공유에서 보존된다", () => {
  const normalized = normalizePlan({
    cityHint: "교토",
    daysCount: 1,
    checklist: { flight: true },
    items: { 1: [{ place: "교토역", lat: "34.9858", lng: "135.7588" }], 2: [{ place: "보관된 일정", lat: 35, lng: 135 }] },
    packing: [
      { id: "duplicate", text: " 우산 ", done: true },
      { id: "duplicate", text: "변환 플러그", done: false },
      { id: "blank", text: " " },
    ],
  });
  assert.equal(normalized.destination, "교토");
  assert.equal(normalized.checklist.flight, true);
  assert.equal(normalized.items[1][0].lat, 34.9858);
  assert.equal(normalized.items[1][0].lng, 135.7588);
  assert.deepEqual(normalized.packing.map(({ text, done }) => [text, done]), [["우산", true], ["변환 플러그", false]]);
  assert.notEqual(normalized.packing[0].id, normalized.packing[1].id);
  assert.deepEqual(normalizePlan(JSON.parse(JSON.stringify(normalized))), normalized);
  assert.equal(savePlanToLocal(normalized), true);
  assert.deepEqual(loadPlanFromLocal(), normalized);
  try {
    window.location.search = new URL(createShareUrl(normalized)).search;
    const shared = loadPlanFromUrl();
    assert.deepEqual(shared.items[1], normalized.items[1]);
    assert.deepEqual(shared.items[2], []);
    assert.deepEqual(shared.packing, normalized.packing);
  } finally {
    window.location.search = "";
  }
});

test("여행 보관함에서 기존 단일 여행과 새 여행을 함께 열고 각각 저장한다", () => {
  local.clear();
  const legacyPlan = {
    version: 3,
    title: "교토 여행",
    destination: "교토",
    exchangeRate: 9.3425,
    items: { 1: [{ place: "교토역", cost: 1500, lat: 34.9858, lng: 135.7588 }] },
  };
  local.set(STORAGE_KEY, JSON.stringify(legacyPlan));
  const [legacy] = loadTrips();
  assert.equal(legacy.plan.country, "JP");
  assert.equal(legacy.plan.currency, "JPY");
  assert.equal(legacy.plan.exchangeRate, 9.3425);

  const danang = {
    ...createBlankPlan(),
    title: "다낭",
    country: "VN",
    destination: "다낭",
    currency: "VND",
    exchangeRate: null,
  };
  assert.equal(saveTrip({ id: "danang", plan: danang, updatedAt: 1 }), true);
  const trips = loadTrips();
  assert.deepEqual(trips.map((trip) => trip.plan.title), ["다낭", "교토 여행"]);
  assert.equal(trips[0].plan.exchangeRate, null);
  assert.equal(trips[1].plan.items[1][0].cost, 1500);
  assert.equal(trips[1].plan.items[1][0].lng, 135.7588);
  assert.equal(removeTrip("danang"), true);
  assert.equal(loadTrips().length, 1);
  assert.equal(local.get(STORAGE_KEY), JSON.stringify(legacyPlan));
});

test("여행 통화 및 수동 환율은 공유 링크에서 원래 금액과 함께 복원된다", () => {
  const plan = {
    ...createBlankPlan("USD"),
    country: "VN",
    destination: "다낭",
    currency: "VND",
    exchangeRate: 0.00004,
    budget: 9_000_000,
    items: { 1: [{ place: "미케비치", cost: 250_500, lat: 16.055, lng: 108.246 }] },
  };
  window.location.search = new URL(createShareUrl(plan)).search;
  try {
    const shared = loadPlanFromUrl();
    assert.equal(shared.country, "VN");
    assert.equal(shared.currency, "VND");
    assert.equal(shared.baseCurrency, "USD");
    assert.equal(shared.exchangeRate, 0.00004);
    assert.equal(shared.budget, 9_000_000);
    assert.equal(totalFor(visibleItems(shared)), 250_500);
  } finally {
    window.location.search = "";
  }
});
