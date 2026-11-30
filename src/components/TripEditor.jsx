import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { MAX_UNIT_RATE, rateUnits } from "../data/currencies.js";
import { DESTINATIONS } from "../data/destinations.js";
import { createBlankPlan } from "../data/plan.js";
import { useI18n } from "../i18n.jsx";
import Modal from "./Modal.jsx";

function CurrencyField({ label, name, currency, onChange }) {
  const { currencies } = useI18n();
  return (
    <label className="field">
      {label}
      <select name={name} value={currency} onChange={onChange}>
        {currencies.map(([code, name]) => (
          <option key={code} value={code}>{code} · {name}</option>
        ))}
      </select>
    </label>
  );
}

function rateInput(plan) {
  return plan.exchangeRate
    ? String(Number((plan.exchangeRate * rateUnits(plan.currency)).toPrecision(15)))
    : "";
}

export default function TripEditor({ plan, isNew, onClose, onSave }) {
  const { t, countries, defaultCurrency } = useI18n();
  const [original] = useState(
    () => isNew ? { ...createBlankPlan(defaultCurrency), title: t("나의 여행") } : plan,
  );
  const [form, setForm] = useState(original);
  const [rate, setRate] = useState(() => rateInput(original));
  const [acceptCurrency, setAcceptCurrency] = useState(false);
  const hasCosts = original.budget > 0 ||
    Object.values(original.items).some((items) => items.some((item) => item.cost > 0));
  const unit = rateUnits(form.currency);
  const showRate = form.currency !== form.baseCurrency;
  const field = ({ target }) => setForm({ ...form, [target.name]: target.value });

  const changeCurrencyFields = (next) => {
    if (next.currency !== form.currency || next.baseCurrency !== form.baseCurrency) {
      const sameAsOriginal = next.currency === original.currency &&
        next.baseCurrency === original.baseCurrency;
      setRate(sameAsOriginal ? rateInput(original) : "");
    }
    if (next.currency !== form.currency) setAcceptCurrency(false);
    setForm(next);
  };

  const changeCountry = ({ target }) => {
    const previousSuggestion = DESTINATIONS[form.country]?.[3] || defaultCurrency;
    const suggestion = DESTINATIONS[target.value]?.[3];
    const currency = !hasCosts && suggestion && form.currency === previousSuggestion
      ? suggestion
      : form.currency;
    changeCurrencyFields({ ...form, country: target.value, currency });
  };

  const submit = (event) => {
    event.preventDefault();
    if (!form.destination.trim() || (hasCosts && form.currency !== original.currency && !acceptCurrency)) return;
    const sameRate = form.currency === original.currency &&
      form.baseCurrency === original.baseCurrency && rate === rateInput(original);
    const next = {
      ...form,
      items: { ...form.items },
      title: form.title.trim() || t("나의 여행"),
      destination: form.destination.trim(),
      daysCount: Number(form.daysCount),
      travelers: Number(form.travelers),
      budget: Number(form.budget),
      exchangeRate: showRate ? (sameRate ? original.exchangeRate : Number(rate) / unit || null) : 1,
      isDemo: false,
    };
    for (let day = 1; day <= next.daysCount; day++) {
      if (!next.items[day]) next.items[day] = [];
    }
    onSave(next);
  };

  return (
    <Modal title={t(isNew ? "새 여행 만들기" : "여행 정보 설정")} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          {t("여행 이름")}
          <input autoFocus name="title" required maxLength={100} value={form.title} onChange={field} />
        </label>
        <div className="form-row">
          <label className="field">
            {t("국가·지역")}
            <select name="country" value={form.country} onChange={changeCountry}>
              <option value="">{t("미지정 / 여러 국가")}</option>
              {countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label className="field">
            {t("여행 도시")}
            <input
              name="destination" required maxLength={60} value={form.destination}
              onChange={field} placeholder={t("예: 다낭 · 호이안")}
            />
          </label>
        </div>
        <label className="field">
          {t("출발일")} <span className="optional">{t("선택")}</span>
          <input type="date" min="1900-01-01" max="2100-12-17" name="startDate"
            value={form.startDate} onChange={field} onInput={field}
          />
        </label>
        <div className="form-row">
          <label className="field">
            {t("여행 기간")}
            <select name="daysCount" value={form.daysCount} onChange={field}>
              {Array.from({ length: 14 }, (_, i) => (
                <option key={i} value={i + 1}>{t("{days}일", { days: i + 1 })}</option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("여행 인원")}
            <input type="number" min="1" max="99" step="1" required name="travelers"
              value={form.travelers} onChange={field}
            />
          </label>
        </div>
        {!isNew && Number(form.daysCount) < plan.daysCount && (
          <p className="inline-note">{t("줄어든 날짜의 일정은 보관됩니다. 여행 기간을 다시 늘리면 복원됩니다.")}</p>
        )}
        <div className="form-row">
          <CurrencyField label={t("여행 통화")} name="currency" currency={form.currency}
            onChange={({ target }) => changeCurrencyFields({ ...form, currency: target.value })}
          />
          <CurrencyField label={t("환산 통화")} name="baseCurrency" currency={form.baseCurrency}
            onChange={({ target }) => changeCurrencyFields({ ...form, baseCurrency: target.value })}
          />
        </div>
        <div className={showRate ? "form-row" : undefined}>
          <label className="field">
            {t("전체 목표 예산 ({currency})", { currency: form.currency })}
            <input type="number" min="0" max="1000000000" step="any" required
              name="budget" value={form.budget} onChange={field}
            />
          </label>
          {showRate && (
            <label className="field">
              {t("{unit} {from}당 {to}", { unit, from: form.currency, to: form.baseCurrency })}
              <input type="number" min="0.000000001" max={MAX_UNIT_RATE * unit}
                step="any" value={rate} onChange={(e) => setRate(e.target.value)}
                placeholder={t("환율 직접 입력")}
              />
            </label>
          )}
        </div>
        {showRate && <p className="form-hint">{t("직접 입력한 환율로 예상 비용을 환산합니다.")}</p>}
        {hasCosts && form.currency !== original.currency && (
          <label className="currency-confirmation inline-note">
            <input type="checkbox" required checked={acceptCurrency}
              onChange={(e) => setAcceptCurrency(e.target.checked)}
            />
            <span>{t("저장한 비용과 목표 예산의 숫자는 그대로 두고 통화를 {from}에서 {to}로 바꿉니다.", {
              from: original.currency, to: form.currency,
            })}</span>
          </label>
        )}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>{t("취소")}</button>
          <button className="btn primary" type="submit">
            {t(isNew ? "여행 만들기" : "설정 저장")}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
