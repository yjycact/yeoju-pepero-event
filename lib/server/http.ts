import "server-only";

/** 사용자에게 그대로 보여줄 수 있는 한국어 오류 */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(data: unknown, status = 200, setCookies: string[] = []): Response {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  for (const c of setCookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(data), { status, headers });
}

/** 라우트 핸들러 공통 오류 처리 */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message, code: e.code }, e.status);
    console.error("[api] unexpected error", e);
    return json({ error: "서버에서 문제가 발생했어요. 잠시 후 다시 시도해 주세요.", code: "server_error" }, 500);
  }
}

/** JSON 본문 읽기 (크기 제한) */
export async function readJson<T = Record<string, unknown>>(req: Request, maxBytes = 20_000): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "요청 내용이 너무 커요.", "too_large");
  if (!text) return {} as T;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("not object");
    return parsed as T;
  } catch {
    throw new ApiError(400, "요청 형식이 올바르지 않아요.", "bad_json");
  }
}

/** DB 테이블/컬럼이 없을 때(= init.sql 미실행) 나오는 오류 코드 */
function isSchemaMissing(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code ?? "";
  return ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(code);
}

/** Supabase 오류를 서버 로그에 남기고 사용자용 오류로 변환 */
export function dbError(error: unknown, message = "데이터를 처리하지 못했어요. 잠시 후 다시 시도해 주세요."): ApiError {
  console.error("[db]", error);
  if (isSchemaMissing(error)) {
    return new ApiError(503, "이벤트 준비 중이에요. 잠시 후 다시 접속해 주세요.", "setup_db");
  }
  const msg = String((error as { message?: string } | null)?.message ?? "");
  if (/Invalid API key|JWT|apikey/i.test(msg)) {
    return new ApiError(503, "이벤트 준비 중이에요. 잠시 후 다시 접속해 주세요.", "setup_key");
  }
  return new ApiError(500, message, "db_error");
}
