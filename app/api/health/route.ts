import { randomUUID } from "node:crypto";
import { getServiceClient, getServiceKey, getSupabaseUrl } from "@/lib/supabase/server";
import { json } from "@/lib/server/http";
import { getAdminPasswords } from "@/lib/server/session";
import { getEventOpenState } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface Check {
  key: string;
  label: string;
  ok: boolean;
  warn?: boolean;
  detail: string;
  fix?: string;
}

// 1x1 투명 PNG (Storage 쓰기 점검용)
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const RERUN_SQL = "Supabase > SQL Editor 에서 supabase/migrations/20261101000000_init.sql 전체를 다시 실행하세요.";

function errText(e: unknown): string {
  const o = e as { message?: string; code?: string } | null;
  return [o?.code, o?.message].filter(Boolean).join(" ").slice(0, 200) || String(e).slice(0, 200);
}

/**
 * 배포 환경 점검 (비밀값은 절대 응답에 포함하지 않음)
 * 참가자 화면이 열리기 위해 필요한 모든 조건을 실제로 호출해 확인합니다.
 */
export async function GET() {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);

  // 1) 환경변수
  const url = getSupabaseUrl();
  const urlOk = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url);
  add({
    key: "env_url",
    label: "환경변수 SUPABASE_URL",
    ok: urlOk,
    detail: !url ? "설정되지 않음" : urlOk ? "정상 형식" : "형식이 이상함 (https://xxxx.supabase.co 형태여야 함)",
    fix: "Vercel > Settings > Environment Variables 에 SUPABASE_URL(또는 NEXT_PUBLIC_SUPABASE_URL)을 Supabase Project URL로 등록 후 Redeploy. 끝에 / 나 /rest/v1 을 붙이지 마세요.",
  });
  const key = getServiceKey();
  const keyLooksAnon = /^sb_publishable_/.test(key);
  add({
    key: "env_service",
    label: "환경변수 SUPABASE_SERVICE_ROLE_KEY",
    ok: !!key && !keyLooksAnon,
    detail: !key ? "설정되지 않음" : keyLooksAnon ? "공개용(publishable) 키가 들어가 있음" : "설정됨",
    fix: "Supabase > Project Settings > API Keys 의 service_role(또는 secret) 키를 Secret 타입으로 등록 후 Redeploy.",
  });
  const pw = getAdminPasswords();
  add({
    key: "env_admin",
    label: "환경변수 ADMIN_PASSWORD (관리자 비밀번호)",
    ok: pw.owner.length >= 8,
    warn: pw.owner.length > 0 && pw.owner.length < 8,
    detail: !pw.owner ? "설정되지 않음" : pw.owner.length < 8 ? "8자 미만 — 더 길게 바꾸는 것을 권장" : `설정됨${pw.staff ? " (운영 담당 비밀번호도 설정됨)" : ""}`,
    fix: "Vercel 환경변수에 ADMIN_PASSWORD 를 8자 이상(영문·숫자·기호 섞어서)으로 Secret 타입 등록 후 Redeploy.",
  });

  if (!url || !key) {
    return json({ ok: false, checks, checkedAt: new Date().toISOString() });
  }

  let db: ReturnType<typeof getServiceClient>;
  try {
    db = getServiceClient();
  } catch (e) {
    add({ key: "client", label: "Supabase 연결", ok: false, detail: errText(e) });
    return json({ ok: false, checks, checkedAt: new Date().toISOString() });
  }

  // 2) DB 연결 + 설정 행
  try {
    const { data, error } = await db.from("event_settings").select("is_active, start_date, end_date, homepage_url").eq("id", 1).maybeSingle();
    if (error) throw error;
    if (!data) {
      add({ key: "db_settings", label: "데이터베이스 · 이벤트 설정", ok: false, detail: "설정 행이 없음", fix: RERUN_SQL });
    } else {
      const open = getEventOpenState({ isActive: data.is_active, startDate: String(data.start_date), endDate: String(data.end_date) });
      add({ key: "db_settings", label: "데이터베이스 연결 · 이벤트 설정", ok: true, detail: "정상" });
      add({
        key: "event_open",
        label: "지금 참여 가능 여부",
        ok: open.open,
        warn: !open.open,
        detail: open.open ? `참여 가능 (기간 ${data.start_date} ~ ${data.end_date})` : `${open.reason} (기간 ${data.start_date} ~ ${data.end_date})`,
        fix: "관리자 > 이벤트 설정에서 기간과 '참여 가능'을 확인하세요. 시작일 전에는 참가자 화면은 열리지만 미션은 할 수 없습니다.",
      });
      const placeholder = /yeoju\.go\.kr/.test(String(data.homepage_url));
      if (placeholder) {
        add({
          key: "homepage_url",
          label: "수련관 홈페이지 주소",
          ok: false,
          warn: true,
          detail: "아직 임시 주소(여주시청)로 되어 있음",
          fix: "관리자 > 이벤트 설정에서 수련관 홈페이지·시설 예약 주소를 실제 주소로 바꾸세요.",
        });
      }
    }
  } catch (e) {
    const msg = errText(e);
    const badKey = /Invalid API key|JWT|apikey|401/i.test(msg);
    add({
      key: "db_settings",
      label: "데이터베이스 연결 · 이벤트 설정",
      ok: false,
      detail: msg,
      fix: badKey
        ? "service_role 키가 틀렸습니다. Supabase에서 다시 복사해 Vercel 환경변수를 고친 뒤 Redeploy 하세요."
        : RERUN_SQL,
    });
  }

  // 3) v2 구조(참가자 쿠키 식별 컬럼, 로그인 기록 테이블)
  try {
    const { error } = await db.from("participants").select("id, token_hash").limit(1);
    if (error) throw error;
    add({ key: "db_participants", label: "데이터베이스 · 참가자 테이블(v2)", ok: true, detail: "정상" });
  } catch (e) {
    add({ key: "db_participants", label: "데이터베이스 · 참가자 테이블(v2)", ok: false, detail: errText(e), fix: RERUN_SQL });
  }
  // 참가자 생성 → 삭제 (실제 참가자 화면이 하는 일과 동일한 쓰기 점검)
  try {
    const ins = await db
      .from("participants")
      .insert({ token_hash: `healthcheck-${randomUUID()}`, is_test_account: true })
      .select("id")
      .single();
    if (ins.error) throw ins.error;
    await db.from("participants").delete().eq("id", ins.data.id);
    add({ key: "db_participant_write", label: "참가자 등록 테스트", ok: true, detail: "생성·삭제 성공 (집계에 영향 없음)" });
  } catch (e) {
    add({ key: "db_participant_write", label: "참가자 등록 테스트", ok: false, detail: errText(e), fix: RERUN_SQL });
  }
  try {
    const { error } = await db.from("admin_login_attempts").select("id").limit(1);
    if (error) throw error;
    add({ key: "db_login", label: "데이터베이스 · 관리자 로그인 기록", ok: true, detail: "정상" });
  } catch (e) {
    add({ key: "db_login", label: "데이터베이스 · 관리자 로그인 기록", ok: false, detail: errText(e), fix: RERUN_SQL });
  }
  try {
    const { error } = await db.rpc("get_event_stats");
    if (error) throw error;
    add({ key: "db_stats", label: "데이터베이스 · 실적 집계 함수", ok: true, detail: "정상" });
  } catch (e) {
    add({ key: "db_stats", label: "데이터베이스 · 실적 집계 함수", ok: false, detail: errText(e), fix: RERUN_SQL });
  }

  // 4) Storage 버킷 + 실제 쓰기/삭제
  for (const [bucket, shouldBePublic] of [["proofs", false], ["examples", true]] as const) {
    try {
      const { data, error } = await db.storage.getBucket(bucket);
      if (error || !data) throw error ?? new Error("bucket not found");
      const visOk = data.public === shouldBePublic;
      add({
        key: `bucket_${bucket}`,
        label: `저장소 · ${bucket === "proofs" ? "인증사진(비공개)" : "예시 이미지(공개)"}`,
        ok: visOk,
        detail: visOk ? "정상" : `공개 설정이 반대로 되어 있음 (현재 ${data.public ? "공개" : "비공개"})`,
        fix: RERUN_SQL,
      });
    } catch (e) {
      add({ key: `bucket_${bucket}`, label: `저장소 · ${bucket}`, ok: false, detail: errText(e), fix: RERUN_SQL });
    }
  }
  try {
    const path = `_healthcheck/${randomUUID()}.png`;
    const up = await db.storage.from("proofs").upload(path, TINY_PNG, { contentType: "image/png", upsert: false });
    if (up.error) throw up.error;
    await db.storage.from("proofs").remove([path]);
    add({ key: "storage_write", label: "저장소 · 사진 저장 테스트", ok: true, detail: "저장·삭제 성공" });
  } catch (e) {
    add({ key: "storage_write", label: "저장소 · 사진 저장 테스트", ok: false, detail: errText(e), fix: RERUN_SQL });
  }

  const ok = checks.every((c) => c.ok || c.warn);
  return json({ ok, checks, checkedAt: new Date().toISOString() });
}
