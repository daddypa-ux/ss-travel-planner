import { DESTINATIONS } from "./destinations.js";

const common = ["AUD", "CAD", "EUR", "GBP", "JPY", "KRW", "USD", "VND"];
export const CURRENCIES = [...new Set([
  ...common,
  ...(Intl.supportedValuesOf?.("currency") || []),
  ...Object.values(DESTINATIONS).map((entry) => entry[3]).filter(Boolean),
])].filter((code) => code !== "XXX").sort();

export const MAX_UNIT_RATE = 1_000_000;

export function isCurrency(code) {
  return CURRENCIES.includes(code);
}

export function rateUnits(currency) {
  if (currency === "JPY") return 100;
  if (["VND", "IDR", "KRW", "KHR", "LAK"].includes(currency)) return 1000;
  return 1;
}
