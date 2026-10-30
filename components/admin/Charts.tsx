"use client";

import { useMemo, useState } from "react";
import type { DailyRow, StatsSummary } from "@/lib/types";
import { formatPct } from "@/lib/analytics/math";

const BAR_COLOR = "#8a5a3c";
const LINE_COLOR = "#d94a76";

/** 미션별 완료 인원 막대그래프 (가로 막대, 값 직접 표기) */
export function MissionBars({ summary }: { summary: StatsSummary }) {
  const max = Math.max(1, summary.active, ...summary.missions.map((m) => m.completed));
  const names = ["미션 1 · 홈페이지 회원 인증", "미션 2 · 시설 예약 인증", "미션 3 · 숨겨진 퀴즈"];
  return (
    <div className="space-y-4" role="list" aria-label="미션별 완료 인원">
      {summary.missions.map((m, i) => (
        <div key={m.mission} role="listitem" className="group">
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold text-choco-600">{names[i]}</span>
            <span className="text-choco-500">
              <b className="text-base text-choco-700">{m.completed.toLocaleString()}명</b>
              <span className="ml-2 text-xs text-choco-400">완료율 {formatPct(m.rate)}</span>
            </span>
          </div>
          <div className="relative h-7 rounded-md bg-cream-100" title={`${names[i]}: ${m.completed}명 (실제 참여 인원 대비 ${formatPct(m.rate)}, 미완료 ${m.incomplete}명)`}>
            <div
              className="h-full rounded-r-[4px] transition-[width] duration-500 group-hover:brightness-110"
              style={{ width: `${(m.completed / max) * 100}%`, background: BAR_COLOR, minWidth: m.completed > 0 ? 4 : 0 }}
            />
          </div>
        </div>
      ))}
      <p className="text-xs text-choco-400">막대 길이 기준: 실제 참여 인원 {summary.active.toLocaleString()}명</p>
    </div>
  );
}

type Metric = "visitors" | "active" | "completed" | "entries";
const METRICS: Array<{ key: Metric; label: string }> = [
  { key: "visitors", label: "접속 인원" },
  { key: "active", label: "실제 참여(최초 미션 완료)" },
  { key: "completed", label: "전체 미션 완료" },
  { key: "entries", label: "경품 응모" },
];

function pick(row: DailyRow, metric: Metric, cumulative: boolean): number {
  switch (metric) {
    case "visitors": return cumulative ? row.cumVisitors : row.newVisitors;
    case "active": return cumulative ? row.cumActive : row.newActive;
    case "completed": return cumulative ? row.cumCompleted : row.newCompleted;
    case "entries": return cumulative ? row.cumEntries : row.newEntries;
  }
}

/** 날짜별 추이 (지표 1개씩 선택 · 일별/누적 전환 · 마우스 오버 툴팁) */
export function DailyChart({ rows }: { rows: DailyRow[] }) {
  const [metric, setMetric] = useState<Metric>("visitors");
  const [cumulative, setCumulative] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const W = 760;
  const H = 260;
  const pad = { l: 44, r: 16, t: 16, b: 34 };
  const values = useMemo(() => rows.map((r) => pick(r, metric, cumulative)), [rows, metric, cumulative]);
  const maxV = Math.max(1, ...values);
  const niceMax = (() => {
    const step = Math.pow(10, Math.floor(Math.log10(maxV)));
    return Math.ceil(maxV / step) * step;
  })();
  const n = rows.length;
  const x = (i: number) => pad.l + (n <= 1 ? (W - pad.l - pad.r) / 2 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / niceMax) * (H - pad.t - pad.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const labelEvery = Math.max(1, Math.ceil(n / 8));
  const path = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const label = METRICS.find((m) => m.key === metric)!.label;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {METRICS.map((m) => (
          <button
            key={m.key}
            onClick={() => setMetric(m.key)}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${metric === m.key ? "bg-choco-500 text-white" : "bg-cream-100 text-choco-500 hover:bg-cream-200"}`}
            aria-pressed={metric === m.key}
          >
            {m.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-cream-300" />
        <div className="inline-flex rounded-full bg-cream-100 p-0.5 text-sm font-semibold">
          <button onClick={() => setCumulative(false)} className={`rounded-full px-3 py-0.5 ${!cumulative ? "bg-white shadow-soft" : "text-choco-400"}`} aria-pressed={!cumulative}>
            일별 신규
          </button>
          <button onClick={() => setCumulative(true)} className={`rounded-full px-3 py-0.5 ${cumulative ? "bg-white shadow-soft" : "text-choco-400"}`} aria-pressed={cumulative}>
            누적
          </button>
        </div>
      </div>

      {n === 0 ? (
        <p className="py-10 text-center text-sm text-choco-400">선택한 기간에 데이터가 없어요.</p>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label} ${cumulative ? "누적" : "일별 신규"} 추이`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#f0e4d2" strokeWidth="1" />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#8a5a3c">{t}</text>
              </g>
            ))}
            {rows.map((r, i) =>
              i % labelEvery === 0 || i === n - 1 ? (
                <text key={r.day} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#8a5a3c">
                  {r.day.slice(5).replace("-", "/")}
                </text>
              ) : null,
            )}
            <path d={path} fill="none" stroke={LINE_COLOR} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#c99a5b" strokeDasharray="3 3" />
            )}
            {values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : n > 40 ? 0 : 3} fill={LINE_COLOR} stroke="#fff" strokeWidth="2" />
            ))}
            {/* 마우스 오버 영역 (마크보다 넓게) */}
            {rows.map((r, i) => {
              const w = n <= 1 ? W : (W - pad.l - pad.r) / (n - 1);
              return (
                <rect
                  key={`hit-${r.day}`}
                  x={x(i) - w / 2}
                  y={pad.t}
                  width={w}
                  height={H - pad.t - pad.b}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                />
              );
            })}
          </svg>
          {hover !== null && rows[hover] && (
            <div
              className="pointer-events-none absolute top-2 rounded-lg border border-cream-300 bg-white px-3 py-2 text-xs shadow-soft"
              style={{ left: `${Math.min(80, Math.max(2, (x(hover) / W) * 100 - 10))}%` }}
            >
              <p className="font-bold text-choco-600">{rows[hover].day}</p>
              <p className="text-choco-500">
                {label} ({cumulative ? "누적" : "신규"}): <b>{values[hover]}명</b>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
