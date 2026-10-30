"use client";

import { useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { formatKst } from "@/lib/time";
import { PRIZE_STATUS_LABEL, type PrizeStatus } from "@/lib/types";
import { Alert, Card, PageTitle, Pagination, YesNo, btnGhost, btnPrimary, inputCls, qs, useAdminQuery } from "@/components/admin/common";

interface Row {
  id: string;
  short_id: string;
  created_at: string;
  last_active_at: string;
  is_test_account: boolean;
  is_excluded: boolean;
  m1_at: string | null;
  m2_at: string | null;
  m3_at: string | null;
  mission_count: number;
  entry_id: number | null;
  entry_submitted_at: string | null;
  prize_status: PrizeStatus | null;
}

const EMPTY = { q: "", mission: "", missionState: "done", progress: "", entry: "", from: "", to: "", includeTest: false };

export default function ParticipantsPage() {
  const [form, setForm] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const { data, error, loading, reload } = useAdminQuery<{ rows: Row[]; total: number; page: number; size: number }>(
    `/api/admin/participants${qs({ ...filters, mission: filters.mission, missionState: filters.mission ? filters.missionState : "", page })}`,
  );

  const apply = () => {
    setPage(1);
    setFilters(form);
  };
  const set = (k: keyof typeof EMPTY, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const toggleTest = async (row: Row) => {
    const next = !row.is_test_account;
    if (!confirm(next ? `참가자 ${row.short_id}를 테스트 계정으로 지정해 집계에서 제외할까요?` : `참가자 ${row.short_id}의 테스트 지정을 해제할까요?`)) return;
    setActionError("");
    try {
      await apiFetch("/api/admin/participants", { method: "PATCH", body: { id: row.id, isTest: next } });
      reload();
    } catch (e) {
      setActionError(e instanceof ClientApiError ? e.message : "변경하지 못했어요.");
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle title="참가자별 미션 현황" desc="최신 접속순 · 참가 번호는 참가자 화면 하단에 표시되는 8자리입니다." />

      <Card>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs text-choco-400">
            참가자 ID 검색
            <input className={`${inputCls} w-40`} placeholder="예: 3fa8c2d1" value={form.q} onChange={(e) => set("q", e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            미션 필터
            <div className="flex gap-1">
              <select className={inputCls} value={form.mission} onChange={(e) => set("mission", e.target.value)}>
                <option value="">전체 미션</option>
                <option value="1">미션 1</option>
                <option value="2">미션 2</option>
                <option value="3">미션 3</option>
              </select>
              <select className={inputCls} value={form.missionState} onChange={(e) => set("missionState", e.target.value)} disabled={!form.mission}>
                <option value="done">완료자</option>
                <option value="undone">미완료자</option>
              </select>
            </div>
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            진행 상태
            <select className={inputCls} value={form.progress} onChange={(e) => set("progress", e.target.value)}>
              <option value="">전체</option>
              <option value="complete">전체 완료자 (3/3)</option>
              <option value="incomplete">미완료자 (0~2개)</option>
              <option value="active">실제 참여자 (1개 이상)</option>
              <option value="inactive">접속만 함 (0개)</option>
            </select>
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            경품 응모
            <select className={inputCls} value={form.entry} onChange={(e) => set("entry", e.target.value)}>
              <option value="">전체</option>
              <option value="yes">응모함</option>
              <option value="no">응모 안 함</option>
            </select>
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            최초 접속일 (부터)
            <input type="date" className={inputCls} value={form.from} onChange={(e) => set("from", e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            (까지)
            <input type="date" className={inputCls} value={form.to} onChange={(e) => set("to", e.target.value)} />
          </label>
          <label className="flex h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={form.includeTest} onChange={(e) => set("includeTest", e.target.checked)} />
            테스트 계정 포함
          </label>
          <button className={btnPrimary} onClick={apply}>
            조회
          </button>
          <button
            className={btnGhost}
            onClick={() => {
              setForm(EMPTY);
              setFilters(EMPTY);
              setPage(1);
            }}
          >
            초기화
          </button>
        </div>
      </Card>

      <Alert>{error || actionError}</Alert>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-cream-100 text-left text-choco-500">
              <tr>
                <th className="px-3 py-2">참가자 ID</th>
                <th className="px-3 py-2">최초 접속</th>
                <th className="px-3 py-2">마지막 활동</th>
                <th className="px-3 py-2 text-center">미션 1</th>
                <th className="px-3 py-2 text-center">미션 2</th>
                <th className="px-3 py-2 text-center">미션 3</th>
                <th className="px-3 py-2 text-center">전체 완료</th>
                <th className="px-3 py-2 text-center">경품 응모</th>
                <th className="px-3 py-2 text-center">집계</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-choco-400">불러오는 중…</td>
                </tr>
              )}
              {data?.rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-choco-400">조건에 맞는 참가자가 없어요.</td>
                </tr>
              )}
              {data?.rows.map((r) => (
                <tr key={r.id} className="border-t border-cream-100 hover:bg-cream-50">
                  <td className="px-3 py-2 font-mono" title={r.id}>{r.short_id}</td>
                  <td className="px-3 py-2">{formatKst(r.created_at)}</td>
                  <td className="px-3 py-2">{formatKst(r.last_active_at)}</td>
                  <td className="px-3 py-2 text-center" title={formatKst(r.m1_at)}><YesNo value={!!r.m1_at} /></td>
                  <td className="px-3 py-2 text-center" title={formatKst(r.m2_at)}><YesNo value={!!r.m2_at} /></td>
                  <td className="px-3 py-2 text-center" title={formatKst(r.m3_at)}><YesNo value={!!r.m3_at} /></td>
                  <td className="px-3 py-2 text-center"><YesNo value={r.mission_count === 3} no={`${r.mission_count}/3`} /></td>
                  <td className="px-3 py-2 text-center">
                    {r.entry_id ? (
                      <span title={formatKst(r.entry_submitted_at)} className="rounded-full bg-berry-100 px-2 py-0.5 text-xs font-bold text-berry-600">
                        {r.prize_status ? PRIZE_STATUS_LABEL[r.prize_status] : "응모"}
                      </span>
                    ) : (
                      <span className="text-xs text-choco-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => toggleTest(r)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${r.is_test_account ? "bg-choco-500 text-white" : "border border-cream-300 text-choco-500 hover:bg-cream-100"}`}
                    >
                      {r.is_test_account ? "테스트(제외됨)" : r.is_excluded ? "관리자(제외됨)" : "테스트 지정"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {data && <Pagination page={data.page} size={data.size} total={data.total} onChange={setPage} />}
    </div>
  );
}
