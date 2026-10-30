import { getServiceClient } from "@/lib/supabase/server";
import { dbError, handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { findParticipantIds, parsePage } from "@/lib/server/admin-queries";
import { kstDayStartIso, kstNextDayStartIso } from "@/lib/time";
import { isIsoDate } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 인증사진 목록 - 비공개 버킷 사진은 관리자 검증 후 10분짜리 서명 URL로만 제공 */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const url = new URL(req.url);
    const sp = url.searchParams;
    const { page, size, from, to } = parsePage(url, 24, 60);
    const db = getServiceClient();

    let q = db
      .from("mission_progress")
      .select("id, participant_id, mission_number, completed_at, proof_storage_path", { count: "exact" })
      .in("mission_number", [1, 2])
      .not("proof_storage_path", "is", null);

    const mission = sp.get("mission");
    if (mission === "1" || mission === "2") q = q.eq("mission_number", Number(mission));
    const fromDate = sp.get("from");
    const toDate = sp.get("to");
    if (fromDate && isIsoDate(fromDate)) q = q.gte("completed_at", kstDayStartIso(fromDate));
    if (toDate && isIsoDate(toDate)) q = q.lt("completed_at", kstNextDayStartIso(toDate));

    const search = sp.get("q") ?? "";
    if (search.trim()) {
      const ids = await findParticipantIds(search);
      if (ids.length === 0) return json({ rows: [], total: 0, page, size });
      q = q.in("participant_id", ids);
    }

    const { data, count, error } = await q.order("completed_at", { ascending: false }).range(from, to);
    if (error) throw dbError(error, "인증사진 목록을 불러오지 못했어요.");

    const rows = (data ?? []) as Array<{
      id: number;
      participant_id: string;
      mission_number: number;
      completed_at: string;
      proof_storage_path: string;
    }>;
    const paths = rows.map((r) => r.proof_storage_path as string);
    const urlMap = new Map<string, string>();
    if (paths.length > 0) {
      const signed = await db.storage.from("proofs").createSignedUrls(paths, 600);
      if (signed.error) console.error("[proofs] signed url error", signed.error);
      for (const s of signed.data ?? []) if (s.path && s.signedUrl && !s.error) urlMap.set(s.path, s.signedUrl);
    }

    return json({
      rows: rows.map((r) => ({
        id: r.id,
        participantId: r.participant_id,
        shortId: String(r.participant_id).slice(0, 8),
        mission: r.mission_number,
        uploadedAt: r.completed_at,
        url: urlMap.get(r.proof_storage_path as string) ?? null,
        status: urlMap.has(r.proof_storage_path as string) ? "제출 완료(자동 승인)" : "파일 없음(삭제됨)",
      })),
      total: count ?? 0,
      page,
      size,
    });
  });
}
