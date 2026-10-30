import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { escapeLike, parsePage } from "@/lib/server/admin-queries";
import { kstDayStartIso, kstNextDayStartIso } from "@/lib/time";
import { isIsoDate, isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 참가자별 미션 현황 (검색·필터·페이지네이션) */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const url = new URL(req.url);
    const sp = url.searchParams;
    const { page, size, from, to } = parsePage(url, 20);

    let q = getServiceClient()
      .from("participant_overview")
      .select(
        "id, short_id, created_at, last_active_at, is_test_account, is_excluded, m1_at, m2_at, m3_at, mission_count, entry_id, entry_submitted_at, prize_status",
        { count: "exact" },
      );

    const search = (sp.get("q") ?? "").trim().toLowerCase();
    if (search) {
      if (isUuid(search)) q = q.eq("id", search);
      else if (/^[0-9a-f-]{1,8}$/.test(search)) q = q.ilike("short_id", `${escapeLike(search)}%`);
      else throw new ApiError(400, "참가자 ID는 영문(a-f)과 숫자로 입력해 주세요.");
    }

    const mission = sp.get("mission");
    const missionState = sp.get("missionState");
    if (mission === "1" || mission === "2" || mission === "3") {
      const col = `m${mission}_at`;
      if (missionState === "undone") q = q.is(col, null);
      else q = q.not(col, "is", null);
    }

    switch (sp.get("progress")) {
      case "complete": q = q.eq("mission_count", 3); break;
      case "incomplete": q = q.lt("mission_count", 3); break;
      case "active": q = q.gte("mission_count", 1); break;
      case "inactive": q = q.eq("mission_count", 0); break;
    }

    const entry = sp.get("entry");
    if (entry === "yes") q = q.not("entry_id", "is", null);
    if (entry === "no") q = q.is("entry_id", null);

    const fromDate = sp.get("from");
    const toDate = sp.get("to");
    if (fromDate && isIsoDate(fromDate)) q = q.gte("created_at", kstDayStartIso(fromDate));
    if (toDate && isIsoDate(toDate)) q = q.lt("created_at", kstNextDayStartIso(toDate));

    if (sp.get("includeTest") !== "1") q = q.eq("is_excluded", false);

    const { data, count, error } = await q.order("created_at", { ascending: false }).range(from, to);
    if (error) throw dbError(error, "참가자 목록을 불러오지 못했어요.");
    return json({ rows: data ?? [], total: count ?? 0, page, size });
  });
}

/** 테스트 계정 지정/해제 (집계 제외용) */
export async function PATCH(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await readJson<{ id?: unknown; isTest?: unknown }>(req);
    if (!isUuid(body.id) || typeof body.isTest !== "boolean") throw new ApiError(400, "요청 값이 올바르지 않아요.");
    const { error } = await getServiceClient()
      .from("participants")
      .update({ is_test_account: body.isTest })
      .eq("id", body.id);
    if (error) throw dbError(error, "변경 내용을 저장하지 못했어요.");
    return json({ ok: true });
  });
}
