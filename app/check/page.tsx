"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { formatKst } from "@/lib/time";

interface Check {
  key: string;
  label: string;
  ok: boolean;
  warn?: boolean;
  detail: string;
  fix?: string;
}

/**
 * 배포 환경 점검 페이지 (/check)
 * 비밀값은 표시하지 않고, 각 항목의 정상 여부와 해결 방법만 보여줍니다.
 */
export default function CheckPage() {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [allOk, setAllOk] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch<{ ok: boolean; checks: Check[]; checkedAt: string }>("/api/health");
      setChecks(res.checks);
      setAllOk(res.ok);
      setAt(res.checkedAt);
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "점검을 실행하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    run();
  }, [run]);

  const participantUrl = origin ? `${origin}/` : "";

  return (
    <main className="min-h-dvh bg-cream-100 px-4 py-8 text-choco-700">
      <div className="mx-auto max-w-2xl space-y-5">
        <header>
          <h1 className="font-display text-2xl text-choco-600">🔧 이벤트 사이트 시스템 점검</h1>
          <p className="mt-1 text-sm text-choco-400">
            참가자가 QR로 접속했을 때 정상 작동하는 데 필요한 설정을 실제로 확인합니다. (비밀번호·키 값은 표시하지 않아요)
          </p>
        </header>

        <section
          className={`rounded-2xl p-5 shadow-soft ${checks === null ? "bg-white" : allOk ? "bg-[#e3f6f1]" : "bg-berry-100"}`}
          aria-live="polite"
        >
          {checks === null && !error ? (
            <p className="font-bold">점검 중…</p>
          ) : error ? (
            <p className="font-bold text-berry-600">{error}</p>
          ) : allOk ? (
            <p className="text-lg font-bold text-[#23866f]">✅ 모든 점검 통과 — 참가자가 QR로 바로 참여할 수 있어요!</p>
          ) : (
            <p className="text-lg font-bold text-berry-600">❌ 해결이 필요한 항목이 있어요. 아래 빨간 항목의 해결 방법을 따라 주세요.</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <button onClick={run} disabled={busy} className="rounded-lg bg-choco-500 px-4 py-2 font-bold text-white disabled:opacity-50">
              {busy ? "점검 중…" : "다시 점검"}
            </button>
            {at && <span className="text-choco-400">마지막 점검: {formatKst(at)}</span>}
          </div>
        </section>

        {checks && (
          <ul className="space-y-2">
            {checks.map((c) => (
              <li key={c.key} className="rounded-xl bg-white p-4 shadow-soft">
                <div className="flex items-start gap-3">
                  <span className="text-xl" aria-hidden="true">{c.ok ? "✅" : c.warn ? "⚠️" : "❌"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{c.label}</p>
                    <p className="break-all text-sm text-choco-500">{c.detail}</p>
                    {!c.ok && c.fix && <p className="mt-1 rounded-lg bg-cream-100 px-3 py-2 text-sm text-choco-600">👉 {c.fix}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="font-display text-lg text-choco-600">📱 QR코드에 넣을 참가자 주소</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-cream-100 px-3 py-2 text-sm">{participantUrl || "…"}</code>
            <button
              className="rounded-lg border border-cream-300 px-3 py-2 text-sm font-bold"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(participantUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* noop */
                }
              }}
            >
              {copied ? "복사됨!" : "주소 복사"}
            </button>
            <a href="/" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-berry-500 px-3 py-2 text-sm font-bold text-white">
              참가자 화면 열어 보기
            </a>
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-choco-500">
            <li>
              이 주소가 <b>…vercel.app</b> 으로 끝나는 <b>짧은 기본 주소</b>인지 확인하세요. 배포마다 바뀌는 긴 주소(프로젝트명-영문숫자-계정명.vercel.app)는 QR에 넣지 마세요.
            </li>
            <li>로그인하지 않은 휴대폰(시크릿 모드 또는 LTE/5G)으로 열었을 때 빼빼로 화면이 바로 떠야 합니다.</li>
            <li>Vercel 로그인 화면이 뜨면: Vercel › Settings › Deployment Protection › Vercel Authentication 을 Disabled 로 바꾸세요.</li>
            <li>관리자 페이지 주소: <code>{origin}/admin</code> (QR에는 넣지 마세요)</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
