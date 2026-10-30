import { ApiError, handle, json, readJson } from "@/lib/server/http";
import { buildParticipantState, markMissionComplete, requireActiveParticipant } from "@/lib/server/participant";
import { isQuizAnswer } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 퀴즈 정답 판정 (서버) - 정답 번호는 응답에 포함하지 않습니다 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson<{ answer?: unknown }>(req);
    if (!isQuizAnswer(body.answer)) throw new ApiError(400, "보기를 선택해 주세요.", "no_answer");

    const { participant, settings } = await requireActiveParticipant(req);
    if (body.answer !== settings.quizCorrectAnswer) {
      return json({ correct: false, message: "아쉽지만 정답이 아니에요. 다시 도전해 보세요!" });
    }
    await markMissionComplete(participant.id, 3, null);
    return json({
      correct: true,
      message: "정답입니다! 미션 완료!",
      state: await buildParticipantState(participant, settings),
    });
  });
}
