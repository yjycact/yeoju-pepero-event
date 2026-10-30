import { ApiError, handle } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { getDailyStats, getStatsSummary } from "@/lib/analytics/stats";
import { formatPct } from "@/lib/analytics/math";
import { queryEntries } from "@/lib/server/entries";
import { toCsv, toCsvSections } from "@/lib/csv";
import { formatKst, kstDate } from "@/lib/time";
import { isIsoDate } from "@/lib/validation";
import { PRIZE_STATUS_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="export.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "cache-control": "no-store",
    },
  });
}

/**
 * 결과보고용 CSV (UTF-8 BOM)
 * type = summary | missions | daily | entries | report(①~③ 통합)
 * 대시보드와 동일한 집계 함수(getStatsSummary, getDailyStats)를 사용합니다.
 */
export async function GET(req: Request) {
  return handle(async () => {
    const admin = await requireAdmin(req);
    const url = new URL(req.url);
    const type = url.searchParams.get("type");
    const start = url.searchParams.get("start") || null;
    const end = url.searchParams.get("end") || null;
    if ((start && !isIsoDate(start)) || (end && !isIsoDate(end))) throw new ApiError(400, "날짜 형식이 올바르지 않아요.");
    const stamp = kstDate();

    const summarySection = async () => {
      const s = await getStatsSummary();
      return {
        title: "① 전체 실적 요약",
        headers: ["항목", "값"],
        rows: [
          ["접속 인원", s.visitors],
          ["실제 참여 인원", s.active],
          ["미션 완료 인원", s.completed],
          ["경품 응모 인원", s.entries],
          ["실제 참여율", formatPct(s.participationRate)],
          ["미션 완료율", formatPct(s.completionRate)],
          ["경품 응모율", formatPct(s.entryRate)],
        ] as unknown[][],
        summary: s,
      };
    };
    const missionSection = (s: Awaited<ReturnType<typeof getStatsSummary>>) => ({
      title: "② 미션별 실적",
      headers: ["미션", "완료 인원", "완료율(실제 참여 인원 기준)", "미완료 인원(실제 참여 인원 중)"],
      rows: s.missions.map((m) => [`미션 ${m.mission}`, m.completed, formatPct(m.rate), m.incomplete]) as unknown[][],
    });
    const dailySection = async () => {
      const daily = await getDailyStats(start, end);
      return {
        title: "③ 날짜별 실적 (한국 표준시 기준)",
        headers: [
          "날짜", "신규 접속 인원", "신규 실제 참여 인원", "신규 전체 완료 인원", "신규 경품 응모 인원",
          "누적 접속 인원", "누적 실제 참여 인원", "누적 전체 완료 인원", "누적 경품 응모 인원",
        ],
        rows: daily.map((d) => [
          d.day, d.newVisitors, d.newActive, d.newCompleted, d.newEntries,
          d.cumVisitors, d.cumActive, d.cumCompleted, d.cumEntries,
        ]) as unknown[][],
      };
    };

    switch (type) {
      case "summary": {
        const s = await summarySection();
        return csvResponse(toCsv(s.headers, s.rows), `빼빼로이벤트_전체실적요약_${stamp}.csv`);
      }
      case "missions": {
        const s = await getStatsSummary();
        const m = missionSection(s);
        return csvResponse(toCsv(m.headers, m.rows), `빼빼로이벤트_미션별실적_${stamp}.csv`);
      }
      case "daily": {
        const d = await dailySection();
        return csvResponse(toCsv(d.headers, d.rows), `빼빼로이벤트_날짜별실적_${stamp}.csv`);
      }
      case "report": {
        const s = await summarySection();
        const d = await dailySection();
        return csvResponse(
          toCsvSections([s, missionSection(s.summary), d]),
          `빼빼로이벤트_결과보고_${stamp}.csv`,
        );
      }
      case "entries": {
        const reveal = admin.role === "owner";
        const { rows } = await queryEntries({ includeTest: false }, { reveal });
        const csv = toCsv(
          ["응모 번호", "이름", "연락처", "응모 일시", "경품 상태", "지급 일시"],
          rows.map((r) => [
            r.id, r.name, r.phone, formatKst(r.submittedAt),
            PRIZE_STATUS_LABEL[r.prizeStatus], r.prizeDeliveredAt ? formatKst(r.prizeDeliveredAt) : "",
          ]),
        );
        return csvResponse(csv, `빼빼로이벤트_경품응모자명단${reveal ? "" : "_마스킹"}_${stamp}.csv`);
      }
      default:
        throw new ApiError(400, "다운로드 종류가 올바르지 않아요.");
    }
  });
}
