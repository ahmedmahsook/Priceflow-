import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../hooks/useNotifications";
import {
  BellIcon,
  CheckIcon,
  ShieldCheckIcon,
  PackageIcon,
} from "./icons";

function ToastIcon({ type }) {
  const t = (type || "").toUpperCase();

  if (t === "OUTBID") {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
        <BellIcon width={16} height={16} />
      </div>
    );
  }

  if (t === "AUCTION_WON") {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200">
        <CheckIcon width={16} height={16} />
      </div>
    );
  }

  if (t === "DISPUTE_RESOLVED") {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 border border-purple-200">
        <ShieldCheckIcon width={16} height={16} />
      </div>
    );
  }

  if (
    t === "ORDER_STATUS" ||
    t === "ORDER_CONFIRMED" ||
    t === "ORDER_SHIPPED" ||
    t === "ORDER_DELIVERED" ||
    t === "ORDER_COMPLETED" ||
    t === "REFUND" ||
    t === "ORDER_REFUNDED"
  ) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
        <PackageIcon width={16} height={16} />
      </div>
    );
  }

  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 border border-slate-200">
      <BellIcon width={16} height={16} />
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(100);
  const [isClosing, setIsClosing] = useState(false);
  const duration = toast.duration || 5500;

  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remainingPct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remainingPct);

      if (remainingPct <= 0) {
        clearInterval(interval);
        handleClose();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [duration]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onDismiss(toast.id);
    }, 200);
  };

  const handleActionClick = () => {
    if (toast.actionLink) {
      navigate(toast.actionLink);
    }
    handleClose();
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`pointer-events-auto relative overflow-hidden rounded-xl border border-[#BEC9C5]/80 bg-white shadow-xl transition-all duration-200 ${
        isClosing
          ? "opacity-0 translate-x-4 scale-95"
          : "opacity-100 translate-x-0 scale-100 animate-in slide-in-from-top-2 duration-200"
      }`}
    >
      <div className="flex items-start gap-3 p-3.5">
        <ToastIcon type={toast.type} />

        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-heading text-xs font-bold text-[#0B1C30] tracking-tight truncate">
              {toast.title}
            </h4>
            <span className="text-[10px] font-mono text-[#64748B] shrink-0">
              just now
            </span>
          </div>

          <p className="mt-1 font-body text-xs text-[#5D5E61] leading-relaxed line-clamp-2">
            {toast.message}
          </p>

          {toast.actionLabel && toast.actionLink && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={handleActionClick}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-3 py-1 font-body text-xs font-semibold text-white shadow-xs hover:bg-[#003730] transition-colors cursor-pointer"
              >
                <span>{toast.actionLabel}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close notification"
          className="text-[#94A3B8] hover:text-[#0B1C30] p-1 rounded-md hover:bg-slate-100 transition-colors shrink-0 -mr-1 -mt-1"
        >
          <svg
            className="w-3.5 h-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Countdown progress bar */}
      <div className="h-0.5 w-full bg-slate-100">
        <div
          className="h-full bg-[#00453D] transition-all ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default function ToastContainer() {
  const { toasts, removeToast } = useNotifications();

  if (!toasts || toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-96 sm:top-5 sm:right-5"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={removeToast} />
      ))}
    </div>
  );
}
