"use client";

import { useState } from "react";
import { apiDownload, apiFetch, ClientApiError } from "@/lib/api-client";
import { formatKst } from "@/lib/time";
import { PRIZE_STATUS_LABEL, type PrizeStatus } from "@/lib/types";
import { useAdmin } from "@/components/admin/AdminContext";
import { Alert, Card, PageTitle, Pagination, YesNo, btnGhost, btnPrimary, inputCls, qs, useAdminQuery } from "@/components/admin/common";

interface EntryRow {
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

const EMPTY = { name: "", phone: "", status: "", from: "", to: "", includeTest: false };
const STATUSES: PrizeStatus[] = ["submitted", "won", "lost", "delivered"];

export default function EntriesPage() {
  const { role } = useAdmin();
  const [form, setForm] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [reveal, setReveal] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "success" } | null>(null);
  const [saving, setSaving] = useState<number | null>(null);
  const { data, error, loading, reload, setData } = useAdminQuery<{ rows: EntryRow[]; total: number; page: number; size: number }>(
    `/api/admin/entries${qs({ ...filters, page, reveal })}`,
  );
  const set = (k: keyof typeof EMPTY, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const changeStatus = async (row: EntryRow, status: PrizeStatus) => {
    if (saving) return;
    setSaving(row.id);
    setMsg(null);
    try {
      const res = await apiFetch<{ entry: { prize_status: PrizeStatus; prize_delivered_at: string | null } }>("/api/admin/entries", {
        method: "PATCH",
        body: { id: row.id, status },
      });
      setData((d) =>
        d
          ? {
              ...d,
              rows: d.rows.map((r) =>
                r.id === row.id ? { ...r, prizeStatus: res.entry.prize_status, prizeDeliveredAt: res.entry.prize_delivered_at } : r,
              ),
            }
          : d,
      );
      setMsg({ text: `응모 번호 ${row.id}: '${PRIZE_STATUS_LABEL[status]}'(으)로 저장했어요.`, tone: "success" });
    } catch (e) {
      setMsg({ text: e instanceof ClientApiError ? e.message : "저장하지 못했어요.", tone: "error" });
    } finally {
      setSaving(null);
    }
  };

  const downloadCsv = async () => {
    try {
      await apiDownload("/api/admin/export?type=entries", "경품응모자명단.csv");
    } catch (e) {
      setMsg({ text: e instanceof ClientApiError ? e.message : "다운로드에 실패했어요.", tone: "error" });
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle
        title="경품 응모자 관리"
        desc="개인정보는 기본적으로 마스킹됩니다. 상태를 바꾸면 즉시 저장됩니다."
        actions={
          <>
            {role === "owner" && (
              <button className={reveal ? btnPrimary : btnGhost} onClick={() => setReveal((v) => !v)}>
                {reveal ? "🔓 전체 정보 표시 중 (숨기기)" : "🔒 개인정보 전체 보기"}
              </button>
            )}
            <button className={btnGhost} onClick={downloadCsv}>
              CSV 다운로드{role === "owner" ? "" : " (마스킹)"}
            </button>
            <button className={btnGhost} onClick={reload} disabled={loading}>새로고침</button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs text-choco-400">
            이름 검색
            <input className={`${inputCls} w-32`} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            연락처 검색 (숫자)
            <input className={`${inputCls} w-36`} inputMode="numeric" placeholder="5678" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            경품 상태
            <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="">전체</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{PRIZE_STATUS_LABEL[s]}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            응모일 (부터)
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
          <button className={btnPrimary} onClick={() => { setPage(1); setFilters(form); }}>조회</button>
          <button className={btnGhost} onClick={() => { setForm(EMPTY); setFilters(EMPTY); setPage(1); }}>전체 응모자</button>
        </div>
      </Card>

      <Alert>{error}</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-cream-100 text-left text-choco-500">
              <tr>
                <th className="px-3 py-2">응모 번호</th>
                <th className="px-3 py-2">참가자 ID</th>
                <th className="px-3 py-2">이름</th>
                <th className="px-3 py-2">연락처</th>
                <th className="px-3 py-2">응모 일시</th>
                <th className="px-3 py-2 text-center">미션 완료</th>
                <th className="px-3 py-2">경품 상태</th>
                <th className="px-3 py-2">지급 일시</th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-choco-400">응모자가 없어요.</td>
                </tr>
              )}
              {data?.rows.map((r) => (
                <tr key={r.id} className="border-t border-cream-100 hover:bg-cream-50">
                  <td className="px-3 py-2 font-bold">{r.id}</td>
                  <td className="px-3 py-2 font-mono">
                    {r.shortId}
                    {r.isExcluded && <span className="ml-1 rounded bg-cream-200 px-1 text-[10px]">테스트</span>}
                  </td>
                  <td className="px-3 py-2">{r.name}</td>
                  <td className="px-3 py-2 font-mono">{r.phone}</td>
                  <td className="px-3 py-2">{formatKst(r.submittedAt)}</td>
                  <td className="px-3 py-2 text-center"><YesNo value={r.missionsCompleted} no="확인 필요" /></td>
                  <td className="px-3 py-2">
                    <select
                      className={`${inputCls} h-8`}
                      value={r.prizeStatus}
                      disabled={saving === r.id}
                      onChange={(e) => changeStatus(r, e.target.value as PrizeStatus)}
                      aria-label={`응모 번호 ${r.id} 경품 상태`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{PRIZE_STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-xs">{r.prizeDeliveredAt ? formatKst(r.prizeDeliveredAt) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {data && <Pagination page={data.page} size={data.size} total={data.total} onChange={setPage} />}
      <p className="text-xs text-choco-400">
        중복 응모는 서버에서 참가자 1명당 1회, 연락처 1개당 1회로 차단됩니다. 최고 관리자(owner)만 개인정보 전체 보기와 전체 정보 CSV를 사용할 수 있어요.
      </p>
    </div>
  );
}
