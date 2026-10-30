import { json } from "@/lib/server/http";
import { ADMIN_COOKIE, isSecureRequest } from "@/lib/server/session";
import { serializeCookie } from "@/lib/session-core";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const cookie = serializeCookie(ADMIN_COOKIE, "", { maxAge: 0, secure: isSecureRequest(req), sameSite: "Strict" });
  return json({ ok: true }, 200, [cookie]);
}
