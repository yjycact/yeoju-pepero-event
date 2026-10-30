import "server-only";
import { parseCookies, sha256Hex } from "@/lib/session-core";
import { getServiceKey } from "@/lib/supabase/server";

export const PARTICIPANT_COOKIE = "pepero_pid";
export const ADMIN_COOKIE = "pepero_admin";
export const PARTICIPANT_MAX_AGE = 60 * 60 * 24 * 120; // 120일
export const ADMIN_MAX_AGE = 60 * 60 * 12; // 12시간

export function getCookie(req: Request, name: string): string | null {
  return parseCookies(req.headers.get("cookie"))[name] ?? null;
}

/** Vercel(HTTPS)에서는 Secure 쿠키, 로컬 개발(http)에서는 일반 쿠키 */
export function isSecureRequest(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") ?? "unknown").slice(0, 64);
}

export function getAdminPasswords(): { owner: string; staff: string } {
  return {
    owner: (process.env.ADMIN_PASSWORD ?? "").trim(),
    staff: (process.env.ADMIN_STAFF_PASSWORD ?? "").trim(),
  };
}

/**
 * 관리자 세션 서명 키
 * SESSION_SECRET 이 없으면 서버 비밀값(service key + 관리자 비밀번호)에서 만들어 냅니다.
 * → 관리자 비밀번호를 바꾸면 기존 로그인은 모두 자동 만료됩니다.
 */
export function adminSessionKey(): string {
  const p = getAdminPasswords();
  const base = process.env.SESSION_SECRET?.trim() || `${getServiceKey()}|${p.owner}|${p.staff}`;
  return sha256Hex(`pepero-admin-session|${base}|${p.owner}|${p.staff}`);
}
