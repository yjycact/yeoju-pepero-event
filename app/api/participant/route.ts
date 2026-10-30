import { handle, json } from "@/lib/server/http";
import { buildParticipantState, resolveParticipant } from "@/lib/server/participant";
import { loadSettings } from "@/lib/server/settings";
import { getEventOpenState } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * 참가자 초기화 / 진행 상황 조회
 * - 이벤트 진행 중이면 참가자 기록이 없을 때 새로 만들고 쿠키를 발급합니다(= 접속 인원 집계 기준).
 * - 이벤트가 종료·중지된 경우 신규 참가자는 만들지 않고, 기존 참가자는 진행 상황을 볼 수 있습니다.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const settings = await loadSettings();
    const open = getEventOpenState(settings);
    const { participant, setCookies } = await resolveParticipant(req, { create: open.open });
    return json(await buildParticipantState(participant, settings), 200, setCookies);
  });
}
