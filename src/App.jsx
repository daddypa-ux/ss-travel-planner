import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FolderOpen,
  Map,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plane,
  Plus,
  Printer,
  Route,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Ticket,
  Trash2,
  TrainFront,
  Upload,
  Smartphone,
  Users,
  Utensils,
  Wallet,
  X,
  BedDouble,
  CircleHelp,
} from "lucide-react";
import {
  CHECKLIST,
  PACKING_TEXT_LIMIT,
  dayDate,
  totalFor,
  visibleItems,
} from "./data/plan";
import { rateUnits } from "./data/currencies";
import {
  clearSharedUrl,
  createShareUrl,
  loadPlanFromUrl,
  normalizePlan,
} from "./utils/storage";
import {
  isTripStorageKey, loadActiveTripId, loadTrips, removeTrip,
  saveActiveTripId, saveTrip, sortTrips,
} from "./utils/trips";
import { findMatchingAffiliate, ESSENTIAL_LINKS } from "./data/affiliateLinks";
import {
  googleMapsDirections, googleMapsSearch, mapViewFor, parseCoordinates, placeQuery,
} from "./utils/maps";
import { LANGUAGES, useI18n } from "./i18n";
import Modal from "./components/Modal";
import TripEditor from "./components/TripEditor";
import TripLibrary from "./components/TripLibrary";
import TripMap, { preloadMapEngine } from "./components/TripMap";
import PlaceSearch from "./components/PlaceSearch";

const CATEGORIES = [
  { id: "spot", label: "관광 · 명소", short: "관광", icon: MapPin },
  { id: "food", label: "맛집 · 카페", short: "식비", icon: Utensils },
  { id: "transit", label: "교통 · 이동", short: "교통", icon: TrainFront },
  { id: "hotel", label: "숙소 · 휴식", short: "숙박", icon: BedDouble },
];
const NAV = [
  { id: "itinerary", label: "일정 · 지도", icon: Map },
  { id: "budget", label: "예산 관리", icon: Wallet },
  { id: "checklist", label: "준비 체크리스트", icon: CheckCheck },
];
const BLOG_URL = "https://m.blog.naver.com/PostList.naver?blogId=ss-connect-lab&tab=1";
const BACKUP_BLOG_KEY = "ss_travel_planner_backup_blog_attempted";
const SHARE_BLOG_KEY = "ss_travel_planner_share_blog_attempted";

function blogNotOpened(key) {
  try {
    return sessionStorage.getItem(key) !== "1";
  } catch {
    return true;
  }
}

function openBlogOnce(key) {
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    // The open planner still remembers this in component state.
  }
  window.open(BLOG_URL, "_blank", "noopener,noreferrer");
}

function BlogLink() {
  const { t } = useI18n();
  return (
    <a
      className="btn secondary compact blog-link"
      href={BLOG_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="blog-link-label">{t("SS CONNECT LAB 블로그")}</span>
      <span className="blog-link-short">{t("여행 블로그")}</span>
      <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only">{t("(새 탭)")}</span>
    </a>
  );
}

function initialSharedPlan() {
  try {
    return { plan: loadPlanFromUrl() };
  } catch {
    return {
      plan: null,
      error: "공유 링크를 읽지 못했어요. 저장한 여행이나 예시를 표시합니다.",
    };
  }
}
function ItemEditor({
  item,
  day,
  destination,
  country,
  currency,
  nearbyPin,
  startWithPin,
  onClose,
  onSave,
}) {
  const { t, countryName } = useI18n();
  const [form, setForm] = useState(
    item || { place: "", time: "10:00", category: "spot", cost: "", memo: "" },
  );
  const existingPin = item?.lat !== undefined ? item : null;
  const [pinOpen, setPinOpen] = useState(Boolean(startWithPin || existingPin));
  const [pickerOpen, setPickerOpen] = useState(Boolean(startWithPin));
  const [coordinates, setCoordinates] = useState(
    existingPin ? `${existingPin.lat}, ${existingPin.lng}` : "",
  );
  const [coordinateError, setCoordinateError] = useState(false);
  const coordinateInput = useRef(null);
  const location = useMemo(() => parseCoordinates(coordinates), [coordinates]);
  const pickerPins = useMemo(
    () => location ? [{ ...location, id: "selected", category: form.category }] : [],
    [location, form.category],
  );
  const pickerView = useMemo(
    () => mapViewFor(destination, existingPin || nearbyPin, country),
    [destination, existingPin, nearbyPin, country],
  );
  const setPin = ({ lat, lng }) => {
    setCoordinates(`${Number(lat.toFixed(6))}, ${Number(lng.toFixed(6))}`);
    setCoordinateError(false);
  };
  const field = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  return (
    <Modal
      title={t(item ? "일정 수정하기" : "일정 추가")}
      subtitle={t("{day}일차", { day })}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.place.trim()) return;
          if (coordinates.trim() && !location) {
            setCoordinateError(true);
            if (pinOpen) coordinateInput.current?.focus();
            else setPinOpen(true);
            return;
          }
          onSave({
            id: item?.id || crypto.randomUUID(),
            time: form.time,
            place: form.place.trim(),
            category: form.category,
            memo: form.memo.trim(),
            cost: Number(form.cost) || 0,
            ...location,
          });
        }}
      >
        <label className="field place-input">
          {t("장소 · 일정 이름")}
          <input
            autoFocus
            required
            maxLength={150}
            name="place"
            value={form.place}
            onChange={field}
            placeholder={t("어디로 떠나볼까요?")}
          />
        </label>
        <PlaceSearch
          query={form.place}
          destination={destination}
          country={country}
          onSelect={(result) => {
            setForm((previous) => ({ ...previous, place: result.name.slice(0, 150) }));
            setPin(result);
            setPinOpen(true);
            setPickerOpen(true);
          }}
        />
        <a
          className="text-btn place-lookup"
          href={googleMapsSearch(placeQuery(form.place, destination, countryName(country)))}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Search size={14} /> {t("Google 지도에서 장소 검색")} <ArrowUpRight size={13} />
        </a>
        <fieldset className="category-picker">
          <legend>{t("카테고리")}</legend>
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c.id}
              className={form.category === c.id ? `selected ${c.id}` : ""}
              aria-pressed={form.category === c.id}
              onClick={() => setForm({ ...form, category: c.id })}
            >
              <c.icon size={17} />
              {t(c.label)}
            </button>
          ))}
        </fieldset>
        <div className="form-row">
          <label className="field">
            {t("시간")}
            <input type="time" name="time" value={form.time} onChange={field} />
          </label>
          <label className="field">
            {t("예상 비용 ({currency})", { currency })}
            <input
              type="number"
              min="0"
              max="1000000000"
              step="any"
              name="cost"
              value={form.cost}
              onChange={field}
              placeholder="0"
            />
          </label>
        </div>
        <div className="pin-fieldset">
          <button
            type="button"
            className="pin-field-toggle"
            aria-expanded={pinOpen}
            aria-controls="item-location"
            onClick={() => setPinOpen(!pinOpen)}
          >
            <MapPin size={16} />
            <strong>{t("지도 핀")}</strong>
            <span>{location ? t("등록됨") : t("선택")}</span>
            <ChevronDown size={16} />
          </button>
          <div id="item-location" hidden={!pinOpen} className="pin-field-body">
            <div className="pin-field-actions">
              <button
                type="button"
                className="text-btn"
                aria-expanded={pickerOpen}
                onClick={() => setPickerOpen(!pickerOpen)}
              >
                {pickerOpen ? t("지도 접기") : t("지도에서 위치 선택")}
              </button>
            </div>
            {pinOpen && pickerOpen && (
              <TripMap
                label={t("핀 위치 선택 지도")}
                view={pickerView}
                pins={pickerPins}
                onPick={setPin}
              />
            )}
            <label className="field">
              {t("위도, 경도")}
              <input
                ref={coordinateInput}
                value={coordinates}
                onChange={(e) => {
                  setCoordinates(e.target.value);
                  setCoordinateError(false);
                }}
                maxLength={64}
                aria-invalid={coordinateError || undefined}
                aria-describedby={
                  coordinateError ? "coordinate-error" : "coordinate-help"
                }
                autoComplete="off"
                placeholder={t("예: 34.687378, 135.525844")}
              />
            </label>
            <div className="pin-coordinate-note">
              <p id="coordinate-help">{t("지도를 누르거나 위도와 경도를 붙여넣으세요.")}</p>
              {coordinates && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setCoordinates("");
                    setCoordinateError(false);
                  }}
                >
                  {t("핀 지우기")}
                </button>
              )}
            </div>
            {coordinateError && (
              <p id="coordinate-error" className="field-error" role="alert">
                {t("쉼표로 나눈 위도·경도를 입력해 주세요. 위도는 −90~90, 경도는 −180~180입니다.")}
              </p>
            )}
          </div>
        </div>
        <label className="field">
          {t("메모")} <span className="optional">{t("선택")}</span>
          <textarea
            name="memo"
            maxLength={1000}
            rows={3}
            value={form.memo}
            onChange={field}
            placeholder={t("예약 정보, 이동 방법, 기억하고 싶은 것")}
          />
        </label>
        <p className="form-hint">
          {t("비용은 동행 전체의 합계로 입력하면 예산을 일관되게 관리할 수 있어요.")}
        </p>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t("취소")}
          </button>
          <button className="btn primary" type="submit">
            <Check size={16} />
            {item ? t("수정 완료") : t("일정에 추가")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export default function App() {
  const { t, language, locale, selectLanguage, countryName, money, number, demoPlan } = useI18n();
  const [initial] = useState(initialSharedPlan);
  const [sharedPlan, setSharedPlan] = useState(initial.plan);
  const [trips, setTrips] = useState(loadTrips);
  const [activeId, setActiveId] = useState(loadActiveTripId);
  const activeTrip = trips.find((trip) => trip.id === activeId) || trips[0];
  const plan = sharedPlan || activeTrip?.plan || demoPlan;
  const shared = Boolean(sharedPlan);
  const saved = activeTrip?.saved ?? true;
  const [tab, setTab] = useState("itinerary");
  const [selectedDay, setActiveDay] = useState(1);
  const activeDay = Math.min(selectedDay, plan.daysCount);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(
    initial.error ? { text: initial.error } : null,
  );
  const fileRef = useRef(null);
  const [menu, setMenu] = useState(false);
  const [openBlogOnBackup, setOpenBlogOnBackup] = useState(() => blogNotOpened(BACKUP_BLOG_KEY));
  const [openBlogOnShare, setOpenBlogOnShare] = useState(() => blogNotOpened(SHARE_BLOG_KEY));
  const backupBlogNote = openBlogOnBackup
    ? t("첫 백업 다운로드 시 SS CONNECT LAB 여행 블로그가 새 탭으로 열립니다.")
    : null;
  const printRequested = useRef(false);
  const [showPrintBlog, setShowPrintBlog] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [standalone, setStandalone] = useState(() =>
    window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
  useEffect(() => {
    const ready = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installed = () => {
      setInstallPrompt(null);
      setStandalone(true);
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  useEffect(() => preloadMapEngine(), []);
  const [search, setSearch] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [mapFocus, setMapFocus] = useState(null);
  const [packingText, setPackingText] = useState("");
  const mapPanel = useRef(null);
  const primaryColumn = useRef(null);
  useEffect(() => {
    const refresh = (event) => {
      if (event.storageArea !== localStorage || !isTripStorageKey(event.key)) return;
      const records = loadTrips();
      setTrips((previous) => {
        const unsaved = previous.filter((trip) => !trip.saved);
        return sortTrips([
          ...records.filter(({ id }) => !unsaved.some((trip) => trip.id === id)),
          ...unsaved,
        ]);
      });
      if (activeTrip?.saved && !records.some(({ id }) => id === activeTrip.id)) {
        setModal((current) => ["settings", "item"].includes(current?.type) ? null : current);
        setToast(null);
        setActiveDay(1);
      }
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [activeTrip]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 8000 : 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const afterPrint = () => {
      if (!printRequested.current) return;
      printRequested.current = false;
      setShowPrintBlog(true);
    };
    window.addEventListener("afterprint", afterPrint);
    return () => window.removeEventListener("afterprint", afterPrint);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e) => {
      if (!e.target.closest(".tools-menu")) setMenu(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  const allItems = visibleItems(plan),
    grandTotal = totalFor(allItems),
    dayItems = plan.items[activeDay] || [],
    dayTotal = totalFor(dayItems);
  const dayPins = useMemo(
    () =>
      (plan.items[activeDay] || []).flatMap((item, index) =>
        item.lat === undefined ? [] : [{ ...item, number: index + 1 }],
      ),
    [plan.items, activeDay],
  );
  const mapView = useMemo(
    () => mapViewFor(plan.destination, null, plan.country),
    [plan.destination, plan.country],
  );
  const country = countryName(plan.country);
  const formatCost = (value) => money(value, plan.currency);
  const hasConversion = plan.currency !== plan.baseCurrency;
  const convertedTotal = hasConversion && plan.exchangeRate
    ? money(grandTotal * plan.exchangeRate, plan.baseCurrency)
    : null;
  const unit = rateUnits(plan.currency);
  const rateText = hasConversion && plan.exchangeRate
    ? `${unit} ${plan.currency} = ${number(plan.exchangeRate * unit)} ${plan.baseCurrency}`
    : null;
  const tripDate = (day, options) => dayDate(plan.startDate, day, options, locale);
  const itemQuery = (item) => placeQuery(item.place, plan.destination, country);
  const routePoint = (item) => item.lat === undefined
    ? itemQuery(item)
    : `${item.lat},${item.lng}`;
  const checklistTotal = CHECKLIST.length + plan.packing.length;
  const checklistCount =
    CHECKLIST.filter((c) => plan.checklist[c.id]).length +
    plan.packing.filter((item) => item.done).length;
  const checklistPercent = Math.round((checklistCount / checklistTotal) * 100);
  const budgetPercent = plan.budget
    ? Math.round((grandTotal / plan.budget) * 100)
    : 0;
  const storePlan = (next, id = crypto.randomUUID()) => {
    const record = { id, plan: next, updatedAt: Date.now() };
    const savedRecord = { ...record, saved: saveTrip(record) };
    setTrips((previous) => sortTrips([savedRecord, ...previous.filter((trip) => trip.id !== id)]));
    return savedRecord;
  };
  const selectTripId = (id) => {
    setActiveId(id);
    saveActiveTripId(id);
  };
  const update = (next) => {
    const resolve = typeof next === "function" ? next : () => next;
    if (shared) {
      setSharedPlan(resolve);
    } else {
      const record = storePlan(resolve(plan), activeTrip?.id);
      if (record.id !== activeId) selectTripId(record.id);
    }
  };
  const notify = (text) => setToast({ text });
  const openTab = (next) => {
    setTab(next);
    setSearch("");
    setMapFocus(null);
    primaryColumn.current?.scrollIntoView({ block: "start" });
  };
  const selectDay = (day) => {
    setActiveDay(day);
    setSearch("");
    setMapFocus(null);
  };
  const showPin = (id) => {
    setShowMap(true);
    setMapFocus({ id });
    mapPanel.current?.scrollIntoView({ block: "start" });
  };
  const addPacking = (event) => {
    event.preventDefault();
    const text = packingText.trim();
    if (!text) return;
    const item = { id: crypto.randomUUID(), text, done: false };
    update((p) => ({ ...p, packing: [...p.packing, item] }));
    setPackingText("");
  };
  const editDayItems = (day, fn) =>
    update((p) => ({
      ...p,
      items: { ...p.items, [day]: fn(p.items[day] || []) },
    }));
  const saveItem = (item) => {
    editDayItems(activeDay, (list) =>
      modal.item
        ? list.map((x) => (x.id === item.id ? item : x))
        : [...list, item],
    );
    setModal(null);
    notify(modal.item ? "일정을 수정했어요." : "새로운 일정이 추가되었어요.");
  };
  const deleteItem = (item) => {
    const day = activeDay,
      index = dayItems.findIndex((x) => x.id === item.id);
    editDayItems(day, (list) => list.filter((x) => x.id !== item.id));
    setToast({
      text: "일정을 삭제했어요.",
      action: () => {
        editDayItems(day, (list) => {
          if (list.some((x) => x.id === item.id)) return list;
          const next = [...list];
          next.splice(index, 0, item);
          return next;
        });
        setToast(null);
      },
      actionLabel: "되돌리기",
    });
  };
  const move = (index, step) =>
    editDayItems(activeDay, (list) => {
      const next = [...list];
      const target = index + step;
      if (target < 0 || target >= next.length) return list;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const share = async () => {
    try {
      const url = createShareUrl(plan);
      setModal({ type: "share", url });
    } catch (e) {
      notify(e.message);
    }
  };
  const copyShare = async (url) => {
    const blog = openBlogOnShare;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      // Fall back to manual copy below.
    }
    if (blog) {
      // Opened after copying so the new tab cannot take focus away from the clipboard write.
      setOpenBlogOnShare(false);
      openBlogOnce(SHARE_BLOG_KEY);
    }
    notify(copied
      ? "공유 링크를 복사했어요."
      : "아래 링크를 길게 누르거나 전체 선택해서 복사해 주세요.");
  };
  const backup = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${plan.title.replace(/[^\p{L}\p{N}_-]/gu, "_").slice(0, 60) || "travel"}_backup.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMenu(false);
    if (openBlogOnBackup) {
      setOpenBlogOnBackup(false);
      openBlogOnce(BACKUP_BLOG_KEY);
    }
  };
  const installApp = async () => {
    setMenu(false);
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => {});
      setInstallPrompt(null);
      return;
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    notify(ios
      ? "Safari 하단의 공유 버튼을 누른 뒤 '홈 화면에 추가'를 선택하세요."
      : "브라우저 메뉴에서 '홈 화면에 추가' 또는 '앱 설치'를 선택하세요.");
  };
  const printTrip = () => {
    setShowPrintBlog(false);
    printRequested.current = true;
    window.print();
  };
  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      notify("12MB 이하의 JSON 일정 파일을 선택해 주세요.");
      return;
    }
    try {
      const next = normalizePlan(JSON.parse(await file.text()));
      setModal({ type: "import", plan: next });
    } catch {
      notify("여행 일정 JSON 파일을 읽지 못했어요.");
    }
  };
  const openTrip = (id) => {
    clearSharedUrl();
    setSharedPlan(null);
    selectTripId(id);
    selectDay(1);
    setTab("itinerary");
    setShowMap(false);
    setPackingText("");
    setModal(null);
    setToast(null);
  };
  const addTrip = (next) => {
    const trip = storePlan(next);
    openTrip(trip.id);
    notify(trip.saved ? "여행 보관함에 저장했어요." : "저장에 실패했어요. JSON으로 백업해 주세요.");
  };
  const copyTrip = ({ plan: source }) => {
    const suffix = t(" (복사본)");
    addTrip({ ...structuredClone(source), title: source.title.slice(0, 100 - suffix.length) + suffix });
  };
  const deleteTrip = ({ id, plan: trip }) => {
    if (!window.confirm(t("‘{title}’ 여행을 삭제할까요?", { title: trip.title }))) return;
    if (!removeTrip(id)) {
      notify("여행을 삭제하지 못했어요.");
      return;
    }
    const remaining = trips.filter((entry) => entry.id !== id);
    setTrips(remaining);
    if (activeTrip?.id === id) {
      selectTripId(remaining[0]?.id ?? null);
      selectDay(1);
      setPackingText("");
    }
    notify("여행을 삭제했어요.");
  };
  const openSettings = () => setModal({ type: "settings" });
  const sortTimes = () => {
    editDayItems(activeDay, (list) =>
      [...list].sort((a, b) =>
        (a.time || "99:99").localeCompare(b.time || "99:99"),
      ),
    );
    notify("시간순으로 정렬했어요.");
  };
  const sectionTitle = NAV.find((x) => x.id === tab).label;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t("본문 바로가기")}
      </a>
      <aside className="sidebar no-print">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setTab("itinerary");
          }}
          aria-label={t("여정 홈")}
        >
          <span className="brand-icon">
            <Plane size={25} strokeWidth={1.6} />
          </span>
          <span>
            {t("여정")}<small>YOUR NEXT JOURNEY</small>
          </span>
        </a>
        <div className="workspace-label">MY TRAVEL WORKSPACE</div>
        <nav aria-label={t("주요 메뉴")}>
          {NAV.map((nav) => (
            <button
              key={nav.id}
              className={`nav-item ${tab === nav.id ? "active" : ""}`}
              aria-current={tab === nav.id ? "page" : undefined}
              onClick={() => openTab(nav.id)}
            >
              <nav.icon size={19} />
              <span>{t(nav.label)}</span>
              {nav.id === "checklist" && (
                <small>
                  {checklistCount}/{checklistTotal}
                </small>
              )}
              {tab === nav.id && nav.id !== "checklist" && (
                <span className="active-dot" />
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="workspace-label">MY JOURNEY</div>
        <div className="trip-mini">
          <span className="mini-icon">
            <MapPin size={18} />
          </span>
          <div>
            <strong>{plan.destination}</strong>
            <small>{[country, t("{days}일", { days: plan.daysCount })].filter(Boolean).join(" · ")}</small>
          </div>
          <button
            className="icon-btn"
            aria-label={t("여행 정보 수정")}
            onClick={openSettings}
          >
            <Pencil size={14} />
          </button>
        </div>
        <div className="trip-actions">
          <button
            className="trip-library-btn"
            aria-label={t("여행 보관함")}
            title={t("여행 보관함")}
            onClick={() => setModal({ type: "library" })}
          >
            <FolderOpen size={16} /> <span>{t("여행 보관함")}</span>
          </button>
          <button className="new-trip" onClick={() => setModal({ type: "new" })}>
            <Plus size={16} /> {t("새 여행 만들기")}
          </button>
        </div>
        <div className="sidebar-bottom">
          <span className="made-by">
            SS CONNECT LAB <span>© {new Date().getFullYear()}</span>
          </span>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar no-print">
          <div className="breadcrumb">
            <Compass size={17} />
            <span>{t("나의 여행")}</span>
            <ChevronRight size={14} />
            <strong>{t(sectionTitle)}</strong>
          </div>
          <div className="topbar-actions">
            <span
              className={`save-status ${!saved || shared ? "warning" : ""}`}
            >
              <span />
              {t(shared
                ? "공유 일정 미리보기"
                : !activeTrip
                  ? "예시 일정"
                  : saved
                    ? "이 기기에 자동 저장됨"
                    : "저장 실패 · 백업 필요")}
            </span>
            <BlogLink />
            <button
              className="btn secondary compact"
              onClick={printTrip}
            >
              <Printer size={15} />
              <span>{t("인쇄 / PDF")}</span>
            </button>
            <button className="btn primary compact" onClick={share}>
              <Share2 size={15} />
              <span>{t("공유하기")}</span>
            </button>
          </div>
        </header>
        <main id="main-content" className="main-content">
          {showPrintBlog && (
            <div className="notice no-print">
              <p role="status">{t("여행 준비에 필요한 교통·숙소·경비 가이드를 살펴보세요.")}</p>
              <div className="print-blog-actions">
                <BlogLink />
                <button className="icon-btn" aria-label={t("알림 닫기")} onClick={() => setShowPrintBlog(false)}>
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
          {shared && (
            <div className="notice shared-notice no-print">
              <Share2 size={18} />
              <p>{t("공유받은 일정입니다. 보관함에 새 여행으로 저장할 수 있어요.")}</p>
              <button
                className="text-btn"
                onClick={() => addTrip(sharedPlan)}
              >
                {t("보관함에 저장")}
                <ArrowRight size={15} />
              </button>
            </div>
          )}
          {!saved && !shared && (
            <div className="notice no-print">
              <p>
                {t("브라우저에 저장할 수 없습니다. 창을 닫기 전에 JSON 파일로 백업해 주세요.")}
                {backupBlogNote && (
                  <small id="save-error-backup-note" className="backup-blog-note">{backupBlogNote}</small>
                )}
              </p>
              <button
                className="text-btn"
                onClick={backup}
                aria-describedby={backupBlogNote ? "save-error-backup-note" : undefined}
              >
                {t("백업하기")}
              </button>
            </div>
          )}
          <div className="page-heading">
            <h1>{t(sectionTitle)}</h1>
            <div className="page-actions no-print">
              <select
                className="language-select"
                value={language}
                onChange={(event) => selectLanguage(event.target.value)}
                aria-label={t("화면 언어")}
              >
                {Object.entries(LANGUAGES).map(([code, { label }]) => (
                  <option key={code} value={code} lang={code}>{label}</option>
                ))}
              </select>
              <div className="tools-menu no-print">
                <button
                  className="btn secondary"
                  onClick={() => setMenu(!menu)}
                  aria-expanded={menu}
                  aria-label={t("일정 관리 메뉴")}
                >
                  <MoreHorizontal size={20} />
                </button>
                {menu && (
                  <div className="dropdown">
                    {backupBlogNote && (
                      <p id="menu-backup-note" className="backup-blog-note">{backupBlogNote}</p>
                    )}
                    <button onClick={backup} aria-describedby={backupBlogNote ? "menu-backup-note" : undefined}>
                      <Download size={16} />
                      {t("JSON 백업 다운로드")}
                    </button>
                    <button
                      onClick={() => {
                        fileRef.current.click();
                        setMenu(false);
                      }}
                    >
                      <Upload size={16} />
                      {t("JSON 일정 불러오기")}
                    </button>
                    <button
                      onClick={() => {
                        setMenu(false);
                        setModal({ type: "demo" });
                      }}
                    >
                      <Sparkles size={16} />
                      {t("예시 일정 살펴보기")}
                    </button>
                    {!standalone && (
                      <button onClick={installApp}>
                        <Smartphone size={16} />
                        {t("홈 화면에 앱 추가")}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setMenu(false);
                        setModal({ type: "help" });
                      }}
                    >
                      <CircleHelp size={16} />
                      {t("사용 안내")}
                    </button>
                  </div>
                )}
                <input
                  className="sr-only"
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={importFile}
                  tabIndex={-1}
                  aria-label={t("일정 백업 파일 선택")}
                />
              </div>
            </div>
          </div>

          <section className="trip-hero" aria-label={t("여행 요약")}>
            <div className="hero-content">
              <div className="hero-kicker">
                {plan.isDemo && <span className="hero-badge">{t("예시 일정")}</span>}
                {country && <span>{country}</span>}
              </div>
              <div className="hero-title-row">
                <h2>{plan.title}</h2>
                <button
                  className="hero-edit no-print"
                  onClick={openSettings}
                  aria-label={t("여행 이름과 정보 수정")}
                >
                  <Pencil size={16} />
                </button>
              </div>
              <div className="hero-meta">
                <span>
                  <MapPin size={15} />
                  {plan.destination}
                </span>
                <i />
                <span>
                  <CalendarDays size={15} />
                  {plan.startDate
                    ? `${tripDate(1, { month: "numeric", day: "numeric" })} — ${tripDate(plan.daysCount, { month: "numeric", day: "numeric" })}`
                    : t("날짜 미정")}
                </span>
                <i />
                <span>
                  <Users size={15} />
                  {t("{count}명", { count: plan.travelers })}
                </span>
              </div>
              <button
                className="hero-link no-print"
                onClick={() =>
                  plan.isDemo ? setModal({ type: "new" }) : openSettings()
                }
              >
                {plan.isDemo
                  ? t("내 여행으로 새로 시작하기")
                  : t("여행 정보 수정하기")}
                <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="travel-stamp">
                <Plane size={28} strokeWidth={1.2} />
                <span>LET’S GET LOST</span>
                <strong>旅</strong>
                <span>AND FIND OURSELVES.</span>
              </div>
              <span className="art-star star-one">✦</span>
              <span className="art-star star-two">✧</span>
              <svg className="flight-path" viewBox="0 0 360 210">
                <path
                  d="M10 180C70 230 190 160 170 95S90 55 125 105 280 160 330 25"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeDasharray="4 6"
                />
              </svg>
            </div>
          </section>
          {plan.isDemo && (
            <p className="demo-disclaimer">
              <Sparkles size={13} />
              {t("사용법을 살펴보기 위한 예시입니다. 금액·동선은 실제 요금이나 추천 일정으로 검증된 정보가 아닙니다.")}
            </p>
          )}

          <section className="summary-grid" aria-label={t("여행 현황")}>
            <div className="summary-card">
              <span className="summary-icon mint">
                <CalendarDays size={19} />
              </span>
              <div>
                <span className="summary-label">{t("여행 기간")}</span>
                <strong>
                  {t("{days}일", { days: plan.daysCount })}
                  <span className="summary-sub">
                    {plan.startDate
                      ? t("{date} 출발", { date: tripDate(1, { month: "numeric", day: "numeric" }) })
                      : t("날짜 미정")}
                  </span>
                </strong>
              </div>
            </div>
            <div className="summary-card">
              <span className="summary-icon blue">
                <MapPin size={19} />
              </span>
              <div>
                <span className="summary-label">{t("담아둔 일정")}</span>
                <strong>
                  {allItems.length}
                </strong>
              </div>
            </div>
            <div className="summary-card">
              <span className="summary-icon amber">
                <Wallet size={19} />
              </span>
              <div>
                <span className="summary-label">{t("전체 예상 비용")}</span>
                <strong>
                  {formatCost(grandTotal)}
                  {convertedTotal && <span className="summary-sub">{t("약 {amount}", { amount: convertedTotal })}</span>}
                </strong>
              </div>
            </div>
            <div className="summary-card">
              <span className="summary-icon lilac">
                <CheckCheck size={19} />
              </span>
              <div>
                <span className="summary-label">{t("여행 준비")}</span>
                <strong>
                  {checklistCount}
                  <small>/ {checklistTotal}</small>
                  <span className="summary-sub">
                    {checklistCount === checklistTotal
                      ? t("떠날 준비 완료!")
                      : t("하나씩 체크해요")}
                  </span>
                </strong>
              </div>
            </div>
          </section>

          <div className="content-layout">
            <div className="primary-column" ref={primaryColumn}>
              {tab === "itinerary" && (
                <section className="itinerary-section no-print">
                  <div className="section-title">
                    <div>
                      <h2>
                        {t("여행 일정")}
                      </h2>
                    </div>
                    <button
                      className="btn primary"
                      onClick={() => setModal({ type: "item" })}
                    >
                      <Plus size={16} />
                      {t("일정 추가")}
                    </button>
                  </div>
                  <div className="day-tabs" aria-label={t("여행 날짜 선택")}>
                    {Array.from(
                      { length: plan.daysCount },
                      (_, i) => i + 1,
                    ).map((day) => (
                      <button
                        key={day}
                        aria-pressed={activeDay === day}
                        className={activeDay === day ? "selected" : ""}
                        onClick={() => selectDay(day)}
                      >
                        <strong>{t("{day}일차", { day })}</strong>
                        <span>
                          {plan.startDate
                            ? tripDate(day, {
                                month: "numeric",
                                day: "numeric",
                                weekday: "short",
                              })
                            : t("날짜 미정")}
                        </span>
                        <small>{t("일정 {count}개", { count: (plan.items[day] || []).length })}</small>
                      </button>
                    ))}
                  </div>
                  <div className="day-caption">
                    <div>
                      <span className="day-pill">
                        {t("{day}일차", { day: activeDay })}
                      </span>
                      {plan.startDate && <strong>{tripDate(activeDay)}</strong>}
                    </div>
                    <span>
                      {t("오늘의 예산")} <b>{formatCost(dayTotal)}</b>
                    </span>
                  </div>
                  <section
                    className="day-map panel"
                    ref={mapPanel}
                    aria-label={t("일자별 지도")}
                  >
                    <button
                      className="day-map-toggle"
                      type="button"
                      aria-expanded={showMap}
                      aria-controls="day-map-content"
                      onClick={() => {
                        setShowMap(!showMap);
                        setMapFocus(null);
                      }}
                    >
                      <span className="day-map-icon"><MapPin size={18} /></span>
                      <span className="day-map-title">
                        <strong>{showMap ? t("지도 접기") : t("지도 보기")}</strong>
                        <small>
                          {dayItems.length
                            ? t("핀 {pins} / {items}", { pins: dayPins.length, items: dayItems.length })
                            : t("등록된 일정 없음")}
                        </small>
                      </span>
                      <ChevronDown size={17} />
                    </button>
                    <div id="day-map-content" hidden={!showMap} className="day-map-content">
                      {showMap && (
                        <>
                          <TripMap
                            label={t("{day}일차 일정 지도", { day: activeDay })}
                            view={mapView}
                            pins={dayPins}
                            focus={mapFocus}
                            externalQuery={placeQuery(plan.destination, country)}
                          />
                          <p className="day-map-note">
                            {dayPins.length > 1
                              ? t("점선은 등록된 핀을 일정 순서대로 이은 직선입니다.")
                              : dayPins.length === 0
                                ? t("일정에 지도 핀을 등록하면 여기에 표시돼요.")
                                : t("핀을 누르면 장소와 시간을 확인할 수 있어요.")}
                          </p>
                        </>
                      )}
                    </div>
                  </section>
                  <div className="timeline-toolbar">
                    <div className="search-field">
                      <Search size={15} />
                      <input
                        aria-label={t("현재 날짜 일정 검색")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t("이날의 일정 검색")}
                      />
                      {search && (
                        <button
                          className="icon-btn"
                          aria-label={t("검색 지우기")}
                          onClick={() => setSearch("")}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                    <button
                      className="text-btn"
                      onClick={sortTimes}
                      disabled={dayItems.length < 2}
                    >
                      {t("시간순 정렬")}
                      <ArrowDown size={13} />
                    </button>
                  </div>
                  <div className="timeline">
                    {dayItems
                      .filter((x) =>
                        `${x.place} ${x.memo}`
                          .toLowerCase()
                          .includes(search.toLowerCase()),
                      )
                      .map((item) => {
                        const cat = CATEGORIES.find(
                            (c) => c.id === item.category,
                          ),
                          affiliate = plan.country === "JP" && findMatchingAffiliate(
                            `${item.place} ${item.memo}`,
                          ),
                          idx = dayItems.findIndex((x) => x.id === item.id);
                        const hasPin = item.lat !== undefined;
                        const nextItem = dayItems[idx + 1];
                        return (
                          <article
                            className={`timeline-row ${item.category}`}
                            key={item.id}
                          >
                            <div className="time-column">
                              <strong>{item.time || t("미정")}</strong>
                              <span className="timeline-dot" />
                            </div>
                            <div className="itinerary-card">
                              <div className="item-main">
                                <span
                                  className={`category-icon ${item.category}`}
                                >
                                  <cat.icon size={19} />
                                </span>
                                <div className="item-content">
                                  <span
                                    className={`category-tag ${item.category}`}
                                  >
                                    {t(cat.label)}
                                  </span>
                                  <h3>{item.place}</h3>
                                  {item.memo && <p>{item.memo}</p>}
                                  <div className="item-bottom">
                                    <div className="item-map-actions">
                                      <button
                                        type="button"
                                        aria-label={t(hasPin ? "{place} 지도에서 보기" : "{place} 지도 핀 추가", { place: item.place })}
                                        onClick={() =>
                                          hasPin
                                            ? showPin(item.id)
                                            : setModal({ type: "item", item, startWithPin: true })
                                        }
                                      >
                                        <MapPin size={13} />
                                        {hasPin ? t("{number}번 핀", { number: idx + 1 }) : t("핀 추가")}
                                      </button>
                                      <a
                                        href={googleMapsSearch(itemQuery(item))}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={t("{place} Google 지도 검색", { place: item.place })}
                                      >
                                        {t("지도 검색")} <ArrowUpRight size={12} />
                                      </a>
                                      {nextItem && (
                                        <a
                                          href={googleMapsDirections(routePoint(item), routePoint(nextItem))}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          aria-label={t("{from}에서 {to}까지 길찾기", { from: item.place, to: nextItem.place })}
                                        >
                                          <Route size={13} /> {t("다음 장소 길찾기")}
                                        </a>
                                      )}
                                    </div>
                                    <span className="item-price">{formatCost(item.cost)}</span>
                                  </div>
                                </div>
                                <div className="item-actions">
                                  <button
                                    className="icon-btn"
                                    aria-label={t("{place} 수정", { place: item.place })}
                                    onClick={() =>
                                      setModal({ type: "item", item })
                                    }
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    className="icon-btn"
                                    aria-label={t("{place} 삭제", { place: item.place })}
                                    onClick={() => deleteItem(item)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                  <div className="move-actions">
                                    <button
                                      className="icon-btn"
                                      aria-label={t("{place} 위로 이동", { place: item.place })}
                                      disabled={idx === 0}
                                      onClick={() => move(idx, -1)}
                                    >
                                      <ArrowUp size={13} />
                                    </button>
                                    <button
                                      className="icon-btn"
                                      aria-label={t("{place} 아래로 이동", { place: item.place })}
                                      disabled={idx === dayItems.length - 1}
                                      onClick={() => move(idx, 1)}
                                    >
                                      <ArrowDown size={13} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                              {affiliate && (
                                <a
                                  className="affiliate-inline"
                                  href={affiliate.url}
                                  target="_blank"
                                  rel="sponsored noopener noreferrer"
                                >
                                  <Ticket size={14} />
                                  <span>{t("관련 여행 상품 찾아보기")}</span>
                                  <small>{t("클룩 · 제휴")}</small>
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          </article>
                        );
                      })}
                  </div>
                  {dayItems.length === 0 && (
                    <div className="empty-state">
                      <span>
                        <Compass size={32} strokeWidth={1.3} />
                      </span>
                      <h3>{t("등록된 일정 없음")}</h3>
                      <button
                        className="btn primary"
                        onClick={() => setModal({ type: "item" })}
                      >
                        <Plus size={16} />{t("첫 일정 담기")}
                      </button>
                    </div>
                  )}
                  {search &&
                    dayItems.length > 0 &&
                    !dayItems.some((x) =>
                      `${x.place} ${x.memo}`
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    ) && (
                      <div className="empty-state">
                        <Search size={28} />
                        <h3>{t("검색 결과가 없어요")}</h3>
                        <p>{t("다른 장소명이나 메모로 검색해보세요.")}</p>
                      </div>
                    )}
                  {dayItems.length > 0 && !search && (
                    <button
                      className="add-timeline"
                      onClick={() => setModal({ type: "item" })}
                    >
                      <Plus size={17} />{t("이 하루에 새로운 순간 더하기")}
                    </button>
                  )}
                  <div className="day-navigation">
                    <button
                      className="text-btn"
                      disabled={activeDay === 1}
                      onClick={() => selectDay(activeDay - 1)}
                    >
                      <ChevronLeft size={15} />
                      {t("이전 날")}
                    </button>
                    <span>
                      {String(activeDay).padStart(2, "0")} /{" "}
                      {String(plan.daysCount).padStart(2, "0")}
                    </span>
                    <button
                      className="text-btn"
                      disabled={activeDay === plan.daysCount}
                      onClick={() => selectDay(activeDay + 1)}
                    >
                      {t("다음 날")}<ChevronRight size={15} />
                    </button>
                  </div>
                </section>
              )}
              {tab === "budget" && (
                <section className="panel budget-detail no-print">
                  <div className="panel-header">
                    <h2>{t("예산을 한눈에")}</h2>
                    <button className="text-btn" onClick={openSettings}>
                      <Settings2 size={15} />
                      {t("예산 설정")}
                    </button>
                  </div>
                  <p className="muted">
                    {t("등록한 모든 날짜의 일정 비용을 합산합니다. 항공권 등도 일정에 직접 추가하세요.")}
                  </p>
                  <div className="budget-total">
                    <span>{t("전체 예상 비용")}</span>
                    <strong>{formatCost(grandTotal)}</strong>
                    {convertedTotal && <small>{t("약 {amount}", { amount: convertedTotal })}</small>}
                  </div>
                  <div className="category-breakdown">
                    {CATEGORIES.map((c) => {
                      const value = totalFor(
                        allItems.filter((x) => x.category === c.id),
                      );
                      return (
                        <div className="breakdown-row" key={c.id}>
                          <span className={`category-icon ${c.id}`}>
                            <c.icon size={17} />
                          </span>
                          <div>
                            <div>
                              <strong>{t(c.label)}</strong>
                              <b>{formatCost(value)}</b>
                            </div>
                            <div className="progress-track">
                              <span
                                className={c.id}
                                style={{
                                  width: `${grandTotal ? (value / grandTotal) * 100 : 0}%`,
                                }}
                              />
                            </div>
                          </div>
                          <small>
                            {grandTotal
                              ? Math.round((value / grandTotal) * 100)
                              : 0}
                            %
                          </small>
                        </div>
                      );
                    })}
                  </div>
                  <h3 className="subheading">{t("날짜별 예상 비용")}</h3>
                  <div className="daily-costs">
                    {Array.from({ length: plan.daysCount }, (_, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          selectDay(i + 1);
                          openTab("itinerary");
                        }}
                      >
                        <span>
                          {t("{day}일차", { day: i + 1 })}
                          <small>
                            {t("일정 {count}개", { count: (plan.items[i + 1] || []).length })}
                          </small>
                        </span>
                        <strong>{formatCost(totalFor(plan.items[i + 1] || []))}</strong>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                  <p className="form-hint">
                    {t("{count}명 기준 1인당 예상 비용 {amount}", {
                      count: plan.travelers,
                      amount: formatCost(grandTotal / plan.travelers),
                    })}
                    {hasConversion && <><br />{rateText
                      ? t("참고 환율 {rate}", { rate: rateText })
                      : t("환산 통화의 환율을 입력하면 환산 금액을 볼 수 있어요.")}</>}
                  </p>
                </section>
              )}
              {tab === "checklist" && (
                <section className="panel checklist-detail no-print">
                  <div className="panel-header">
                    <h2>{t("출발 전 체크리스트")}</h2>
                    <span className="tag">
                      {t("{done} / {total} 완료", { done: checklistCount, total: checklistTotal })}
                    </span>
                  </div>
                  <div className="checklist-progress">
                    <div className="progress-track">
                      <span
                        style={{
                          width: `${checklistPercent}%`,
                        }}
                      />
                    </div>
                    <strong>
                      {checklistPercent}%
                    </strong>
                  </div>
                  {["출국 준비", "현지 준비"].map((group) => (
                    <div className="check-group" key={group}>
                      <h3>{t(group)}</h3>
                      {CHECKLIST.filter((x) => x.group === group).map((c) => (
                        <label
                          className={`check-row ${plan.checklist[c.id] ? "checked" : ""}`}
                          key={c.id}
                        >
                          <input
                            type="checkbox"
                            checked={!!plan.checklist[c.id]}
                            onChange={(e) =>
                              update((p) => ({
                                ...p,
                                checklist: {
                                  ...p.checklist,
                                  [c.id]: e.target.checked,
                                },
                              }))
                            }
                          />
                          <span>{t(c.label)}</span>
                          {plan.checklist[c.id] && <Check size={16} />}
                        </label>
                      ))}
                    </div>
                  ))}
                  <div className="check-group personal-checklist">
                    <h3>{t("내 준비물")}</h3>
                    <form className="packing-form" onSubmit={addPacking}>
                      <input
                        aria-label={t("추가할 준비물")}
                        value={packingText}
                        onChange={(e) => setPackingText(e.target.value)}
                        placeholder={t("예: 보조배터리, 접이식 우산")}
                        maxLength={PACKING_TEXT_LIMIT}
                        required
                      />
                      <button type="submit" className="btn secondary">
                        <Plus size={16} /> {t("추가")}
                      </button>
                    </form>
                    {plan.packing.map((item) => (
                      <div className="personal-check-row" key={item.id}>
                        <label className={`check-row ${item.done ? "checked" : ""}`}>
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={(e) => {
                              const done = e.target.checked;
                              update((p) => ({
                                ...p,
                                packing: p.packing.map((entry) =>
                                  entry.id === item.id ? { ...entry, done } : entry,
                                ),
                              }));
                            }}
                          />
                          <span>{item.text}</span>
                          {item.done && <Check size={16} />}
                        </label>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={t("{item} 준비물 삭제", { item: item.text })}
                          onClick={() =>
                            update((p) => ({
                              ...p,
                              packing: p.packing.filter((entry) => entry.id !== item.id),
                            }))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="form-hint">
                    {t("여권·입국 조건, 항공편과 예약 정보는 출발 전 공식 안내에서 직접 확인하세요.")}
                  </p>
                </section>
              )}
            </div>

            <aside className="right-column no-print">
              <section className="panel budget-panel">
                <div className="panel-header">
                  <h2>
                    <Wallet size={17} />
                    {t("여행 예산")}
                  </h2>
                  <button
                    className="icon-btn"
                    onClick={openSettings}
                    aria-label={t("목표 예산과 환율 설정")}
                  >
                    <Settings2 size={16} />
                  </button>
                </div>
                <div className="budget-number">
                  <strong>{formatCost(grandTotal)}</strong>
                  {convertedTotal && <span>{t("약 {amount}", { amount: convertedTotal })}</span>}
                </div>
                <div className="budget-meter">
                  <div>
                    <span>{t("목표 예산 대비")}</span>
                    <b className={budgetPercent > 100 ? "over-budget" : ""}>
                      {plan.budget ? `${budgetPercent}%` : t("미설정")}
                    </b>
                  </div>
                  <div className="progress-track">
                    <span
                      className={budgetPercent > 100 ? "over-budget" : ""}
                      style={{ width: `${Math.min(budgetPercent, 100)}%` }}
                    />
                  </div>
                  <div>
                    <small>
                      {plan.budget
                        ? t("목표 {amount}", { amount: formatCost(plan.budget) })
                        : t("예산을 설정해보세요")}
                    </small>
                    {!!plan.budget && (
                      <small>
                        {t(grandTotal > plan.budget ? "{amount} 초과" : "{amount} 남음", {
                          amount: formatCost(Math.abs(plan.budget - grandTotal)),
                        })}
                      </small>
                    )}
                  </div>
                </div>
                <div className="budget-category-list">
                  {CATEGORIES.map((c) => (
                    <div key={c.id}>
                      <span>
                        <i className={c.id} />
                        {t(c.short)}
                      </span>
                      <strong>{formatCost(totalFor(allItems.filter((x) => x.category === c.id)))}</strong>
                    </div>
                  ))}
                </div>
                {rateText && <p className="rate-note">{rateText} <span>{t("참고 환율")}</span></p>}
              </section>
              <section className="panel preparation-panel">
                <div className="panel-header">
                  <h2>
                    <CheckCheck size={17} />
                    {t("떠나기 전, 체크")}
                  </h2>
                  <span>
                    {checklistCount}/{checklistTotal}
                  </span>
                </div>
                {CHECKLIST.slice(0, 3).map((c) => (
                  <label className="mini-check" key={c.id}>
                    <input
                      type="checkbox"
                      checked={!!plan.checklist[c.id]}
                      onChange={(e) =>
                        update((p) => ({
                          ...p,
                          checklist: {
                            ...p.checklist,
                            [c.id]: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>{t(c.label)}</span>
                  </label>
                ))}
                <button
                  className="text-btn full"
                  onClick={() => openTab("checklist")}
                >
                  {t("전체 체크리스트 보기")}
                  <ArrowRight size={14} />
                </button>
              </section>
              <section className="essentials">
                <div className="essentials-title">
                  <h2>{t("여행 준비에 도움이 되는")}</h2>
                  <span>{t("제휴 링크")}</span>
                </div>
                {ESSENTIAL_LINKS.map((link, i) => (
                  <a
                    href={link.url}
                    key={link.title}
                    target="_blank"
                    rel="sponsored noopener noreferrer"
                  >
                    <span className="essential-icon">
                      {i === 0 ? (
                        <Ticket size={17} />
                      ) : (
                        <TrainFront size={17} />
                      )}
                    </span>
                    <span>
                      <strong>
                        {i === 0
                          ? t("eSIM · 유심 찾아보기")
                          : t("공항 교통편 · 패스 찾아보기")}
                      </strong>
                      <small>{t("클룩에서 상품 조건 확인")}</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </a>
                ))}
              </section>
            </aside>
          </div>
          <section className="print-only">
            <h2>{t("전체 여행 일정")}</h2>
            {Array.from({ length: plan.daysCount }, (_, i) => (
              <div className="print-day" key={i}>
                <h3>
                  {t("{day}일차", { day: i + 1 })} {tripDate(i + 1)} · {formatCost(totalFor(plan.items[i + 1] || []))}
                </h3>
                {(plan.items[i + 1] || []).map((item) => (
                  <div className="print-item" key={item.id}>
                    <b>{item.time || t("시간 미정")}</b>
                    <div>
                      <strong>{item.place}</strong>
                      <p>{item.memo}</p>
                    </div>
                    <span>{formatCost(item.cost)}</span>
                  </div>
                ))}
                {!(plan.items[i + 1] || []).length && <p>{t("등록된 일정 없음")}</p>}
              </div>
            ))}
            <h2>{t("준비 체크리스트")}</h2>
            {CHECKLIST.map((c) => (
              <p key={c.id}>
                {plan.checklist[c.id] ? "☑" : "□"} {t(c.label)}
              </p>
            ))}
            {plan.packing.map((item) => (
              <p key={`packing-${item.id}`}>
                {item.done ? "☑" : "□"} {item.text}
              </p>
            ))}
            <p>
              {t("{count}명", { count: plan.travelers })}
              {rateText && ` · ${t("참고 환율 {rate}", { rate: rateText })}`}
            </p>
          </section>
          <footer className="page-footer">
            <span className="footer-logo">
              <Plane size={16} />
              {t("여정")}
            </span>
            <p>
              {t("일부 예약 링크는 제휴 링크이며, 구매 시 운영자에게 수수료가 제공될 수 있습니다.")}
            </p>
            <p className="storage-note">
              {t("무료 · 로그인 없이 이용 · 일정은 현재 브라우저에 저장됩니다. 중요한 일정은 백업해 주세요.")}
            </p>
          </footer>
        </main>
      </div>
      {modal?.type === "item" && (
        <ItemEditor
          item={modal.item}
          day={activeDay}
          destination={plan.destination}
          country={plan.country}
          currency={plan.currency}
          nearbyPin={dayPins[0]}
          startWithPin={modal.startWithPin}
          onClose={() => setModal(null)}
          onSave={saveItem}
        />
      )}
      {(modal?.type === "settings" || modal?.type === "new") && (
        <TripEditor
          plan={plan}
          isNew={modal.type === "new"}
          onClose={() => setModal(null)}
          onSave={(next) => {
            if (modal.type === "new") addTrip(next);
            else {
              update(next);
              if (activeDay > next.daysCount) selectDay(next.daysCount);
              setModal(null);
              notify("여행 정보를 저장했어요.");
            }
          }}
        />
      )}
      {modal?.type === "library" && (
        <TripLibrary
          trips={trips}
          activeId={shared ? null : activeTrip?.id}
          onOpen={openTrip}
          onCopy={copyTrip}
          onDelete={deleteTrip}
          onCreate={() => setModal({ type: "new" })}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "share" && (
        <Modal
          title={t("함께 그리는 여행")}
          subtitle={t("지금 작성한 일정의 사본을 링크로 공유해보세요.")}
          onClose={() => setModal(null)}
        >
          <div className="share-illustration">
            <Share2 size={28} />
          </div>
          <label className="field">
            {t("일정 공유 링크")}
            <input
              readOnly
              value={modal.url}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <p className="inline-note">
            {t("이 링크를 가진 사람은 일정, 메모, 지도 핀과 체크리스트를 볼 수 있어요. 예약번호 등 개인정보를 확인한 뒤 공유하세요. 이후 수정 내용은 기존 링크에 반영되지 않으며, 공동 편집은 지원하지 않습니다.")}
          </p>
          {openBlogOnShare && (
            <p id="share-blog-note" className="backup-blog-note">
              {t("링크를 처음 복사하면 SS CONNECT LAB 여행 블로그가 새 탭으로 열립니다.")}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="btn primary"
              aria-describedby={openBlogOnShare ? "share-blog-note" : undefined}
              onClick={() => copyShare(modal.url)}
            >
              <Share2 size={16} />
              {t("링크 복사하기")}
            </button>
          </div>
        </Modal>
      )}
      {(modal?.type === "import" || modal?.type === "demo") && (
        <Modal
          title={
            modal.type === "demo"
              ? t("예시 일정을 불러올까요?")
              : t("백업 일정을 불러올까요?")
          }
          onClose={() => setModal(null)}
        >
          <p className="modal-body-text">
            {t("보관함에 새 여행으로 추가됩니다.")}
            {modal.plan && (
              <strong className="import-title">
                {modal.plan.title} · {t("{days}일", { days: modal.plan.daysCount })}
              </strong>
            )}
          </p>
          {backupBlogNote && (
            <p id="modal-backup-note" className="backup-blog-note">{backupBlogNote}</p>
          )}
          <div className="modal-actions">
            <button
              className="btn secondary"
              onClick={backup}
              aria-describedby={backupBlogNote ? "modal-backup-note" : undefined}
            >
              <Download size={16} />
              {t("현재 일정 백업")}
            </button>
            <button
              className="btn primary"
              onClick={() =>
                addTrip(modal.type === "demo" ? demoPlan : modal.plan)
              }
            >
              {t("불러오기")}
            </button>
          </div>
        </Modal>
      )}
      {modal?.type === "help" && (
        <Modal
          title={t("작은 계획으로 시작하는 여행")}
          onClose={() => setModal(null)}
        >
          <div className="help-content">
            <h3>{t("여행과 예산 설정")}</h3>
            <p>{t("‘새 여행 만들기’에서 여행지와 통화를 고르세요. 환산 통화로 금액을 보려면 환율을 직접 입력하세요.")}</p>
            <h3>{t("지도와 장소 검색")}</h3>
            <p>{t("일정에서 지도에 핀을 찍거나 좌표를 붙여넣으세요. 장소 검색과 길찾기는 Google 지도에서 열립니다.")}</p>
            <h3>{t("보관함과 공유")}</h3>
            <p>{t("여행은 현재 브라우저에 저장됩니다. 다른 기기로 옮길 때는 일정별로 JSON 백업을 내려받거나 공유 링크를 여세요.")}</p>
            <p>{t("공유 링크는 작성 당시의 사본입니다. 인쇄 메뉴에서 여행 일정을 PDF로 저장할 수 있어요.")}</p>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast no-print" role="status">
          <CheckCircle2 size={18} />
          <span>{t(toast.text)}</span>
          {toast.action && (
            <button onClick={toast.action}>{t(toast.actionLabel)}</button>
          )}
          <button
            className="toast-close"
            aria-label={t("알림 닫기")}
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
