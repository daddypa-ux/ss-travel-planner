import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, LocateFixed, MapPin } from "lucide-react";
import { useI18n } from "../i18n.jsx";
import { googleMapsSearch } from "../utils/maps.js";

const MAP_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const MAP_CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

function framePins(map, pins, view) {
  map.closePopup();
  if (pins.length > 1) {
    map.fitBounds(pins.map((pin) => [pin.lat, pin.lng]), {
      padding: [34, 34],
      maxZoom: 15,
      animate: false,
    });
  } else if (pins.length === 1) {
    map.setView([pins[0].lat, pins[0].lng], 15, { animate: false });
  } else {
    map.setView(view.center, view.zoom, { animate: false });
  }
}

function makeMarker(L, pin, picker, t) {
  const circle = document.createElement("span");
  circle.className = `trip-map-pin ${pin.category || "spot"}`;
  circle.textContent = picker ? "•" : pin.number;
  const title = picker ? t("선택한 위치") : `${pin.number}. ${pin.place}`;
  const marker = L.marker([pin.lat, pin.lng], {
    title,
    keyboard: !picker,
    interactive: !picker,
    icon: L.divIcon({
      className: "trip-map-pin-icon",
      html: circle,
      iconSize: [29, 29],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    }),
  });
  if (picker) return marker;

  const popup = document.createElement("div");
  popup.className = "trip-map-popup";
  const name = document.createElement("strong");
  name.textContent = title;
  const time = document.createElement("span");
  time.textContent = pin.time || t("시간 미정");
  const link = document.createElement("a");
  link.textContent = t("Google 지도에서 보기 ↗");
  link.href = googleMapsSearch(`${pin.lat},${pin.lng}`);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  popup.append(name, time, link);
  return marker.bindPopup(popup, { maxWidth: 240 });
}

export default function TripMap({ label, view, pins, focus, onPick, externalQuery }) {
  const { t } = useI18n();
  const container = useRef(null);
  const framed = useRef(false);
  const [engine, setEngine] = useState(null);
  const [mapError, setMapError] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [hasOverview, setHasOverview] = useState(false);
  const picker = Boolean(onPick);

  useEffect(() => {
    let cancelled = false;
    let map;
    let resize;
    let tiles;
    Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")])
      .then(([L]) => {
        if (cancelled) return;
        map = L.map(container.current, {
          scrollWheelZoom: false,
          doubleClickZoom: !picker,
          zoomControl: false,
          minZoom: 2,
          maxZoom: 18,
        });
        L.control.zoom().addTo(map);
        map.attributionControl.setPrefix(false);

        tiles = L.tileLayer(MAP_TILES, {
          attribution: MAP_CREDIT,
          maxNativeZoom: 18,
          updateWhenIdle: true,
          referrerPolicy: "strict-origin-when-cross-origin",
        });
        let failed = false;
        tiles.on("loading", () => {
          failed = false;
        });
        tiles.on("tileerror", () => {
          failed = true;
        });
        tiles.on("load", () => {
          if (!cancelled) setTileError(failed);
        });
        tiles.addTo(map);

        if (typeof ResizeObserver !== "undefined") {
          resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
          resize.observe(container.current);
        }
        setEngine({
          L,
          map,
          layers: L.layerGroup().addTo(map),
          markers: new Map(),
        });
      })
      .catch(() => {
        if (!cancelled) setMapError(true);
      });

    return () => {
      cancelled = true;
      framed.current = false;
      resize?.disconnect();
      tiles?.off();
      map?.remove();
    };
  }, [picker]);

  useEffect(() => {
    if (!engine) return;
    for (const [selector, label] of [
      [".leaflet-control-zoom-in", t("지도 확대")],
      [".leaflet-control-zoom-out", t("지도 축소")],
    ]) {
      const button = container.current.querySelector(selector);
      button?.setAttribute("title", label);
      button?.setAttribute("aria-label", label);
    }
  }, [engine, t]);

  useEffect(() => {
    if (!tileError || !engine) return;
    const { map, L } = engine;
    let cancelled = false;
    let overview;
    import("../data/world-overview.json")
      .then(({ default: data }) => {
        if (cancelled) return;
        const pane = map.getPane("worldOverview") || map.createPane("worldOverview");
        pane.style.zIndex = "190";
        pane.style.pointerEvents = "none";
        overview = L.geoJSON(data, {
          pane: "worldOverview",
          interactive: false,
          attribution: '<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a>',
          style: { color: "#86a497", weight: 1, fillColor: "#ceddc9", fillOpacity: 1 },
        }).addTo(map);
        setHasOverview(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      overview?.remove();
    };
  }, [tileError, engine]);

  useEffect(() => {
    if (!engine) return;
    const { L, map, layers, markers } = engine;
    layers.clearLayers();
    markers.clear();

    if (!picker || !framed.current) {
      framePins(map, pins, view);
      framed.current = true;
    }
    if (!picker && pins.length > 1) {
      L.polyline(pins.map((pin) => [pin.lat, pin.lng]), {
        interactive: false,
        dashArray: "5 7",
        color: "#17665a",
        weight: 3,
      }).addTo(layers);
    }
    for (const pin of pins) {
      const marker = makeMarker(L, pin, picker, t).addTo(layers);
      markers.set(pin.id, marker);
      if (!picker) {
        marker.getElement()?.setAttribute("aria-label", `${pin.number}. ${pin.place}`);
      }
    }
  }, [engine, pins, view, picker, t]);

  useEffect(() => {
    if (!engine || !onPick) return;
    const pick = ({ latlng }) => onPick(latlng.wrap());
    engine.map.on("click", pick);
    return () => engine.map.off("click", pick);
  }, [engine, onPick]);

  useEffect(() => {
    if (!engine || !focus) return;
    const marker = engine.markers.get(focus.id);
    if (marker) {
      engine.map.setView(marker.getLatLng(), 15, { animate: false });
      marker.openPopup();
      marker.getElement()?.focus({ preventScroll: true });
    }
  }, [engine, focus]);

  return (
    <div className={`trip-map ${picker ? "pin-picker" : ""}`}>
      <div className="map-window">
        <div
          ref={container}
          className="map-canvas"
          role="region"
          aria-label={label}
        />
        {!engine && (
          <p className="map-loading" role="status">
            {mapError
              ? t("지도를 열지 못했어요. Google 지도 검색을 이용해 주세요.")
              : t("지도를 불러오는 중…")}
          </p>
        )}
      </div>
      {tileError && (
        <p className="map-status" role="status">
          {hasOverview
            ? t("상세 지도가 연결되지 않아 기본 지도를 표시합니다.")
            : t("일부 지도 배경을 불러오지 못했어요. 위치는 Google 지도에서 확인할 수 있어요.")}
        </p>
      )}
      <div className="map-tools">
        {engine && picker && (
          <button type="button" className="text-btn map-tool"
            onClick={() => onPick(engine.map.getCenter().wrap())}
          >
            <MapPin size={14} /> {t("지도 중심에 핀 찍기")}
          </button>
        )}
        {engine && !picker && pins.length > 0 && (
          <button type="button" className="text-btn map-tool"
            onClick={() => framePins(engine.map, pins, view)}
          >
            <LocateFixed size={14} /> {t("전체 핀 보기")}
          </button>
        )}
        {!picker && (
          <a className="text-btn map-tool"
            href={externalQuery ? googleMapsSearch(externalQuery) : "https://www.google.com/maps"}
            target="_blank" rel="noopener noreferrer"
          >
            {t("Google 지도 열기")} <ArrowUpRight size={14} />
          </a>
        )}
        {engine && (
          <a className="map-report" href="https://www.openstreetmap.org/fixthemap"
            target="_blank" rel="noopener noreferrer"
          >
            {t("지도 오류 신고")}
          </a>
        )}
      </div>
    </div>
  );
}
