"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";

/** 관리자 API 조회 훅 (토큰 자동 첨부, 오류 메시지 처리) */
export function useAdminQuery<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const id = ++seq.current;
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<T>(path);
      if (id === seq.current) setData(res);
    } catch (e) {
      if (id === seq.current) setError(e instanceof ClientApiError ? e.message : "데이터를 불러오지 못했어요.");
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

export function PageTitle({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl text-choco-600">{title}</h1>
        {desc && <p className="mt-1 text-sm text-choco-400">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-cream-200 bg-white p-5 shadow-soft ${className}`}>{children}</section>;
}

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "info" | "success" }) {
  if (!children) return null;
  const cls =
    tone === "error"
      ? "bg-berry-100 text-berry-600"
      : tone === "success"
        ? "bg-[#e3f6f1] text-[#23866f]"
        : "bg-cream-100 text-choco-500";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-semibold ${cls}`}>
      {children}
    </p>
  );
}

export const inputCls =
  "h-10 rounded-lg border border-cream-300 bg-white px-3 text-sm outline-none focus:border-berry-400";
export const btnCls =
  "inline-flex h-10 items-center justify-center gap-1 rounded-lg px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary = `${btnCls} bg-choco-500 text-white hover:bg-choco-600`;
export const btnGhost = `${btnCls} border border-cream-300 bg-white text-choco-600 hover:bg-cream-100`;

export function Pagination({
  page,
  size,
  total,
  onChange,
}: {
  page: number;
  size: number;
  total: number;
  onChange: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-choco-400">
        총 <b className="text-choco-600">{total.toLocaleString()}</b>건 · {page}/{pages} 페이지
      </span>
      <div className="flex gap-1">
        <button className={btnGhost} disabled={page <= 1} onClick={() => onChange(1)}>
          처음
        </button>
        <button className={btnGhost} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          이전
        </button>
        <button className={btnGhost} disabled={page >= pages} onClick={() => onChange(page + 1)}>
          다음
        </button>
        <button className={btnGhost} disabled={page >= pages} onClick={() => onChange(pages)}>
          마지막
        </button>
      </div>
    </div>
  );
}

export function YesNo({ value, yes = "완료", no = "-" }: { value: boolean; yes?: string; no?: string }) {
  return value ? (
    <span className="inline-block rounded-full bg-[#e3f6f1] px-2 py-0.5 text-xs font-bold text-[#23866f]">✓ {yes}</span>
  ) : (
    <span className="text-xs text-choco-400">{no}</span>
  );
}

/** URLSearchParams 생성 (빈 값 제외) */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === "" || v === false) continue;
    sp.set(k, v === true ? "1" : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
