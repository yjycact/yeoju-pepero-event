import { randomUUID } from "node:crypto";
import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { loadSettings } from "@/lib/server/settings";
import { IMAGE_EXTENSION, detectImageType } from "@/lib/validation";

export const dynamic = "force-dynamic";

// Vercel 서버 함수 요청 본문 한도(4.5MB)를 고려해 예시 이미지는 4MB로 제한
const MAX_EXAMPLE_BYTES = 4 * 1024 * 1024;

/** 캡처 예시 이미지 교체 (mission=1|2, file) / 기본 이미지로 되돌리기 (reset=1) */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError(400, "업로드 요청을 읽지 못했어요. 이미지가 4MB 이하인지 확인해 주세요.");
    }
    const mission = Number(form.get("mission"));
    if (mission !== 1 && mission !== 2) throw new ApiError(400, "미션 번호가 올바르지 않아요.");
    const column = mission === 1 ? "mission1_example_path" : "mission2_example_path";
    const db = getServiceClient();

    const current = await db.from("event_settings").select(column).eq("id", 1).single();
    if (current.error) throw dbError(current.error);
    const oldPath = (current.data as Record<string, string | null>)[column];

    let newPath: string | null = null;
    if (form.get("reset") !== "1") {
      const file = form.get("file");
      if (!(file instanceof Blob) || file.size === 0) throw new ApiError(400, "이미지를 선택해 주세요.");
      if (file.size > MAX_EXAMPLE_BYTES) throw new ApiError(400, "예시 이미지는 4MB 이하로 올려 주세요.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const type = detectImageType(bytes);
      if (!type) throw new ApiError(400, "JPG, PNG, WEBP 이미지만 올릴 수 있어요.");
      newPath = `mission${mission}/${randomUUID()}.${IMAGE_EXTENSION[type]}`;
      const up = await db.storage.from("examples").upload(newPath, bytes, { contentType: type, upsert: false });
      if (up.error) throw dbError(up.error, "예시 이미지를 저장하지 못했어요.");
    }

    const upd = await db.from("event_settings").update({ [column]: newPath, updated_at: new Date().toISOString() }).eq("id", 1);
    if (upd.error) {
      if (newPath) await db.storage.from("examples").remove([newPath]);
      throw dbError(upd.error, "예시 이미지 설정을 저장하지 못했어요.");
    }
    if (oldPath && oldPath !== newPath) await db.storage.from("examples").remove([oldPath]);

    return json(await loadSettings());
  });
}
