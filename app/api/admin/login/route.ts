import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, handle, json, readJson } from "@/lib/server/http";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, adminSessionKey, clientIp, getAdminPasswords, isSecureRequest } from "@/lib/server/session";
import { safeEqual, serializeCookie, signSession } from "@/lib/session-core";
import type { AdminRole } from "@/lib/types";

export const dynamic = "force-dynamic";

const WINDOW_MIN = 15;
const MAX_FAILS = 10;

/** 최근 15분 실패 횟수 (기록 테이블 문제로 확인이 안 되면 로그인 자체는 막지 않음) */
async function recentFailures(ip: string): Promise<number> {
  try {
    const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
    const { count, error } = await getServiceClient()
      .from("admin_login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .eq("success", false)
      .gte("attempted_at", since);
    if (error) {
      console.error("[login] attempts check failed", error);
      return 0;
    }
    return count ?? 0;
  } catch (e) {
    console.error("[login] attempts check failed", e);
    return 0;
  }
}

async function recordAttempt(ip: string, success: boolean) {
  try {
    const db = getServiceClient();
    await db.from("admin_login_attempts").insert({ ip, success });
    // 하루 지난 기록 정리
    await db.from("admin_login_attempts").delete().lt("attempted_at", new Date(Date.now() - 86_400_000).toISOString());
  } catch (e) {
    console.error("[login] record failed", e);
  }
}

/** 비밀번호만으로 관리자 로그인 */
export async function POST(req: Request) {
  return handle(async () => {
    const { owner, staff } = getAdminPasswords();
    if (!owner) {
      throw new ApiError(503, "관리자 비밀번호(ADMIN_PASSWORD)가 아직 설정되지 않았어요. Vercel 환경변수에 등록한 뒤 다시 배포해 주세요.", "setup_admin");
    }
    const body = await readJson<{ password?: unknown }>(req, 2000);
    const password = typeof body.password === "string" ? body.password : "";
    if (!password) throw new ApiError(400, "비밀번호를 입력해 주세요.", "no_password");

    const ip = clientIp(req);
    if ((await recentFailures(ip)) >= MAX_FAILS) {
      throw new ApiError(429, `비밀번호를 여러 번 틀렸어요. ${WINDOW_MIN}분 뒤에 다시 시도해 주세요.`, "too_many");
    }

    let role: AdminRole | null = null;
    if (safeEqual(password, owner)) role = "owner";
    else if (staff && safeEqual(password, staff)) role = "staff";
    await recordAttempt(ip, role !== null);
    if (!role) throw new ApiError(401, "비밀번호가 올바르지 않아요.", "wrong_password");

    const token = signSession({ role, exp: Math.floor(Date.now() / 1000) + ADMIN_MAX_AGE }, adminSessionKey());
    const cookie = serializeCookie(ADMIN_COOKIE, token, { maxAge: ADMIN_MAX_AGE, secure: isSecureRequest(req), sameSite: "Strict" });
    return json({ ok: true, role }, 200, [cookie]);
  });
}
