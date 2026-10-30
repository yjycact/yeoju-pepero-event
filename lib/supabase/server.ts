import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/server/http";

/**
 * 서버 전용 Supabase 클라이언트 (Service Role)
 * - RLS를 우회하므로 반드시 서버 API(app/api/**)에서만 사용합니다.
 * - 브라우저는 Supabase에 직접 접속하지 않습니다(모든 요청은 이 서버를 거침).
 */
let cached: SupabaseClient | null = null;

/** 흔한 입력 실수(끝의 /, /rest/v1, 따옴표·공백)는 자동으로 바로잡아 주소의 앞부분만 사용 */
export function getSupabaseUrl(): string {
  const raw = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^["']|["']$/g, "");
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

export function getServiceKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim().replace(/^["']|["']$/g, "");
}

export function getServiceClient(): SupabaseClient {
  if (cached) return cached;
  const url = getSupabaseUrl();
  const key = getServiceKey();
  if (!url || !key) {
    console.error("[setup] SUPABASE_URL(또는 NEXT_PUBLIC_SUPABASE_URL) / SUPABASE_SERVICE_ROLE_KEY 환경변수가 없습니다.");
    throw new ApiError(503, "이벤트 준비 중이에요. 잠시 후 다시 접속해 주세요.", "setup_env");
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return cached;
}
