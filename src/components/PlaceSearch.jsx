import React, { useEffect, useRef, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { useI18n } from "../i18n.jsx";

export default function PlaceSearch({ query, destination, country, onSelect }) {
  const { t, language } = useI18n();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState("");
  const [retryUntil, setRetryUntil] = useState(0);
  const [nearby, setNearby] = useState(true);
  const active = useRef(null);
  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);
  useEffect(() => {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setResults(null);
    setMessage("");
  }, [query, destination, country, language, nearby]);

  const search = async () => {
    if (!query.trim() || loading) return;
    if (Date.now() < retryUntil) {
      setMessage("검색이 몰리고 있어요. 잠시 뒤 검색 버튼을 다시 눌러 주세요.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setResults(null);
    setMessage("");
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const configResponse = await fetch(`${import.meta.env.BASE_URL}place-search-config.json`, {
        cache: "no-store", signal: controller.signal,
      });
      if (!configResponse.ok) throw new Error("configuration");
      const config = await configResponse.json();
      if (active.current !== controller) return;
      if (!config.endpoint) {
        setMessage("이 사이트의 이름 검색을 준비 중이에요. 지도에서 위치를 선택해 주세요.");
        return;
      }
      const endpoint = new URL(config.endpoint, window.location.origin);
      if (!config.endpoint || !["https:", "http:"].includes(endpoint.protocol)) throw new Error("configuration");
      endpoint.searchParams.set("q", query.trim());
      endpoint.searchParams.set("language", language);
      if (nearby) {
        endpoint.searchParams.set("city", destination);
        endpoint.searchParams.set("country", country);
      }
      const response = await fetch(endpoint, { signal: controller.signal, credentials: "omit" });
      if (active.current !== controller) return;
      if (response.status === 429) {
        const seconds = Math.min(86400, Math.max(2, Number(response.headers.get("Retry-After")) || 2));
        setRetryUntil(Date.now() + seconds * 1000);
        setMessage(seconds > 60
          ? "오늘의 무료 검색 한도에 도달했어요. 지도에서 위치를 선택해 주세요."
          : "검색이 몰리고 있어요. 잠시 뒤 검색 버튼을 다시 눌러 주세요.");
        return;
      }
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      if (active.current !== controller) return;
      if (!Array.isArray(data.results)) throw new Error("configuration");
      setResults(data.results.filter((result) =>
        typeof result.name === "string" && typeof result.address === "string" &&
        Number.isFinite(result.lat) && Math.abs(result.lat) <= 90 &&
        Number.isFinite(result.lng) && Math.abs(result.lng) <= 180,
      ).slice(0, 6));
    } catch {
      if (active.current === controller && !controller.signal.aborted) {
        setMessage("장소 검색에 연결하지 못했어요. 지도를 눌러 위치를 선택하거나 Google 지도에서 찾아보세요.");
      } else if (active.current === controller) {
        setMessage("검색 시간이 초과됐어요. 검색 버튼을 다시 눌러 주세요.");
      }
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) setLoading(false);
    }
  };

  return (
    <div className="place-search">
      <div className="place-search-actions">
        <button type="button" className="btn secondary" onClick={search} disabled={loading || !query.trim()}>
          <Search size={15} /> {t(loading ? "장소 검색 중…" : "이름으로 위치 검색")}
        </button>
        <label className="place-search-nearby">
          <input type="checkbox" checked={nearby} onChange={(event) => setNearby(event.target.checked)} />
          {t("여행지 기준 검색")}
        </label>
      </div>
      <p className="place-search-hint">{t("장소 이름을 입력하고 검색한 뒤, 주소를 확인해 선택하세요.")}</p>
      <div role="status" aria-live="polite">
        {message && <p className="place-search-hint">{t(message)}</p>}
        {results?.length === 0 && <p className="place-search-hint">{t("검색 결과가 없어요. 현지어 이름이나 도시를 포함한 주소로 다시 검색해 주세요.")}</p>}
        {results?.length > 0 && <p className="sr-only">{t("검색 결과 {count}개", { count: results.length })}</p>}
      </div>
      {results?.length > 0 && (
        <ul className="place-search-results" aria-label={t("장소 검색 결과")}>
          {results.map((result, index) => (
            <li key={`${result.lat},${result.lng},${index}`}>
              <button type="button" onClick={() => { active.current = null; setResults(null); onSelect(result); }}>
                <MapPin size={16} aria-hidden="true" />
                <span><strong>{result.name}</strong><small>{result.address}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="place-search-credit">
        {t("검색 데이터")} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>
        {" · "}<a href="https://operations.osmfoundation.org/policies/nominatim/" target="_blank" rel="noopener noreferrer">{t("검색 이용 조건")}</a>
      </p>
    </div>
  );
}
