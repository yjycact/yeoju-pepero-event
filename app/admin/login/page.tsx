"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";

/** 비밀번호만 입력하는 관리자 로그인 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!password) {
      setError("비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/admin/login", { method: "POST", body: { password } });
      setPassword("");
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "로그인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-soft" noValidate>
        <p className="text-center text-4xl" aria-hidden="true">🍫</p>
        <h1 className="mt-2 text-center font-display text-2xl text-choco-600">관리자 로그인</h1>
        <p className="mt-1 text-center text-sm text-choco-400">빼빼로 이벤트 운영 담당자 전용</p>
        <label className="mt-6 block">
          <span className="text-sm font-bold text-choco-500">관리자 비밀번호</span>
          <div className="relative mt-1">
            <input
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              className="block h-12 w-full rounded-xl border-2 border-cream-200 px-3 pr-16 outline-none focus:border-berry-400"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-choco-400 hover:bg-cream-100"
            >
              {show ? "숨기기" : "보기"}
            </button>
          </div>
        </label>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-berry-100 px-3 py-2 text-sm font-semibold text-berry-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 h-12 w-full rounded-xl bg-choco-500 font-bold text-white hover:bg-choco-600 disabled:opacity-60"
        >
          {busy ? "확인 중…" : "로그인"}
        </button>
        <p className="mt-4 text-center text-xs text-choco-400">
          비밀번호는 Vercel 환경변수 <code>ADMIN_PASSWORD</code>에 설정한 값입니다.
          <br />
          <a href="/check" className="underline">시스템 점검 페이지</a>에서 설정 상태를 확인할 수 있어요.
        </p>
      </form>
    </main>
  );
}
