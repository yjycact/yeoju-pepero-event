"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import type { MissionNumber, ParticipantState } from "@/lib/types";
import MissionCard from "./MissionCard";
import PeperoStage from "./PeperoStage";
import PrizeSection from "./PrizeSection";
import ProofMission from "./ProofMission";
import QuizMission from "./QuizMission";
import { Confetti, Spinner, Toast } from "./ui";

type Phase = "loading" | "ready" | "error";

const MISSION_TITLES: Record<MissionNumber, string> = {
  1: "수련관 홈페이지 회원 인증하기",
  2: "시설 예약 인증하기",
  3: "숨겨진 퀴즈를 풀어라!",
};

export default function EventApp() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [state, setState] = useState<ParticipantState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loadCode, setLoadCode] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [burst, setBurst] = useState(0);
  const prevCount = useRef<number | null>(null);

  const applyState = useCallback((next: ParticipantState) => {
    const before = prevCount.current;
    prevCount.current = next.completedCount;
    setState(next);
    if (before !== null && next.completedCount > before) {
      setBurst((b) => b + 1);
      setToast({
        message: next.allCompleted ? "🎉 빼빼로 완성! 이제 경품에 응모해 보세요!" : "🎉 미션 완료! 빼빼로가 맛있어지고 있어요!",
        tone: "success",
      });
    }
  }, []);

  const load = useCallback(async () => {
    setPhase("loading");
    setLoadError("");
    setLoadCode("");
    try {
      // 서버가 참가자를 확인(없으면 생성)하고 HttpOnly 쿠키로 참가 정보를 연결합니다.
      const next = await apiFetch<ParticipantState>("/api/participant", { method: "POST" });
      prevCount.current = next.completedCount;
      setState(next);
      setPhase("ready");
    } catch (e) {
      const err = e instanceof ClientApiError ? e : null;
      setLoadError(err?.message ?? "이벤트 정보를 불러오지 못했어요.");
      setLoadCode(err ? `${err.code || "error"}${err.status ? `-${err.status}` : ""}` : "unknown");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (phase === "loading" && !state) {
    return (
      <main className="bg-dessert grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <p className="text-5xl" aria-hidden="true">🍫</p>
          <p className="mt-3 font-display text-xl text-choco-500">빼빼로 공방 여는 중…</p>
          <Spinner className="mt-4 text-berry-500" />
        </div>
      </main>
    );
  }

  if (phase === "error" || !state) {
    return (
      <main className="bg-dessert grid min-h-dvh place-items-center px-6 text-center">
        <div className="max-w-sm rounded-3xl bg-white p-6 shadow-soft">
          <p className="text-4xl" aria-hidden="true">😥</p>
          <p className="mt-3 text-lg font-bold text-choco-600">{loadError || "이벤트 정보를 불러오지 못했어요."}</p>
          {loadCode.startsWith("setup") && (
            <p className="mt-2 text-sm text-choco-400">운영 담당자는 이 사이트 주소 뒤에 /check 를 붙여 접속하면 원인을 확인할 수 있어요.</p>
          )}
          <p className="mt-2 text-xs text-choco-400">오류 코드: {loadCode}</p>
          <button
            type="button"
            onClick={load}
            className="mt-5 min-h-12 w-full rounded-2xl bg-berry-500 px-4 font-bold text-white shadow-pop"
          >
            다시 시도하기
          </button>
        </div>
      </main>
    );
  }

  const s = state.settings;
  const locked = !state.eventOpen;
  const onMissionDone = (next: ParticipantState) => applyState(next);

  return (
    <main className="bg-dessert min-h-dvh pb-16">
      <Confetti burstKey={burst} />
      {toast && <Toast message={toast.message} tone={toast.tone} onDone={() => setToast(null)} />}

      <div className="mx-auto w-full max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
        {/* 1~2. 이벤트명·안내 문구 */}
        <header className="text-center">
          <p className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-choco-400 shadow-soft">
            🏫 여주시청소년수련관 · 청소년전용공간 · 11월 이벤트
          </p>
          <h1 className="mt-4 font-display text-[2rem] leading-tight text-choco-600 sm:text-4xl">{s.eventTitle}</h1>
          <p className="mt-3 text-[1.05rem] leading-relaxed text-choco-500">{s.eventDescription}</p>
          <p className="mt-1 text-sm text-choco-400">
            기간: {s.startDate.replaceAll("-", ".")} ~ {s.endDate.replaceAll("-", ".")}
          </p>
        </header>

        {locked && (
          <div role="alert" className="mt-5 rounded-2xl border-2 border-choco-400/20 bg-cream-200 p-4 text-center font-bold text-choco-600">
            ⏰ {state.eventClosedReason}
          </div>
        )}

        {/* 3~4. 진행률 + 빼빼로 애니메이션 */}
        <section aria-label="미션 진행률" className="mt-6 rounded-[2rem] bg-white/90 p-5 shadow-soft">
          <div className="flex items-end justify-between">
            <p className="font-display text-lg text-choco-500">나의 빼빼로 진행률</p>
            <p className="font-display text-2xl text-berry-500">
              {state.completedCount}
              <span className="text-base text-choco-400"> / 3</span>
            </p>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={state.completedCount} aria-label="완료한 미션 수">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-3 overflow-hidden rounded-full bg-cream-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-choco-400 to-berry-500 transition-[width] duration-700"
                  style={{ width: n <= state.completedCount ? "100%" : "0%" }}
                />
              </div>
            ))}
          </div>
          <div className="mt-4">
            <PeperoStage count={state.completedCount} />
          </div>
          <ul className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-bold">
            {([1, 2, 3] as MissionNumber[]).map((n) => (
              <li
                key={n}
                className={`rounded-xl px-1 py-2 ${state.missions[n].completed ? "bg-[#e3f6f1] text-[#23866f]" : "bg-cream-100 text-choco-400"}`}
              >
                {state.missions[n].completed ? "✓ " : ""}미션 {n}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-6 text-center text-sm font-semibold text-choco-400">미션은 원하는 순서대로 도전할 수 있어요!</p>

        {/* 5~7. 미션 카드 */}
        <div className="mt-3 space-y-4">
          <MissionCard
            number={1}
            title={MISSION_TITLES[1]}
            guide="여주시청소년수련관 홈페이지에 로그인한 후, 마이페이지 화면을 캡처하여 인증해 주세요!"
            steps={["수련관 홈페이지 접속", "홈페이지 로그인", "마이페이지로 이동", "마이페이지 화면 캡처", "캡처한 사진 선택 후 제출"]}
            completed={state.missions[1].completed}
            completedAt={state.missions[1].completedAt}
          >
            <ProofMission
              mission={1}
              linkUrl={s.homepageUrl}
              linkLabel="수련관 홈페이지 바로가기"
              exampleLabel="마이페이지 캡처 예시 보기"
              exampleImageUrl={s.mission1ExampleUrl}
              exampleGuide="로그인한 상태의 마이페이지(회원 정보) 화면이 보이도록 캡처해 주세요."
              disabled={locked}
              onCompleted={onMissionDone}
            />
          </MissionCard>

          <MissionCard
            number={2}
            title={MISSION_TITLES[2]}
            guide="여주시청소년수련관 홈페이지에서 청소년전용공간을 예약하고, 예약 내역을 캡처하여 인증해 주세요!"
            steps={["수련관 홈페이지 접속", "청소년전용공간 예약", "예약 내역 확인", "예약 내역 화면 캡처", "캡처한 사진 선택 후 제출"]}
            completed={state.missions[2].completed}
            completedAt={state.missions[2].completedAt}
          >
            <ProofMission
              mission={2}
              linkUrl={s.reservationUrl}
              linkLabel="시설 예약 바로가기"
              exampleLabel="예약 내역 캡처 예시 보기"
              exampleImageUrl={s.mission2ExampleUrl}
              exampleGuide="예약한 시설 이름과 날짜가 보이는 예약 내역 화면을 캡처해 주세요."
              disabled={locked}
              onCompleted={onMissionDone}
            />
          </MissionCard>

          <MissionCard
            number={3}
            title={MISSION_TITLES[3]}
            guide="숨겨진 퀴즈를 찾아 정답을 맞혀 보세요! 틀려도 다시 도전할 수 있어요."
            completed={state.missions[3].completed}
            completedAt={state.missions[3].completedAt}
          >
            <QuizMission
              question={s.quiz.question}
              options={s.quiz.options}
              disabled={locked}
              onCompleted={(next) => {
                onMissionDone(next);
                if (!next.allCompleted) setToast({ message: "🎉 정답입니다! 미션 완료!", tone: "success" });
              }}
            />
          </MissionCard>
        </div>

        {/* 8. 최종 경품 응모 */}
        <div className="mt-6">
          <PrizeSection state={state} onSubmitted={(next) => setState(next)} />
        </div>

        <footer className="mt-8 space-y-2 text-center text-xs leading-relaxed text-choco-400">
          <p>
            진행 상황은 이 기기의 이 브라우저에 연결되어 저장돼요.
            <br />
            브라우저 데이터를 삭제하거나 다른 기기·브라우저로 접속하면 진행 상황이 복원되지 않을 수 있어요.
          </p>
          {state.participant && <p>참가 번호: {state.participant.shortId}</p>}
          <p>문의: 여주시청소년수련관 청소년전용공간</p>
        </footer>
      </div>
    </main>
  );
}
