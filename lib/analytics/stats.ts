import "server-only";
import { getServiceClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/server/http";
import { buildSummary, mapDaily, type RawDailyRow, type RawStats } from "@/lib/analytics/math";
import type { DailyRow, StatsSummary } from "@/lib/types";

/**
 * 실적 집계 - 대시보드와 CSV 다운로드가 모두 이 함수를 사용합니다.
 * 실제 계산은 DB 함수(get_event_stats, get_daily_stats)에서 참가자 ID 기준으로 수행합니다.
 */
export async function getStatsSummary(): Promise<StatsSummary> {
  const { data, error } = await getServiceClient().rpc("get_event_stats");
  if (error) throw dbError(error, "실적을 불러오지 못했어요.");
  return buildSummary((data ?? {}) as RawStats);
}

export async function getDailyStats(start: string | null, end: string | null): Promise<DailyRow[]> {
  const { data, error } = await getServiceClient().rpc("get_daily_stats", { p_start: start, p_end: end });
  if (error) throw dbError(error, "날짜별 실적을 불러오지 못했어요.");
  return mapDaily((data ?? []) as RawDailyRow[]);
}
