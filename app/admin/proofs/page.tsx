"use client";

import { useState } from "react";
import { formatKst } from "@/lib/time";
import { Alert, Card, PageTitle, Pagination, btnGhost, btnPrimary, inputCls, qs, useAdminQuery } from "@/components/admin/common";

interface ProofRow {
  id: number;
  participantId: string;
  shortId: string;
  mission: 1 | 2;
  uploadedAt: string;
  url: string | null;
  status: string;
}

const EMPTY = { mission: "", from: "", to: "", q: "" };

export default function ProofsPage() {
  const [form, setForm] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<ProofRow | null>(null);
  const { data, error, loading, reload } = useAdminQuery<{ rows: ProofRow[]; total: number; page: number; size: number }>(
    `/api/admin/proofs${qs({ ...filters, page })}`,
  );
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <PageTitle
        title="인증사진 관리"
        desc="미션 1·2 제출 사진 (비공개 저장소 · 10분간 유효한 보안 링크로 표시) · 제출 즉시 자동 완료 처리되어 별도 승인 절차는 없습니다."
        actions={<button className={btnGhost} onClick={reload} disabled={loading}>새로고침</button>}
      />
      <Card>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs text-choco-400">
            미션
            <select className={inputCls} value={form.mission} onChange={(e) => set("mission", e.target.value)}>
              <option value="">전체</option>
              <option value="1">미션 1 (회원 인증)</option>
              <option value="2">미션 2 (시설 예약)</option>
            </select>
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            업로드일 (부터)
            <input type="date" className={inputCls} value={form.from} onChange={(e) => set("from", e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            (까지)
            <input type="date" className={inputCls} value={form.to} onChange={(e) => set("to", e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-choco-400">
            참가자 ID
            <input className={`${inputCls} w-40`} value={form.q} placeholder="예: 3fa8c2d1" onChange={(e) => set("q", e.target.value)} />
          </label>
          <button className={btnPrimary} onClick={() => { setPage(1); setFilters(form); }}>조회</button>
          <button className={btnGhost} onClick={() => { setForm(EMPTY); setFilters(EMPTY); setPage(1); }}>초기화</button>
        </div>
      </Card>

      <Alert>{error}</Alert>

      {data?.rows.length === 0 && <p className="py-10 text-center text-choco-400">조건에 맞는 인증사진이 없어요.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {data?.rows.map((r) => (
          <figure key={r.id} className="overflow-hidden rounded-xl border border-cream-200 bg-white shadow-soft">
            <button
              type="button"
              className="block aspect-[3/4] w-full bg-cream-100"
              onClick={() => r.url && setZoom(r)}
              disabled={!r.url}
              aria-label={`참가자 ${r.shortId} 미션 ${r.mission} 사진 확대`}
            >
              {r.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-choco-400">파일 없음</span>
              )}
            </button>
            <figcaption className="space-y-0.5 p-2 text-xs">
              <p className="flex justify-between">
                <b className="font-mono">{r.shortId}</b>
                <span className={`rounded px-1.5 font-bold text-white ${r.mission === 1 ? "bg-berry-500" : "bg-choco-500"}`}>미션 {r.mission}</span>
              </p>
              <p className="text-choco-400">{formatKst(r.uploadedAt)}</p>
              <p className="text-[#23866f]">{r.status}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      {data && <Pagination page={data.page} size={data.size} total={data.total} onChange={setPage} />}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setZoom(null)} role="dialog" aria-modal="true" aria-label="인증사진 확대">
          <div className="relative max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom.url ?? ""} alt={`참가자 ${zoom.shortId} 미션 ${zoom.mission} 인증사진`} className="max-h-[85dvh] w-auto rounded-lg" />
            <div className="mt-2 flex items-center justify-between text-sm text-white">
              <span>참가자 {zoom.shortId} · 미션 {zoom.mission} · {formatKst(zoom.uploadedAt)}</span>
              <div className="flex gap-2">
                <a href={zoom.url ?? "#"} target="_blank" rel="noopener noreferrer" className="rounded bg-white/20 px-3 py-1">원본 열기</a>
                <button onClick={() => setZoom(null)} className="rounded bg-white px-3 py-1 font-bold text-black">닫기</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
