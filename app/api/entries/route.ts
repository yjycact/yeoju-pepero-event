import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json, readJson } from "@/lib/server/http";
import { buildParticipantState, getCompletedMissions, requireActiveParticipant } from "@/lib/server/participant";
import { normalizeName, normalizePhone } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 경품 응모 (모든 조건을 서버에서 다시 검증) */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson<{ name?: unknown; phone?: unknown; consent?: unknown; ageConfirmed?: unknown }>(req);

    if (typeof body.name !== "string" || !body.name.trim()) throw new ApiError(400, "이름을 입력해 주세요.", "no_name");
    const name = normalizeName(body.name);
    if (!name) throw new ApiError(400, "이름은 1~20자로 입력해 주세요.", "bad_name");
    if (typeof body.phone !== "string" || !body.phone.trim()) throw new ApiError(400, "연락처를 입력해 주세요.", "no_phone");
    const phone = normalizePhone(body.phone);
    if (!phone) throw new ApiError(400, "휴대전화 번호를 정확히 입력해 주세요. (예: 010-1234-5678)", "bad_phone");
    if (body.consent !== true) throw new ApiError(400, "개인정보 수집·이용에 동의해 주세요.", "no_consent");
    if (body.ageConfirmed !== true) {
      throw new ApiError(400, "만 14세 이상이거나 법정대리인 동의를 받았는지 확인해 주세요.", "no_age");
    }

    const { participant, settings } = await requireActiveParticipant(req);
    const done = await getCompletedMissions(participant.id);
    if (done.size < 3) throw new ApiError(400, "미션 3개를 모두 완료해야 응모할 수 있어요.", "missions_incomplete");

    const now = new Date().toISOString();
    const { error } = await getServiceClient().from("prize_entries").insert({
      participant_id: participant.id,
      name,
      phone,
      privacy_consent: true,
      age_confirmed: true,
      consented_at: now,
      submitted_at: now,
    });
    if (error) {
      if (error.code === "23505") {
        const msg = /participant_id/.test(error.message)
          ? "이미 경품 응모를 완료했어요."
          : "이미 응모된 연락처예요. 한 사람당 한 번만 응모할 수 있어요.";
        throw new ApiError(409, msg, "duplicate_entry");
      }
      throw dbError(error, "응모 정보를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
    return json(await buildParticipantState(participant, settings));
  });
}
