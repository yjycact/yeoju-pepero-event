import "server-only";
import { ApiError } from "@/lib/server/http";
import { ADMIN_COOKIE, adminSessionKey, getAdminPasswords, getCookie } from "@/lib/server/session";
import { verifySession } from "@/lib/session-core";
import type { AdminRole } from "@/lib/types";

export interface AdminContext {
  role: AdminRole;
}

/** 다른 사이트에서 관리자 기능을 몰래 호출하는 것(CSRF) 방지: 변경 요청은 같은 사이트에서 온 것만 허용 */
function assertSameOrigin(req: Request) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return; // 일부 브라우저는 같은 사이트 요청에 Origin을 생략 (쿠키는 SameSite=Strict로 보호)
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim();
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    /* noop */
  }
  if (!host || originHost !== host) throw new ApiError(403, "허용되지 않은 요청이에요.", "bad_origin");
}

/**
 * 모든 관리자 API의 첫 줄에서 호출합니다.
 * 화면 표시 여부와 관계없이 서버에서 서명된 관리자 세션 쿠키를 검증합니다.
 */
export async function requireAdmin(req: Request, opts: { owner?: boolean } = {}): Promise<AdminContext> {
  if (!getAdminPasswords().owner) {
    throw new ApiError(503, "관리자 비밀번호(ADMIN_PASSWORD)가 설정되지 않았어요. Vercel 환경변수를 확인해 주세요.", "setup_admin");
  }
  const session = verifySession<{ role: AdminRole; exp: number }>(getCookie(req, ADMIN_COOKIE), adminSessionKey());
  if (!session || (session.role !== "owner" && session.role !== "staff")) {
    throw new ApiError(401, "관리자 로그인이 필요해요.", "unauthorized");
  }
  assertSameOrigin(req);
  if (opts.owner && session.role !== "owner") {
    throw new ApiError(403, "이 기능은 최고 관리자 비밀번호로 로그인해야 사용할 수 있어요.", "owner_only");
  }
  return { role: session.role };
}
