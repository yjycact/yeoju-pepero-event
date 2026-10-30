import "server-only";
import { getServiceClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/server/http";

/** ilike 검색어의 와일드카드·구분자 문자를 이스케이프 */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (m) => `\\${m}`).replace(/[(),]/g, "");
}

export function parsePage(url: URL, defaultSize = 20, maxSize = 100): { page: number; size: number; from: number; to: number } {
  const page = Math.max(1, Math.min(100000, parseInt(url.searchParams.get("page") ?? "1", 10) || 1));
  const size = Math.max(1, Math.min(maxSize, parseInt(url.searchParams.get("size") ?? String(defaultSize), 10) || defaultSize));
  const from = (page - 1) * size;
  return { page, size, from, to: from + size - 1 };
}

/** 집계 제외 대상(테스트 계정·관리자 계정) 참가자 ID 목록 */
export async function getExcludedParticipantIds(): Promise<string[]> {
  const { data, error } = await getServiceClient()
    .from("participant_overview")
    .select("id")
    .eq("is_excluded", true)
    .limit(5000);
  if (error) throw dbError(error);
  return ((data ?? []) as Array<{ id: string }>).map((r) => r.id);
}

/** 짧은 참가자 ID(앞 8자리) 또는 전체 UUID로 참가자 ID 찾기 */
export async function findParticipantIds(query: string): Promise<string[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (!/^[0-9a-f-]{1,36}$/.test(q)) return [];
  const db = getServiceClient();
  const res = q.length === 36
    ? await db.from("participants").select("id").eq("id", q).limit(1)
    : await db.from("participant_overview").select("id").ilike("short_id", `${escapeLike(q.slice(0, 8))}%`).limit(200);
  if (res.error) throw dbError(res.error);
  return ((res.data ?? []) as Array<{ id: string }>).map((r) => r.id);
}
