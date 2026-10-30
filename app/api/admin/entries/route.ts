import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { parsePage } from "@/lib/server/admin-queries";
import { PRIZE_STATUSES, queryEntries } from "@/lib/server/entries";
import type { PrizeStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const admin = await requireAdmin(req);
    const url = new URL(req.url);
    const sp = url.searchParams;
    const { page, size, from, to } = parsePage(url, 20);
    const wantReveal = sp.get("reveal") === "1";
    if (wantReveal && admin.role !== "owner") {
      throw new ApiError(403, "개인정보 전체 보기는 최고 관리자(owner)만 가능해요.", "owner_only");
    }
    const { rows, total } = await queryEntries(
      {
        name: sp.get("name"),
        phone: sp.get("phone"),
        status: sp.get("status"),
        from: sp.get("from"),
        to: sp.get("to"),
        includeTest: sp.get("includeTest") === "1",
      },
      { reveal: wantReveal, range: { from, to } },
    );
    return json({ rows, total, page, size, revealed: wantReveal, role: admin.role });
  });
}

/** 경품 상태 변경 (즉시 저장) */
export async function PATCH(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await readJson<{ id?: unknown; status?: unknown }>(req);
    const id = Number(body.id);
    const status = body.status as PrizeStatus;
    if (!Number.isInteger(id) || id <= 0 || !PRIZE_STATUSES.includes(status)) {
      throw new ApiError(400, "요청 값이 올바르지 않아요.");
    }
    const now = new Date().toISOString();
    const { data, error } = await getServiceClient()
      .from("prize_entries")
      .update({
        prize_status: status,
        status_updated_at: now,
        prize_delivered_at: status === "delivered" ? now : null,
      })
      .eq("id", id)
      .select("id, prize_status, prize_delivered_at")
      .maybeSingle();
    if (error) throw dbError(error, "경품 상태를 저장하지 못했어요.");
    if (!data) throw new ApiError(404, "응모 기록을 찾을 수 없어요.");
    return json({ ok: true, entry: data });
  });
}
