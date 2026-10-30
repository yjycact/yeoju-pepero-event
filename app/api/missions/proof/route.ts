import { randomUUID } from "node:crypto";
import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json } from "@/lib/server/http";
import {
  buildParticipantState,
  getCompletedMissions,
  markMissionComplete,
  requireActiveParticipant,
} from "@/lib/server/participant";
import { IMAGE_EXTENSION, MAX_PROOF_BYTES, detectImageType, isProofMission } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * 인증사진 제출 → 서버 검증 → 비공개 Storage 저장 → 미션 완료
 * 1) 참가자·이벤트 기간 확인
 * 2) 용량(5MB)·실제 파일 형식(매직 바이트) 검증
 * 3) 서버가 정한 경로({참가자ID}/m{미션}/{랜덤}.{확장자})에 저장
 * 4) 저장 성공 시에만 mission_progress 기록 (실패 시 완료 처리 안 함)
 *
 * ※ Vercel 요청 크기 한도(약 4.5MB) 때문에 4MB를 넘는 사진은 브라우저에서 자동으로 줄여서 보냅니다.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const { participant, settings } = await requireActiveParticipant(req);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError(400, "사진을 받지 못했어요. 다시 시도해 주세요.", "bad_form");
    }
    const mission = Number(form.get("mission"));
    if (!isProofMission(mission)) throw new ApiError(400, "잘못된 미션이에요.", "bad_mission");
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new ApiError(400, "인증사진을 선택해 주세요.", "no_file");
    if (file.size > MAX_PROOF_BYTES) throw new ApiError(400, "사진 용량이 5MB를 넘어요. 더 작은 사진을 선택해 주세요.", "too_large");

    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = detectImageType(bytes);
    if (!type) throw new ApiError(400, "JPG, PNG, WEBP 형식의 사진만 올릴 수 있어요.", "bad_type");

    const done = await getCompletedMissions(participant.id);
    if (done.has(mission)) return json(await buildParticipantState(participant, settings));

    const storage = getServiceClient().storage.from("proofs");
    const path = `${participant.id}/m${mission}/${randomUUID()}.${IMAGE_EXTENSION[type]}`;
    const up = await storage.upload(path, bytes, { contentType: type, upsert: false });
    if (up.error) throw dbError(up.error, "사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");

    try {
      const { inserted } = await markMissionComplete(participant.id, mission, path);
      if (!inserted) await storage.remove([path]); // 동시에 두 번 제출된 경우 먼저 저장된 기록만 유지
    } catch (e) {
      await storage.remove([path]);
      throw e;
    }
    return json(await buildParticipantState(participant, settings));
  });
}
