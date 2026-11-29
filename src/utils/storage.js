import LZString from "lz-string";
import { CHECKLIST, PACKING_TEXT_LIMIT, createBlankPlan } from "../data/plan.js";
import { MAX_UNIT_RATE, isCurrency } from "../data/currencies.js";
import { DESTINATIONS } from "../data/destinations.js";
import { countryForDestination, normalizeCoordinates } from "./maps.js";

export const STORAGE_KEY = "ss_travel_planner_v1";
const text = (value, max = 1000) =>
  typeof value === "string" ? value.slice(0, max) : "";
const amount = (value, fallback = 0, max = 1e9) =>
  value !== null &&
  value !== "" &&
  typeof value !== "boolean" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0
    ? Math.min(Number(value), max)
    : fallback;
const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number(value.slice(0, 4)) >= 1900 &&
  Number(value.slice(0, 4)) <= 2100 &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

function uniqueId(value, fallback, used) {
  let id = text(value, 80) || fallback;
  let duplicate = 1;
  while (used.has(id)) {
    id = `${fallback}-${duplicate}`;
    duplicate += 1;
  }
  used.add(id);
  return id;
}

// URL, JSON 백업, 기존 v1 데이터를 같은 규칙으로 정규화합니다.
export function normalizePlan(raw) {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    !raw.items ||
    typeof raw.items !== "object" ||
    Array.isArray(raw.items)
  )
    throw new Error("여행 일정 파일 형식이 올바르지 않습니다.");
  const base = createBlankPlan();
  const legacy = !(Number(raw.version) >= 4);
  const destination = text(raw.destination, 60) || text(raw.cityHint, 60);
  const currency = isCurrency(raw.currency) ? raw.currency : legacy ? "JPY" : base.currency;
  const baseCurrency = isCurrency(raw.baseCurrency) ? raw.baseCurrency : base.baseCurrency;
  const rate = amount(raw.exchangeRate, null, MAX_UNIT_RATE);
  const items = {};
  const usedIds = new Set();
  for (let d = 1; d <= 14; d++) {
    const list = raw.items[d] ?? [];
    if (!Array.isArray(list)) throw new Error("일정 목록을 읽을 수 없습니다.");
    if (list.length > 200)
      throw new Error("하루 일정은 최대 200개까지 불러올 수 있습니다.");
    items[d] = list
      .filter(
        (x) =>
          x &&
          typeof x === "object" &&
          typeof x.place === "string" &&
          x.place.trim(),
      )
      .map((x, i) => {
        return {
          id: uniqueId(x.id, `item-${d}-${i}`, usedIds),
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : "",
          place: text(x.place, 150),
          category: ["spot", "food", "transit", "hotel"].includes(x.category)
            ? x.category
            : "spot",
          cost: amount(x.cost),
          memo: text(x.memo, 1000),
          ...normalizeCoordinates(x.lat, x.lng),
        };
      });
  }
  const packingIds = new Set();
  const packing = (Array.isArray(raw.packing) ? raw.packing : []).flatMap(
    (entry, index) => {
      const label = text(entry?.text, PACKING_TEXT_LIMIT).trim();
      if (!label) return [];
      return [{
        id: uniqueId(entry.id, `packing-${index}`, packingIds),
        text: label,
        done: entry.done === true,
      }];
    },
  );
  return {
    ...base,
    title: text(raw.title, 100) || base.title,
    destination: destination || (legacy ? "일본" : ""),
    country: typeof raw.country === "string" && Object.hasOwn(DESTINATIONS, raw.country)
      ? raw.country
      : legacy ? countryForDestination(destination || "일본") : "",
    daysCount: Math.min(
      14,
      Math.max(1, Math.floor(amount(raw.daysCount, 3, 14)) || 1),
    ),
    startDate: validDate(raw.startDate) ? raw.startDate : "",
    currency,
    baseCurrency,
    exchangeRate: currency === baseCurrency ? 1 : rate || (legacy ? 9.1 : null),
    budget: amount(raw.budget),
    travelers: Math.max(1, Math.floor(amount(raw.travelers, 1, 99))),
    isDemo: raw.isDemo === true,
    checklist: Object.fromEntries(
      CHECKLIST.map(({ id }) => [id, raw.checklist?.[id] === true]),
    ),
    packing,
    items,
  };
}
export function loadPlanFromUrl() {
  const compressed = new URLSearchParams(window.location.search).get("plan");
  if (!compressed) return null;
  if (compressed.length > 50000)
    throw new Error("공유 링크가 너무 깁니다. JSON 백업 파일을 이용해 주세요.");
  const decoded = LZString.decompressFromEncodedURIComponent(compressed);
  if (!decoded || decoded.length > 500000)
    throw new Error("공유 링크를 읽을 수 없습니다.");
  return normalizePlan(JSON.parse(decoded));
}
export function createShareUrl(plan) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  const snapshot = {
    ...plan,
    items: Object.fromEntries(
      Array.from({ length: plan.daysCount }, (_, i) => [
        i + 1,
        plan.items[i + 1] || [],
      ]),
    ),
  };
  url.searchParams.set(
    "plan",
    LZString.compressToEncodedURIComponent(JSON.stringify(snapshot)),
  );
  if (url.href.length > 16000)
    throw new Error(
      "일정이 길어 링크로 공유하기 어렵습니다. 백업 파일을 내려받아 공유해 주세요.",
    );
  return url.href;
}
export function savePlanToLocal(plan) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
export function loadPlanFromLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizePlan(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export function clearSharedUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("plan");
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}
