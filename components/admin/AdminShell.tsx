"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import type { AdminRole } from "@/lib/types";
import { AdminContext, type AdminCtx } from "./AdminContext";

const NAV = [
  { href: "/admin", label: "대시보드" },
  { href: "/admin/participants", label: "참가자 현황" },
  { href: "/admin/proofs", label: "인증사진" },
  { href: "/admin/entries", label: "경품 응모자" },
  { href: "/admin/settings", label: "이벤트 설정" },
  { href: "/check", label: "시스템 점검" },
];

type Status = "checking" | "ok" | "error";

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const nextRouter = useRouter();
  // 라우터 객체가 바뀌어도 권한 확인이 반복 실행되지 않도록 ref로 보관
  const routerRef = useRef(nextRouter);
  routerRef.current = nextRouter;
  const isLogin = pathname === "/admin/login";
  const [status, setStatus] = useState<Status>("checking");
  const [role, setRole] = useState<AdminRole | null>(null);
  const [message, setMessage] = useState("");

  const signOut = useCallback(async () => {
    try {
      await apiFetch("/api/admin/logout", { method: "POST" });
    } finally {
      routerRef.current.replace("/admin/login");
    }
  }, []);

  useEffect(() => {
    if (isLogin) return;
    let cancelled = false;
    (async () => {
      setStatus("checking");
      try {
        const res = await apiFetch<{ role: AdminRole }>("/api/admin/me");
        if (cancelled) return;
        setRole(res.role);
        setStatus("ok");
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ClientApiError && e.status === 401) {
          routerRef.current.replace("/admin/login");
          return;
        }
        setMessage(e instanceof ClientApiError ? e.message : "관리자 정보를 확인하지 못했어요.");
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLogin]);

  const ctx = useMemo<AdminCtx | null>(() => (role ? { role, signOut } : null), [role, signOut]);

  if (isLogin) return <div className="min-h-dvh bg-cream-100">{children}</div>;

  if (status !== "ok" || !ctx) {
    return (
      <div className="grid min-h-dvh place-items-center bg-cream-100 p-6 text-center">
        {status === "checking" ? (
          <p className="text-lg font-semibold text-choco-500">관리자 확인 중…</p>
        ) : (
          <div className="max-w-sm rounded-2xl bg-white p-6 shadow-soft">
            <p className="text-lg font-bold text-choco-600">{message}</p>
            <div className="mt-4 flex justify-center gap-2">
              <a href="/check" className="rounded-xl border border-cream-300 px-4 py-2 font-bold text-choco-600">
                시스템 점검
              </a>
              <button onClick={signOut} className="rounded-xl bg-choco-500 px-4 py-2 font-bold text-white">
                다시 로그인
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <AdminContext.Provider value={ctx}>
      <div className="min-h-dvh bg-[#faf7f2] text-choco-700">
        <header className="sticky top-0 z-30 border-b border-cream-300 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/admin" className="font-display text-lg text-choco-600">
              🍫 빼빼로 이벤트 관리자
            </Link>
            <nav className="flex flex-wrap gap-1" aria-label="관리자 메뉴">
              {NAV.map((n) => {
                const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                      active ? "bg-choco-500 text-white" : "text-choco-500 hover:bg-cream-100"
                    }`}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="text-choco-400">
                <b>{ctx.role === "owner" ? "최고 관리자" : "운영 담당"}</b>로 로그인됨
              </span>
              <button onClick={signOut} className="rounded-lg border border-cream-300 px-3 py-1.5 font-semibold hover:bg-cream-100">
                로그아웃
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </div>
    </AdminContext.Provider>
  );
}
