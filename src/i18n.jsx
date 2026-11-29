import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { CURRENCIES } from "./data/currencies.js";
import { DESTINATIONS } from "./data/destinations.js";
import { createDemoPlan } from "./data/plan.js";
import { TRANSLATIONS } from "./data/translations.js";

const LANGUAGE_KEY = "ss_travel_planner_language";
export const LANGUAGES = {
  ko: { label: "한국어", locale: "ko-KR", currency: "KRW" },
  en: { label: "English", locale: "en-US", currency: "USD" },
  vi: { label: "Tiếng Việt", locale: "vi-VN", currency: "VND" },
};

const LanguageContext = createContext(null);

function initialLanguage() {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    if (Object.hasOwn(LANGUAGES, stored)) return stored;
  } catch {
    // The browser language can still be used if storage is blocked.
  }
  return navigator.languages
    ?.map((locale) => locale.split("-")[0])
    .find((code) => Object.hasOwn(LANGUAGES, code)) || "ko";
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage);
  const value = useMemo(() => {
    const { locale, currency } = LANGUAGES[language];
    const t = (message, values) => {
      const translation = language === "ko"
        ? message
        : TRANSLATIONS[message]?.[language === "en" ? 0 : 1] ?? message;
      return values
        ? translation.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match)
        : translation;
    };
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 12 });
    const regionNames = new Intl.DisplayNames(locale, { type: "region" });
    const currencyNames = new Intl.DisplayNames(locale, { type: "currency" });
    const countryName = (code) => code ? regionNames.of(code) : "";
    const countries = Object.keys(DESTINATIONS)
      .map((code) => [code, countryName(code)])
      .sort((a, b) => a[1].localeCompare(b[1], locale));
    const currencies = CURRENCIES.map((code) => [code, currencyNames.of(code)]);
    const moneyFormats = new Map();
    const money = (amount, code) => {
      if (!moneyFormats.has(code)) {
        moneyFormats.set(code, new Intl.NumberFormat(locale, {
          style: "currency",
          currency: code,
          currencyDisplay: "code",
          minimumFractionDigits: 0,
        }));
      }
      return moneyFormats.get(code).format(amount);
    };
    const demo = createDemoPlan();
    const demoPlan = {
      ...demo,
      title: t(demo.title),
      destination: t(demo.destination),
      items: Object.fromEntries(
        Object.entries(demo.items).map(([day, items]) => [
          day,
          items.map((item) => ({ ...item, place: t(item.place), memo: t(item.memo) })),
        ]),
      ),
    };
    return {
      language, locale, t, number: number.format, countryName, countries,
      currencies, money, demoPlan, defaultCurrency: currency,
    };
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = value.t("여정 · 나의 여행 플래너");
    document.querySelector('meta[name="description"]')?.setAttribute(
      "content",
      value.t("일정과 지도, 예산, 준비물을 한곳에서 관리하는 여행 플래너."),
    );
  }, [language, value]);

  const selectLanguage = (next) => {
    setLanguage(next);
    try {
      localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // The selection still applies to the open tab.
    }
  };

  return (
    <LanguageContext.Provider value={{ ...value, selectLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  return useContext(LanguageContext);
}
