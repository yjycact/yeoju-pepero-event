// 실적 계산 (순수 함수 - 대시보드와 CSV가 동일하게 사용)
import type { DailyRow, StatsSummary } from "@/lib/types";

/** 백분율 (소수점 첫째 자리). 분모가 0이면 0 */
export function pct(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0 || !Number.isFinite(numerator)) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function formatPct(value: number): string {
  return `${value.toFixed(1)}%`;
}

export interface RawStats {
  visitors: number;
  active: number;
  completed: number;
  entries: number;
  mission1: number;
  mission2: number;
  mission3: number;
  completed_not_entered: number;
}

export function buildSummary(raw: RawStats): StatsSummary {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
  const visitors = n(raw.visitors);
  const active = n(raw.active);
  const completed = n(raw.completed);
  const entries = n(raw.entries);
  const missionCounts = [n(raw.mission1), n(raw.mission2), n(raw.mission3)];

  return {
    visitors,
    active,
    completed,
    entries,
    participationRate: pct(active, visitors),
    completionRate: pct(completed, active),
    entryRate: pct(entries, completed),
    missions: missionCounts.map((c, i) => ({
      mission: (i + 1) as 1 | 2 | 3,
      completed: c,
      rate: pct(c, active),
      incomplete: Math.max(active - c, 0),
    })),
    allIncomplete: Math.max(active - completed, 0),
    completedNotEntered: n(raw.completed_not_entered),
  };
}

export interface RawDailyRow {
  day: string;
  new_visitors: number;
  new_active: number;
  new_completed: number;
  new_entries: number;
  cum_visitors: number;
  cum_active: number;
  cum_completed: number;
  cum_entries: number;
}

export function mapDaily(rows: RawDailyRow[]): DailyRow[] {
  return rows.map((r) => ({
    day: String(r.day).slice(0, 10),
    newVisitors: Number(r.new_visitors) || 0,
    newActive: Number(r.new_active) || 0,
    newCompleted: Number(r.new_completed) || 0,
    newEntries: Number(r.new_entries) || 0,
    cumVisitors: Number(r.cum_visitors) || 0,
    cumActive: Number(r.cum_active) || 0,
    cumCompleted: Number(r.cum_completed) || 0,
    cumEntries: Number(r.cum_entries) || 0,
  }));
}
