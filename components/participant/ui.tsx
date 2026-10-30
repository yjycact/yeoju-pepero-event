"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** 접근성 있는 모달 (ESC/배경 클릭으로 닫기, 스크롤 잠금) */
export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-choco-700/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-cream-50 p-5 shadow-soft sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-choco-600">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-200 text-xl text-choco-500 hover:bg-cream-300"
            aria-label="닫기"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** 하단 토스트 메시지 */
export function Toast({ message, tone, onDone }: { message: string; tone: "success" | "error"; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4" role="status" aria-live="polite">
      <div
        className={`animate-pop-in max-w-sm rounded-2xl px-5 py-3 text-center text-base font-semibold text-white shadow-pop ${
          tone === "success" ? "bg-berry-500" : "bg-choco-600"
        }`}
      >
        {message}
      </div>
    </div>
  );
}

const CONFETTI_COLORS = ["#f0668f", "#ffd866", "#7fd6c2", "#8cc8ff", "#6b3f26", "#ffc8d8"];

/** 미션 완료 축하 색종이 (burstKey가 바뀔 때마다 재생) */
export function Confetti({ burstKey }: { burstKey: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!burstKey) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2300);
    return () => clearTimeout(t);
  }, [burstKey]);
  if (!visible) return null;
  return (
    <div key={burstKey} className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => {
        const left = (i * 37) % 100;
        const style = {
          left: `${left}%`,
          background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          animationDelay: `${(i % 9) * 60}ms`,
          ["--dx" as string]: `${((i * 53) % 120) - 60}px`,
          ["--rot" as string]: `${360 + ((i * 97) % 540)}deg`,
          borderRadius: i % 3 === 0 ? "999px" : "3px",
        };
        return <span key={i} className="confetti-piece" style={style} />;
      })}
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-[3px] border-current border-r-transparent align-[-4px] ${className}`}
      aria-hidden="true"
    />
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="animate-pop-in rounded-xl bg-berry-100 px-3 py-2 text-sm font-semibold text-berry-600">
      {children}
    </p>
  );
}
