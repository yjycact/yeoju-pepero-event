"use client";

import { useEffect, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import type { AdminSettings } from "@/lib/types";
import { useAdmin } from "@/components/admin/AdminContext";
import { Alert, Card, PageTitle, btnGhost, btnPrimary, inputCls, useAdminQuery } from "@/components/admin/common";

type Msg = { text: string; tone: "error" | "success" } | null;

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-choco-500">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-choco-400">{hint}</span>}
    </label>
  );
}

function ExampleImageEditor({ mission, settings, onSaved }: { mission: 1 | 2; settings: AdminSettings; onSaved: (s: AdminSettings) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const url = mission === 1 ? settings.mission1ExampleUrl : settings.mission2ExampleUrl;
  const custom = mission === 1 ? settings.mission1ExamplePath : settings.mission2ExamplePath;

  const send = async (file: File | null) => {
    if (busy) return;
    if (file && file.size > 4 * 1024 * 1024) {
      setMsg({ text: "예시 이미지는 4MB 이하로 올려 주세요.", tone: "error" });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.set("mission", String(mission));
      if (file) fd.set("file", file);
      else fd.set("reset", "1");
      const next = await apiFetch<AdminSettings>("/api/admin/example-image", { method: "POST", body: fd });
      onSaved(next);
      setMsg({ text: file ? "예시 이미지를 바꿨어요." : "기본(임시) 이미지로 되돌렸어요.", tone: "success" });
    } catch (e) {
      setMsg({ text: e instanceof ClientApiError ? e.message : "저장하지 못했어요.", tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-cream-200 p-3">
      <p className="text-sm font-bold text-choco-500">{mission === 1 ? "마이페이지 캡처 예시" : "시설 예약 캡처 예시"}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="mt-2 h-48 w-full rounded-lg bg-cream-100 object-contain" />
      <p className="mt-1 text-xs text-choco-400">{custom ? "업로드한 이미지 사용 중" : "기본 임시 이미지 사용 중"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <label className={`${btnPrimary} cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? "저장 중…" : "이미지 교체"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              if (f) send(f);
            }}
          />
        </label>
        {custom && (
          <button className={btnGhost} disabled={busy} onClick={() => send(null)}>
            기본 이미지로
          </button>
        )}
      </div>
      {msg && <div className="mt-2"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
    </div>
  );
}

function PurgePanel() {
  const { role } = useAdmin();
  const [scope, setScope] = useState("pii");
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  if (role !== "owner") {
    return <p className="text-sm text-choco-400">데이터 파기는 최고 관리자(owner)만 할 수 있어요.</p>;
  }
  const run = async () => {
    if (busy) return;
    if (!confirm("정말 삭제할까요? 삭제한 데이터는 되돌릴 수 없습니다.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/purge", { method: "POST", body: { scope, confirm: confirmText } });
      setMsg({ text: res.message, tone: "success" });
      setConfirmText("");
    } catch (e) {
      setMsg({ text: e instanceof ClientApiError ? e.message : "삭제하지 못했어요.", tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-choco-500">
        이벤트 종료 및 경품 지급 후, 개인정보 보유기간이 지나면 아래 기능으로 파기하세요. <b>먼저 결과보고 CSV를 내려받아 두세요.</b>
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <select className={inputCls} value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="pii">응모자 이름·연락처만 파기 (실적 유지)</option>
          <option value="proofs">인증사진 파일 전체 삭제 (실적 유지)</option>
          <option value="all">모든 참가 기록 + 인증사진 전체 삭제 (실적도 0)</option>
        </select>
        <input className={`${inputCls} w-40`} placeholder='"삭제합니다" 입력' value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        <button className={`${btnPrimary} bg-berry-600 hover:bg-berry-500`} disabled={busy || confirmText !== "삭제합니다"} onClick={run}>
          {busy ? "삭제 중…" : "파기 실행"}
        </button>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}

export default function SettingsPage() {
  const { data, error, setData } = useAdminQuery<AdminSettings>("/api/admin/settings");
  const [form, setForm] = useState<AdminSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (!form) {
    return (
      <div>
        <PageTitle title="이벤트 설정" />
        {error ? <Alert>{error}</Alert> : <p className="text-choco-400">불러오는 중…</p>}
      </div>
    );
  }

  const set = <K extends keyof AdminSettings>(k: K, v: AdminSettings[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  // 예시 이미지는 즉시 저장되므로, 작성 중인 다른 입력값은 유지하고 이미지 정보만 반영
  const applyExample = (s: AdminSettings) =>
    setForm((f) =>
      f
        ? {
            ...f,
            mission1ExamplePath: s.mission1ExamplePath,
            mission2ExamplePath: s.mission2ExamplePath,
            mission1ExampleUrl: s.mission1ExampleUrl,
            mission2ExampleUrl: s.mission2ExampleUrl,
          }
        : f,
    );

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const next = await apiFetch<AdminSettings>("/api/admin/settings", { method: "PUT", body: form });
      setData(next);
      setMsg({ text: "설정을 저장했어요. 참가자 화면에 바로 반영됩니다.", tone: "success" });
    } catch (e) {
      setMsg({ text: e instanceof ClientApiError ? e.message : "저장하지 못했어요.", tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle
        title="이벤트 설정"
        desc="코드를 고치지 않고 참가자 화면 문구·기간·퀴즈를 바꿀 수 있어요."
        actions={<button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "저장 중…" : "💾 설정 저장"}</button>}
      />
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-lg text-choco-600">기본 정보</h2>
          <Field label="이벤트명">
            <input className={`${inputCls} w-full`} value={form.eventTitle} maxLength={60} onChange={(e) => set("eventTitle", e.target.value)} />
          </Field>
          <Field label="안내 문구">
            <textarea className={`${inputCls} h-20 w-full py-2`} value={form.eventDescription} maxLength={300} onChange={(e) => set("eventDescription", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="이벤트 시작일">
              <input type="date" className={`${inputCls} w-full`} value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </Field>
            <Field label="이벤트 종료일" hint="종료일 다음 날 0시(KST)부터 참여·응모가 막혀요.">
              <input type="date" className={`${inputCls} w-full`} value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />
            </Field>
          </div>
          <label className="flex items-center gap-3 rounded-xl bg-cream-100 p-3">
            <input type="checkbox" className="h-5 w-5" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
            <span className="text-sm font-bold text-choco-600">
              참여 가능 {form.isActive ? "(켜짐)" : "(꺼짐 — 신규 참여·미션·응모가 즉시 중지됩니다)"}
            </span>
          </label>
          <Field label="수련관 홈페이지 URL (미션 1 버튼)">
            <input className={`${inputCls} w-full`} value={form.homepageUrl} onChange={(e) => set("homepageUrl", e.target.value)} />
          </Field>
          <Field label="시설 예약 페이지 URL (미션 2 버튼)">
            <input className={`${inputCls} w-full`} value={form.reservationUrl} onChange={(e) => set("reservationUrl", e.target.value)} />
          </Field>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-lg text-choco-600">미션 3 퀴즈</h2>
          <Field label="퀴즈 문제">
            <textarea className={`${inputCls} h-20 w-full py-2`} value={form.quizQuestion} onChange={(e) => set("quizQuestion", e.target.value)} />
          </Field>
          {form.quizOptions.map((opt, i) => (
            <Field key={i} label={`보기 ${i + 1}`}>
              <div className="flex items-center gap-2">
                <input
                  className={`${inputCls} flex-1`}
                  value={opt}
                  onChange={(e) => {
                    const next = [...form.quizOptions] as AdminSettings["quizOptions"];
                    next[i] = e.target.value;
                    set("quizOptions", next);
                  }}
                />
                <label className="flex items-center gap-1 text-sm">
                  <input
                    type="radio"
                    name="correct"
                    checked={form.quizCorrectAnswer === i + 1}
                    onChange={() => set("quizCorrectAnswer", (i + 1) as 1 | 2 | 3 | 4)}
                  />
                  정답
                </label>
              </div>
            </Field>
          ))}
          <p className="text-xs text-choco-400">정답 번호는 서버에만 저장되며 참가자 화면에는 전달되지 않아요.</p>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-lg text-choco-600">캡처 예시 이미지</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <ExampleImageEditor mission={1} settings={form} onSaved={applyExample} />
            <ExampleImageEditor mission={2} settings={form} onSaved={applyExample} />
          </div>
          <p className="text-xs text-choco-400">이미지 교체는 즉시 저장돼요. (설정 저장 버튼과 별개)</p>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-lg text-choco-600">경품 응모 안내</h2>
          <Field label="경품 응모 안내 문구 (응모 화면에 항상 표시)">
            <textarea className={`${inputCls} h-28 w-full py-2`} value={form.prizeNotice} onChange={(e) => set("prizeNotice", e.target.value)} />
          </Field>
          <Field label="개인정보 상세 안내 (보유기간·동의 거부권·불이익 등)" hint="'자세히 보기'를 누르면 표시됩니다. 실제 운영 전 기관 개인정보 담당자와 확인하세요.">
            <textarea className={`${inputCls} h-40 w-full py-2`} value={form.privacyNotice} onChange={(e) => set("privacyNotice", e.target.value)} />
          </Field>
        </Card>
      </div>

      <div className="flex justify-end">
        <button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "저장 중…" : "💾 설정 저장"}</button>
      </div>

      <Card className="border-berry-200">
        <h2 className="mb-2 font-display text-lg text-berry-600">운영 종료 후 데이터 파기</h2>
        <PurgePanel />
      </Card>
    </div>
  );
}
