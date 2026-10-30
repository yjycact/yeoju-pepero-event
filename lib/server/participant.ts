import "server-only";
import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError } from "@/lib/server/http";
import { loadSettings, toPublicSettings } from "@/lib/server/settings";
import { PARTICIPANT_COOKIE, PARTICIPANT_MAX_AGE, getCookie, isSecureRequest } from "@/lib/server/session";
import { isValidTokenFormat, newToken, serializeCookie, sha256Hex } from "@/lib/session-core";
import { getEventOpenState } from "@/lib/time";
import type { AdminSettings, MissionNumber, ParticipantState } from "@/lib/types";

export interface ParticipantRow {
  id: string;
  created_at: string;
}

/**
 * 참가자 식별 (Supabase 로그인 기능을 쓰지 않는 방식)
 * - 처음 접속하면 서버가 추측 불가능한 무작위 토큰을 만들어 HttpOnly 쿠키로 저장합니다.
 * - DB에는 토큰 원문이 아니라 SHA-256 해시만 저장합니다.
 * - 브라우저 스크립트는 쿠키를 읽을 수 없고(HttpOnly), 개인정보도 브라우저에 저장하지 않습니다.
 * → 같은 와이파이에서 많은 학생이 동시에 접속해도 로그인 횟수 제한에 걸리지 않습니다.
 */
export async function resolveParticipant(
  req: Request,
  opts: { create: boolean },
): Promise<{ participant: ParticipantRow | null; setCookies: string[] }> {
  const db = getServiceClient();
  const token = getCookie(req, PARTICIPANT_COOKIE);
  const secure = isSecureRequest(req);

  if (isValidTokenFormat(token)) {
    const found = await db
      .from("participants")
      .select("id, created_at")
      .eq("token_hash", sha256Hex(token))
      .maybeSingle();
    if (found.error) throw dbError(found.error);
    if (found.data) {
      // 마지막 활동 시각 갱신 (실패해도 진행에는 영향 없음)
      await db.from("participants").update({ last_active_at: new Date().toISOString() }).eq("id", found.data.id);
      return {
        participant: found.data as ParticipantRow,
        // 접속할 때마다 쿠키 유효기간 연장
        setCookies: [serializeCookie(PARTICIPANT_COOKIE, token, { maxAge: PARTICIPANT_MAX_AGE, secure, sameSite: "Lax" })],
      };
    }
  }

  if (!opts.create) return { participant: null, setCookies: [] };

  const fresh = newToken();
  const created = await db
    .from("participants")
    .insert({ token_hash: sha256Hex(fresh) })
    .select("id, created_at")
    .single();
  if (created.error) throw dbError(created.error, "참가 정보를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
  return {
    participant: created.data as ParticipantRow,
    setCookies: [serializeCookie(PARTICIPANT_COOKIE, fresh, { maxAge: PARTICIPANT_MAX_AGE, secure, sameSite: "Lax" })],
  };
}

/** 미션 수행/응모 전 공통 검증: 참가자 존재 + 이벤트 진행 중 */
export async function requireActiveParticipant(req: Request): Promise<{ participant: ParticipantRow; settings: AdminSettings }> {
  const settings = await loadSettings();
  const open = getEventOpenState(settings);
  if (!open.open) throw new ApiError(403, open.reason ?? "지금은 이벤트에 참여할 수 없어요.", "event_closed");
  const { participant } = await resolveParticipant(req, { create: false });
  if (!participant) {
    throw new ApiError(
      401,
      "참가 정보를 확인할 수 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요. (쿠키가 차단된 브라우저라면 기본 브라우저로 열어 주세요)",
      "no_participant",
    );
  }
  return { participant, settings };
}

export async function getCompletedMissions(participantId: string): Promise<Map<MissionNumber, string>> {
  const { data, error } = await getServiceClient()
    .from("mission_progress")
    .select("mission_number, completed_at")
    .eq("participant_id", participantId)
    .eq("completed", true);
  if (error) throw dbError(error);
  const map = new Map<MissionNumber, string>();
  for (const row of (data ?? []) as Array<{ mission_number: number; completed_at: string }>) {
    map.set(row.mission_number as MissionNumber, row.completed_at);
  }
  return map;
}

export async function buildParticipantState(
  participant: ParticipantRow | null,
  settings: AdminSettings,
): Promise<ParticipantState> {
  const open = getEventOpenState(settings);
  const missions: ParticipantState["missions"] = {
    1: { completed: false, completedAt: null },
    2: { completed: false, completedAt: null },
    3: { completed: false, completedAt: null },
  };
  let entry: ParticipantState["entry"] = { submitted: false, submittedAt: null };

  if (participant) {
    const done = await getCompletedMissions(participant.id);
    for (const [n, at] of done) missions[n] = { completed: true, completedAt: at };
    const e = await getServiceClient()
      .from("prize_entries")
      .select("submitted_at")
      .eq("participant_id", participant.id)
      .maybeSingle();
    if (e.error) throw dbError(e.error);
    if (e.data) entry = { submitted: true, submittedAt: e.data.submitted_at as string };
  }

  const completedCount = [1, 2, 3].filter((n) => missions[n as MissionNumber].completed).length;
  return {
    participant: participant
      ? { id: participant.id, shortId: participant.id.slice(0, 8), createdAt: participant.created_at }
      : null,
    missions,
    completedCount,
    allCompleted: completedCount === 3,
    entry,
    eventOpen: open.open,
    eventClosedReason: open.reason,
    settings: toPublicSettings(settings),
  };
}

/** 미션 완료 기록 (이미 완료된 경우 기존 기록 유지 → 초기화·중복 방지) */
export async function markMissionComplete(
  participantId: string,
  mission: MissionNumber,
  proofPath: string | null,
): Promise<{ inserted: boolean }> {
  const { data, error } = await getServiceClient()
    .from("mission_progress")
    .upsert(
      { participant_id: participantId, mission_number: mission, completed: true, proof_storage_path: proofPath },
      { onConflict: "participant_id,mission_number", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw dbError(error, "미션 완료를 저장하지 못했어요. 다시 시도해 주세요.");
  return { inserted: (data?.length ?? 0) > 0 };
}
