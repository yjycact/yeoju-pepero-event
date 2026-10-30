import "server-only";
import { getServiceClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/server/http";
import { escapeLike, getExcludedParticipantIds } from "@/lib/server/admin-queries";
import { kstDayStartIso, kstNextDayStartIso } from "@/lib/time";
import { maskName, maskPhone } from "@/lib/mask";
import { isIsoDate } from "@/lib/validation";
import { formatPhone } from "@/lib/validation";
import type { PrizeStatus } from "@/lib/types";

export const PRIZE_STATUSES: PrizeStatus[] = ["submitted", "won", "lost", "delivered"];

export interface EntryFilter {
  name?: string | null;
  phone?: string | null;
  status?: string | null;
  from?: string | null;
  to?: string | null;
  includeTest?: boolean;
}

export interface EntryRow {
  id: number;
  participantId: string;
  shortId: string;
  name: string;
  phone: string;
  submittedAt: string;
  missionsCompleted: boolean;
  prizeStatus: PrizeStatus;
  prizeDeliveredAt: string | null;
  isExcluded: boolean;
  purged: boolean;
}

/**
 * 응모자 조회. reveal=false 이면 이름·연락처를 마스킹합니다.
 * range 를 생략하면 전체를 반환합니다(CSV용, 최대 10,000건).
 */
export async function queryEntries(
  filter: EntryFilter,
  opts: { reveal: boolean; range?: { from: number; to: number } },
): Promise<{ rows: EntryRow[]; total: number }> {
  const db = getServiceClient();
  let q = db
    .from("prize_entries")
    .select("id, participant_id, name, phone, submitted_at, prize_status, prize_delivered_at, pii_purged_at", { count: "exact" });

  const name = filter.name?.trim();
  if (name) q = q.ilike("name", `%${escapeLike(name.slice(0, 20))}%`);
  const phoneDigits = filter.phone?.replace(/[^0-9]/g, "");
  if (phoneDigits) q = q.ilike("phone", `%${phoneDigits.slice(0, 11)}%`);
  if (filter.status && (PRIZE_STATUSES as string[]).includes(filter.status)) q = q.eq("prize_status", filter.status);
  if (filter.from && isIsoDate(filter.from)) q = q.gte("submitted_at", kstDayStartIso(filter.from));
  if (filter.to && isIsoDate(filter.to)) q = q.lt("submitted_at", kstNextDayStartIso(filter.to));

  const excluded = await getExcludedParticipantIds();
  if (!filter.includeTest && excluded.length > 0) q = q.not("participant_id", "in", `(${excluded.join(",")})`);

  q = q.order("submitted_at", { ascending: false });
  q = opts.range ? q.range(opts.range.from, opts.range.to) : q.range(0, 9999);

  const { data, count, error } = await q;
  if (error) throw dbError(error, "응모자 목록을 불러오지 못했어요.");
  const rows = (data ?? []) as Array<{
    id: number;
    participant_id: string;
    name: string | null;
    phone: string | null;
    submitted_at: string;
    prize_status: string;
    prize_delivered_at: string | null;
    pii_purged_at: string | null;
  }>;

  // 미션 완료 여부 (응모 시점에 서버에서 검증했지만, 현재 상태도 함께 표시)
  const ids = rows.map((r) => r.participant_id as string);
  const missionMap = new Map<string, number>();
  if (ids.length > 0) {
    const ov = await db.from("participant_overview").select("id, mission_count").in("id", ids);
    if (ov.error) throw dbError(ov.error);
    for (const r of (ov.data ?? []) as Array<{ id: string; mission_count: number }>) missionMap.set(r.id, Number(r.mission_count) || 0);
  }
  const excludedSet = new Set(excluded);

  return {
    total: count ?? 0,
    rows: rows.map((r) => {
      const purged = !!r.pii_purged_at;
      const rawName = (r.name as string | null) ?? "";
      const rawPhone = (r.phone as string | null) ?? "";
      return {
        id: r.id as number,
        participantId: r.participant_id as string,
        shortId: String(r.participant_id).slice(0, 8),
        name: purged ? "(파기됨)" : opts.reveal ? rawName : maskName(rawName),
        phone: purged ? "(파기됨)" : opts.reveal ? formatPhone(rawPhone) : maskPhone(rawPhone),
        submittedAt: r.submitted_at as string,
        missionsCompleted: (missionMap.get(r.participant_id as string) ?? 0) >= 3,
        prizeStatus: r.prize_status as PrizeStatus,
        prizeDeliveredAt: (r.prize_delivered_at as string | null) ?? null,
        isExcluded: excludedSet.has(r.participant_id as string),
        purged,
      };
    }),
  };
}
