"use client";

import { useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import type { ParticipantState } from "@/lib/types";
import { ErrorText, Spinner } from "./ui";

export default function QuizMission({
  question,
  options,
  disabled,
  onCompleted,
}: {
  question: string;
  options: [string, string, string, string];
  disabled: boolean;
  onCompleted: (state: ParticipantState) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState("");
  const [error, setError] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [revealed, setRevealed] = useState(false);

  if (!revealed) {
    return (
      <button
        type="button"
        onClick={() => setRevealed(true)}
        disabled={disabled}
        className="group flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-berry-200 bg-gradient-to-br from-cream-100 to-berry-100 px-4 py-5 transition active:scale-[0.98] disabled:opacity-50"
      >
        <span className="text-3xl transition group-hover:scale-110" aria-hidden="true">🔍</span>
        <span className="font-display text-lg text-berry-600">숨겨진 퀴즈 찾기</span>
        <span className="text-xs text-choco-400">눌러서 퀴즈를 열어 보세요</span>
      </button>
    );
  }

  const check = async () => {
    if (busy) return;
    if (!selected) {
      setError("보기를 선택해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    setWrong("");
    try {
      const res = await apiFetch<{ correct: boolean; message: string; state?: ParticipantState }>("/api/missions/quiz", {
        method: "POST",
        body: { answer: selected },
      });
      if (res.correct && res.state) {
        onCompleted(res.state);
      } else {
        setWrong(res.message || "아쉽지만 정답이 아니에요. 다시 도전해 보세요!");
        setShakeKey((k) => k + 1);
        setSelected(null);
      }
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "정답을 확인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-gradient-to-br from-cream-100 to-berry-100 p-4">
        <p className="text-xs font-bold text-berry-600">Q.</p>
        <p className="mt-1 font-display text-lg leading-snug text-choco-600">{question}</p>
      </div>

      <div key={shakeKey} role="radiogroup" aria-label="퀴즈 보기" className={`grid grid-cols-1 gap-2 ${shakeKey ? "animate-shake" : ""}`}>
        {options.map((opt, i) => {
          const n = i + 1;
          const active = selected === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={busy || disabled}
              onClick={() => {
                setSelected(n);
                setError("");
              }}
              className={`flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-base font-semibold transition active:scale-[0.99] disabled:opacity-50 ${
                active
                  ? "border-berry-500 bg-berry-100 text-berry-600"
                  : "border-cream-200 bg-white text-choco-600 hover:border-berry-200"
              }`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                  active ? "bg-berry-500 text-white" : "bg-cream-200 text-choco-500"
                }`}
              >
                {n}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {wrong && (
        <p role="alert" className="animate-pop-in rounded-xl bg-cream-200 px-3 py-2 text-center text-base font-bold text-choco-600">
          😢 {wrong}
        </p>
      )}
      <ErrorText>{error}</ErrorText>

      <button
        type="button"
        onClick={check}
        disabled={busy || disabled}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-berry-500 px-4 py-3 text-lg font-bold text-white shadow-pop transition hover:bg-berry-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? (
          <>
            <Spinner /> 확인 중…
          </>
        ) : (
          "정답 확인"
        )}
      </button>
    </div>
  );
}
