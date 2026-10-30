"use client";

import { useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { formatPhone, normalizeName, normalizePhone } from "@/lib/validation";
import { formatKst } from "@/lib/time";
import type { ParticipantState } from "@/lib/types";
import { ErrorText, Spinner } from "./ui";

export default function PrizeSection({
  state,
  onSubmitted,
}: {
  state: ParticipantState;
  onSubmitted: (state: ParticipantState) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [ageOk, setAgeOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showDetail, setShowDetail] = useState(false);

  // 응모 완료 상태
  if (state.entry.submitted) {
    return (
      <section className="animate-pop-in rounded-3xl border-2 border-berry-200 bg-white p-6 text-center shadow-pop">
        <p className="text-4xl" aria-hidden="true">🎁</p>
        <h2 className="mt-2 font-display text-2xl text-berry-600">응모 완료!</h2>
        <p className="mt-2 text-base leading-relaxed text-choco-600">
          경품 응모가 완료되었습니다! 이벤트에 참여해 주셔서 감사합니다.
        </p>
        <p className="mt-2 text-sm text-choco-400">응모 일시: {formatKst(state.entry.submittedAt)}</p>
      </section>
    );
  }

  const locked = !state.allCompleted || !state.eventOpen;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError("이름을 입력해 주세요.");
    if (!normalizeName(name)) return setError("이름은 1~20자로 입력해 주세요.");
    if (!phone.trim()) return setError("연락처를 입력해 주세요.");
    if (!normalizePhone(phone)) return setError("휴대전화 번호를 정확히 입력해 주세요. (예: 010-1234-5678)");
    if (!consent) return setError("개인정보 수집·이용에 동의해 주세요.");
    if (!ageOk) return setError("만 14세 이상이거나 법정대리인 동의를 받았는지 확인해 주세요.");
    setBusy(true);
    setError("");
    try {
      const next = await apiFetch<ParticipantState>("/api/entries", {
        method: "POST",
        body: { name, phone, consent, ageConfirmed: ageOk },
      });
      // 서버 저장이 확인된 경우에만 완료 화면으로 전환
      setName("");
      setPhone("");
      onSubmitted(next);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "응모 정보를 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-3xl border-2 border-cream-200 bg-white p-5 shadow-soft" aria-labelledby="prize-title">
      <h2 id="prize-title" className="text-center font-display text-2xl text-choco-600">
        🎁 최종 경품 응모
      </h2>

      {!open ? (
        <div className="mt-4 text-center">
          <button
            type="button"
            disabled={locked}
            onClick={() => setOpen(true)}
            className={`inline-flex min-h-14 w-full items-center justify-center rounded-2xl px-4 py-3 font-display text-xl transition active:scale-[0.98] ${
              locked
                ? "cursor-not-allowed bg-cream-200 text-choco-400"
                : "animate-pop-in bg-gradient-to-r from-berry-500 to-[#ff8fb1] text-white shadow-pop hover:brightness-105"
            }`}
          >
            {locked ? "🔒 경품 응모하기" : "경품 응모하기"}
          </button>
          <p className="mt-2 text-sm text-choco-400">
            {!state.eventOpen
              ? state.eventClosedReason
              : state.allCompleted
                ? "빼빼로를 완성했어요! 지금 응모해 보세요."
                : `미션 3개를 모두 완료하면 응모할 수 있어요. (현재 ${state.completedCount}/3)`}
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <label className="block">
            <span className="text-sm font-bold text-choco-500">이름</span>
            <input
              type="text"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              maxLength={20}
              autoComplete="name"
              placeholder="홍길동"
              className="mt-1 block min-h-12 w-full rounded-2xl border-2 border-cream-200 bg-cream-50 px-4 text-base outline-none focus:border-berry-400"
            />
          </label>
          <label className="block">
            <span className="text-sm font-bold text-choco-500">연락처 (휴대전화)</span>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => { setPhone(formatPhone(e.target.value)); setError(""); }}
              maxLength={13}
              autoComplete="tel"
              placeholder="010-1234-5678"
              className="mt-1 block min-h-12 w-full rounded-2xl border-2 border-cream-200 bg-cream-50 px-4 text-base outline-none focus:border-berry-400"
            />
          </label>

          <div className="rounded-2xl bg-cream-100 p-4 text-sm leading-relaxed text-choco-600">
            <p>{state.settings.prizeNotice}</p>
            <button
              type="button"
              onClick={() => setShowDetail((v) => !v)}
              className="mt-2 font-bold text-berry-600 underline underline-offset-2"
              aria-expanded={showDetail}
            >
              {showDetail ? "자세한 내용 접기" : "보유기간·동의 거부권 자세히 보기"}
            </button>
            {showDetail && <p className="mt-2 whitespace-pre-line text-choco-500">{state.settings.privacyNotice}</p>}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-cream-200 p-3">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => { setConsent(e.target.checked); setError(""); }}
              className="mt-0.5 h-6 w-6 shrink-0 accent-berry-500"
            />
            <span className="text-base font-semibold text-choco-600">(필수) 개인정보 수집 및 이용에 동의합니다.</span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-cream-200 p-3">
            <input
              type="checkbox"
              checked={ageOk}
              onChange={(e) => { setAgeOk(e.target.checked); setError(""); }}
              className="mt-0.5 h-6 w-6 shrink-0 accent-berry-500"
            />
            <span className="text-base font-semibold text-choco-600">
              (필수) 만 14세 이상입니다. 만 14세 미만인 경우 법정대리인(보호자)의 동의를 받았습니다.
            </span>
          </label>

          <ErrorText>{error}</ErrorText>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-berry-500 px-4 py-3 font-display text-xl text-white shadow-pop transition hover:bg-berry-600 active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? (
              <>
                <Spinner /> 응모 중…
              </>
            ) : (
              "응모 완료하기"
            )}
          </button>
        </form>
      )}
    </section>
  );
}
