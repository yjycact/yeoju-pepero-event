"use client";

import type { ReactNode } from "react";
import { formatKst } from "@/lib/time";

const BADGE_COLORS = ["bg-berry-500", "bg-choco-500", "bg-[#e0a43a]"];

export default function MissionCard({
  number,
  title,
  guide,
  steps,
  completed,
  completedAt,
  children,
}: {
  number: 1 | 2 | 3;
  title: string;
  guide: string;
  steps?: string[];
  completed: boolean;
  completedAt: string | null;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`mission-${number}-title`}
      className={`relative overflow-hidden rounded-3xl border-2 p-5 shadow-soft transition-colors ${
        completed ? "border-mint bg-[#f1fbf8]" : "border-cream-200 bg-white"
      }`}
    >
      <header className="flex items-start gap-3">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-xl text-white shadow-soft ${
            completed ? "bg-[#3fb89c]" : BADGE_COLORS[number - 1]
          }`}
          aria-hidden="true"
        >
          {completed ? "✓" : number}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-choco-400">MISSION {number}</p>
          <h3 id={`mission-${number}-title`} className="font-display text-[1.35rem] leading-snug text-choco-600">
            {title}
          </h3>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
            completed ? "bg-[#3fb89c] text-white" : "bg-cream-200 text-choco-400"
          }`}
        >
          {completed ? "완료" : "도전 중"}
        </span>
      </header>

      {completed ? (
        <p className="mt-4 rounded-2xl bg-white/80 px-4 py-3 text-base font-semibold text-[#23866f]">
          🎉 미션 완료! <span className="text-sm font-normal text-choco-400">({formatKst(completedAt)})</span>
        </p>
      ) : (
        <>
          <p className="mt-4 text-base leading-relaxed text-choco-600">{guide}</p>
          {steps && steps.length > 0 && (
            <ol className="mt-3 space-y-1.5 rounded-2xl bg-cream-100 px-4 py-3 text-[0.95rem] text-choco-500">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-bold text-berry-500">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4">{children}</div>
        </>
      )}
    </section>
  );
}
