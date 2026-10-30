"use client";

import { useState } from "react";
import { apiDownload, ClientApiError } from "@/lib/api-client";
import { formatPct } from "@/lib/analytics/math";
import { formatKst } from "@/lib/time";
import type { DailyRow, StatsSummary } from "@/lib/types";
import { DailyChart, MissionBars } from "@/components/admin/Charts";
import { Alert, Card, PageTitle, btnGhost, btnPrimary, inputCls, qs, useAdminQuery } from "@/components/admin/common";

interface StatsResponse {
  summary: StatsSummary;
  daily: DailyRow[];
  generatedAt: string;
}

function BigStat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card>
      <p className="text-sm font-bold text-choco-400">{label}</p>
      <p className="mt-1 font-display text-4xl text-choco-700">
        {value.toLocaleString()}
        <span className="ml-1 text-lg text-choco-400">명</span>
      </p>
      <p className="mt-1 text-xs text-choco-400">{hint}</p>
    </Card>
  );
}

function Rate({ label, value, formula }: { label: string; value: number; formula: string }) {
  return (
    <div className="rounded-xl bg-cream-100 p-4">
      <p className="text-sm font-bold text-choco-500">{label}</p>
      <p className="mt-1 font-display text-3xl text-berry-600">{formatPct(value)}</p>
      <p className="mt-1 text-xs text-choco-400">{formula}</p>
      <div className="mt-2 h-2 rounded-full bg-white">
        <div className="h-full rounded-full bg-berry-500" style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [range, setRange] = useState<{ start: string; end: string }>({ start: "", end: "" });
  const [dlError, setDlError] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const { data, error, loading, reload } = useAdminQuery<StatsResponse>(`/api/admin/stats${qs(range)}`);

  const download = async (type: string, label: string) => {
    if (downloading) return;
    setDownloading(type);
    setDlError("");
    try {
      await apiDownload(`/api/admin/export${qs({ type, ...range })}`, `${label}.csv`);
    } catch (e) {
      setDlError(e instanceof ClientApiError ? e.message : "다운로드에 실패했어요.");
    } finally {
      setDownloading(null);
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <PageTitle
        title="실적 대시보드"
        desc={data ? `기준 시각: ${formatKst(data.generatedAt)} (테스트·관리자 계정 제외)` : undefined}
        actions={
          <button className={btnGhost} onClick={reload} disabled={loading}>
            {loading ? "불러오는 중…" : "새로고침"}
          </button>
        }
      />
      <Alert>{error}</Alert>

      {s && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <BigStat label="① 전체 접속 인원" value={s.visitors} hint="웹사이트에 접속해 참가자 기록이 생성된 고유 인원" />
            <BigStat label="② 실제 참여 인원" value={s.active} hint="미션을 1개 이상 완료한 인원" />
            <BigStat label="③ 전체 미션 완료 인원" value={s.completed} hint="미션 3개를 모두 완료한 인원" />
            <BigStat label="④ 경품 응모 인원" value={s.entries} hint="개인정보 동의 후 최종 응모를 완료한 인원" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-display text-lg text-choco-600">참여 전환율</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Rate label="실제 참여율" value={s.participationRate} formula="실제 참여 ÷ 접속 × 100" />
                <Rate label="미션 완료율" value={s.completionRate} formula="전체 완료 ÷ 실제 참여 × 100" />
                <Rate label="경품 응모율" value={s.entryRate} formula="응모 ÷ 전체 완료 × 100" />
              </div>
            </Card>
            <Card>
              <h2 className="mb-3 font-display text-lg text-choco-600">미션별 실적</h2>
              <MissionBars summary={s} />
            </Card>
          </div>

          <Card>
            <h2 className="mb-3 font-display text-lg text-choco-600">추가 분석 지표</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-cream-200 text-left text-choco-400">
                    <th className="py-2">지표</th>
                    <th className="py-2 text-right">값</th>
                    <th className="py-2 pl-4">기준</th>
                  </tr>
                </thead>
                <tbody>
                  {s.missions.map((m) => (
                    <tr key={`r${m.mission}`} className="border-b border-cream-100">
                      <td className="py-2">미션 {m.mission} 완료율</td>
                      <td className="py-2 text-right font-bold">{formatPct(m.rate)}</td>
                      <td className="py-2 pl-4 text-xs text-choco-400">미션 {m.mission} 완료 ÷ 실제 참여 인원</td>
                    </tr>
                  ))}
                  {s.missions.map((m) => (
                    <tr key={`u${m.mission}`} className="border-b border-cream-100">
                      <td className="py-2">미션 {m.mission} 미완료 인원</td>
                      <td className="py-2 text-right font-bold">{m.incomplete.toLocaleString()}명</td>
                      <td className="py-2 pl-4 text-xs text-choco-400">실제 참여 인원 중 미션 {m.mission} 미완료</td>
                    </tr>
                  ))}
                  <tr className="border-b border-cream-100">
                    <td className="py-2">전체 미션 미완료 인원</td>
                    <td className="py-2 text-right font-bold">{s.allIncomplete.toLocaleString()}명</td>
                    <td className="py-2 pl-4 text-xs text-choco-400">실제 참여 인원 중 3개를 모두 완료하지 못한 인원</td>
                  </tr>
                  <tr>
                    <td className="py-2">경품 미응모 완료자 수</td>
                    <td className="py-2 text-right font-bold">{s.completedNotEntered.toLocaleString()}명</td>
                    <td className="py-2 pl-4 text-xs text-choco-400">미션 3개 완료 후 아직 응모하지 않은 인원</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-lg text-choco-600">날짜별 참여 추이 (한국 표준시)</h2>
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label className="flex flex-col">
              <span className="text-xs text-choco-400">시작일</span>
              <input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="flex flex-col">
              <span className="text-xs text-choco-400">종료일</span>
              <input type="date" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
            <button className={btnPrimary} onClick={() => setRange({ start, end })}>
              기간 조회
            </button>
            <button
              className={btnGhost}
              onClick={() => {
                setStart("");
                setEnd("");
                setRange({ start: "", end: "" });
              }}
            >
              전체 기간
            </button>
          </div>
        </div>
        {data && <DailyChart rows={data.daily} />}
        {data && data.daily.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-choco-500">표로 보기</summary>
            <div className="mt-2 max-h-96 overflow-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-cream-200 text-choco-400">
                    <th className="py-2 text-left">날짜</th>
                    <th className="py-2 text-right">신규 접속</th>
                    <th className="py-2 text-right">신규 실제 참여</th>
                    <th className="py-2 text-right">신규 전체 완료</th>
                    <th className="py-2 text-right">신규 응모</th>
                    <th className="py-2 text-right">누적 접속</th>
                    <th className="py-2 text-right">누적 참여</th>
                    <th className="py-2 text-right">누적 완료</th>
                    <th className="py-2 text-right">누적 응모</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((d) => (
                    <tr key={d.day} className="border-b border-cream-100 text-right">
                      <td className="py-1.5 text-left">{d.day}</td>
                      <td>{d.newVisitors}</td>
                      <td>{d.newActive}</td>
                      <td>{d.newCompleted}</td>
                      <td>{d.newEntries}</td>
                      <td className="text-choco-400">{d.cumVisitors}</td>
                      <td className="text-choco-400">{d.cumActive}</td>
                      <td className="text-choco-400">{d.cumCompleted}</td>
                      <td className="text-choco-400">{d.cumEntries}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-display text-lg text-choco-600">결과보고용 실적 다운로드 (CSV, 엑셀에서 바로 열림)</h2>
        <div className="flex flex-wrap gap-2">
          <button className={btnPrimary} disabled={!!downloading} onClick={() => download("report", "결과보고")}>
            📦 결과보고 통합 (①~③)
          </button>
          <button className={btnGhost} disabled={!!downloading} onClick={() => download("summary", "전체실적요약")}>
            ① 전체 실적 요약
          </button>
          <button className={btnGhost} disabled={!!downloading} onClick={() => download("missions", "미션별실적")}>
            ② 미션별 실적
          </button>
          <button className={btnGhost} disabled={!!downloading} onClick={() => download("daily", "날짜별실적")}>
            ③ 날짜별 실적 (선택 기간)
          </button>
          <button className={btnGhost} disabled={!!downloading} onClick={() => download("entries", "경품응모자명단")}>
            ④ 경품 응모자 명단
          </button>
        </div>
        {downloading && <p className="mt-2 text-sm text-choco-400">파일을 만드는 중…</p>}
        <div className="mt-3">
          <Alert>{dlError}</Alert>
        </div>
      </Card>

      <Alert tone="info">
        ℹ️ 참가자는 브라우저별 익명 ID로 구분됩니다. 같은 사람이 다른 기기·브라우저로 접속하거나 브라우저 데이터를 지우면 별도
        인원으로 집계될 수 있어, 실제 사람 수와 차이가 있을 수 있습니다. 테스트 계정(참가자 현황에서 지정)과 관리자 계정은 모든
        집계에서 제외됩니다.
      </Alert>
    </div>
  );
}
