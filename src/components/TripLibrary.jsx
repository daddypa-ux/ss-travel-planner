import React from "react";
import { Copy, FolderOpen, Plus, Trash2 } from "lucide-react";
import { useI18n } from "../i18n.jsx";
import Modal from "./Modal.jsx";

export default function TripLibrary({ trips, activeId, onClose, onOpen, onCopy, onDelete, onCreate }) {
  const { t, countryName } = useI18n();
  return (
    <Modal
      title={t("여행 보관함")}
      subtitle={t("여행은 현재 브라우저에 저장됩니다. 다른 기기로 옮길 때는 JSON 백업을 이용하세요.")}
      onClose={onClose}
      wide
    >
      {trips.length ? (
        <ul className="trip-list">
          {trips.map((trip) => {
            const { id, plan } = trip;
            const details = [
              plan.destination,
              countryName(plan.country),
              t("{days}일", { days: plan.daysCount }),
              plan.currency,
            ].filter(Boolean).join(" · ");
            return (
              <li key={id} className="trip-list-item">
                <button className="trip-list-open" onClick={() => onOpen(id)}
                  aria-current={id === activeId ? "true" : undefined}
                >
                  <FolderOpen size={19} />
                  <span>
                    <strong>{plan.title}</strong>
                    <small>{details}</small>
                    {!trip.saved && <small className="field-error">{t("저장 실패 · 백업 필요")}</small>}
                  </span>
                </button>
                <div className="trip-list-actions">
                  <button className="icon-btn" aria-label={t("{title} 복사", { title: plan.title })}
                    title={t("복사")} onClick={() => onCopy(trip)}
                  >
                    <Copy size={17} />
                  </button>
                  <button className="icon-btn" aria-label={t("{title} 삭제", { title: plan.title })}
                    title={t("삭제")} onClick={() => onDelete(trip)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="modal-body-text">{t("저장한 여행이 아직 없어요.")}</p>}
      <div className="modal-actions">
        <button className="btn primary" onClick={onCreate}><Plus size={16} /> {t("새 여행 만들기")}</button>
      </div>
    </Modal>
  );
}
