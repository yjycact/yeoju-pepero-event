import { ApiError, handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { getDailyStats, getStatsSummary } from "@/lib/analytics/stats";
import { isIsoDate } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const url = new URL(req.url);
    const start = url.searchParams.get("start") || null;
    const end = url.searchParams.get("end") || null;
    if ((start && !isIsoDate(start)) || (end && !isIsoDate(end))) throw new ApiError(400, "날짜 형식이 올바르지 않아요.");
    if (start && end && start > end) throw new ApiError(400, "시작일이 종료일보다 늦어요.");
    const [summary, daily] = await Promise.all([getStatsSummary(), getDailyStats(start, end)]);
    return json({ summary, daily, generatedAt: new Date().toISOString() });
  });
}
