import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "../i18n.jsx";

export default function Modal({ title, subtitle, children, onClose, wide = false }) {
  const ref = useRef(null);
  const { t } = useI18n();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("input:not([type=checkbox]), textarea, select")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target !== ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        if (
          e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom
        ) onClose();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-head">
        <div>
          <h2 id="modal-title">{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label={t("창 닫기")}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
