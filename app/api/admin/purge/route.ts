import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";

export const dynamic = "force-dynamic";

const CONFIRM_TEXT = "삭제합니다";

/** proofs 버킷의 모든 파일 경로 수집 ({참가자ID}/m{n}/{파일}) */
async function listAllProofPaths(): Promise<string[]> {
  const storage = getServiceClient().storage.from("proofs");
  const paths: string[] = [];
  const listAll = async (prefix: string) => {
    const names: Array<{ name: string; isFolder: boolean }> = [];
    for (let offset = 0; offset < 100_000; offset += 1000) {
      const { data, error } = await storage.list(prefix, { limit: 1000, offset });
      if (error) throw dbError(error, "저장된 사진 목록을 불러오지 못했어요.");
      for (const item of data ?? []) names.push({ name: item.name, isFolder: !item.id });
      if (!data || data.length < 1000) break;
    }
    return names;
  };
  for (const p of await listAll("")) {
    if (!p.isFolder) { paths.push(p.name); continue; }
    for (const m of await listAll(p.name)) {
      const mPath = `${p.name}/${m.name}`;
      if (!m.isFolder) { paths.push(mPath); continue; }
      for (const f of await listAll(mPath)) if (!f.isFolder) paths.push(`${mPath}/${f.name}`);
    }
  }
  return paths;
}

async function removeProofFiles(): Promise<number> {
  const storage = getServiceClient().storage.from("proofs");
  const paths = await listAllProofPaths();
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await storage.remove(paths.slice(i, i + 100));
    if (error) throw dbError(error, "사진 파일 삭제 중 오류가 발생했어요.");
  }
  return paths.length;
}

/**
 * 운영 종료 후 데이터 파기 (owner 전용)
 * scope = pii    : 응모자 이름·연락처만 파기 (실적 수치는 유지)
 * scope = proofs : 인증사진 파일 전체 삭제 (실적 수치는 유지)
 * scope = all    : 참가자·미션·응모 기록과 인증사진 전체 삭제 (실적도 0이 됨)
 */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req, { owner: true });
    const body = await readJson<{ scope?: unknown; confirm?: unknown }>(req);
    if (body.confirm !== CONFIRM_TEXT) throw new ApiError(400, `확인 문구 "${CONFIRM_TEXT}"를 정확히 입력해 주세요.`);
    const db = getServiceClient();
    const now = new Date().toISOString();

    switch (body.scope) {
      case "pii": {
        const { data, error } = await db
          .from("prize_entries")
          .update({ name: null, phone: null, pii_purged_at: now })
          .is("pii_purged_at", null)
          .select("id");
        if (error) throw dbError(error, "개인정보를 파기하지 못했어요.");
        return json({ ok: true, message: `응모자 ${data?.length ?? 0}명의 이름·연락처를 파기했어요.` });
      }
      case "proofs": {
        const n = await removeProofFiles();
        return json({ ok: true, message: `인증사진 ${n}개를 삭제했어요.` });
      }
      case "all": {
        const n = await removeProofFiles();
        const { error } = await db.from("participants").delete().not("id", "is", null);
        if (error) throw dbError(error, "참가자 기록을 삭제하지 못했어요.");
        return json({ ok: true, message: `참가자·미션·응모 기록 전체와 인증사진 ${n}개를 삭제했어요.` });
      }
      default:
        throw new ApiError(400, "삭제 범위를 선택해 주세요.");
    }
  });
}
