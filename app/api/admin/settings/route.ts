import { getServiceClient } from "@/lib/supabase/server";
import { ApiError, dbError, handle, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { loadSettings } from "@/lib/server/settings";
import { isIsoDate, isQuizAnswer, isValidHttpUrl } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    return json(await loadSettings());
  });
}

function text(v: unknown, label: string, max: number, min = 1): string {
  if (typeof v !== "string") throw new ApiError(400, `${label}을(를) 입력해 주세요.`);
  const s = v.trim();
  if (s.length < min) throw new ApiError(400, `${label}을(를) 입력해 주세요.`);
  if (s.length > max) throw new ApiError(400, `${label}은(는) ${max}자 이하로 입력해 주세요.`);
  return s;
}

export async function PUT(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const b = await readJson<Record<string, unknown>>(req, 40_000);

    const eventTitle = text(b.eventTitle, "이벤트명", 60);
    const eventDescription = text(b.eventDescription, "안내 문구", 300);
    if (!isIsoDate(b.startDate) || !isIsoDate(b.endDate)) throw new ApiError(400, "이벤트 시작일과 종료일을 확인해 주세요.");
    if (b.startDate > b.endDate) throw new ApiError(400, "시작일이 종료일보다 늦을 수 없어요.");
    if (typeof b.isActive !== "boolean") throw new ApiError(400, "참여 가능 여부를 선택해 주세요.");
    if (!isValidHttpUrl(b.homepageUrl)) throw new ApiError(400, "수련관 홈페이지 URL을 http(s)://로 시작하는 주소로 입력해 주세요.");
    if (!isValidHttpUrl(b.reservationUrl)) throw new ApiError(400, "시설 예약 URL을 http(s)://로 시작하는 주소로 입력해 주세요.");
    const prizeNotice = text(b.prizeNotice, "경품 응모 안내 문구", 1000);
    const privacyNotice = text(b.privacyNotice, "개인정보 상세 안내", 2000);
    const quizQuestion = text(b.quizQuestion, "퀴즈 문제", 300);
    if (!Array.isArray(b.quizOptions) || b.quizOptions.length !== 4) throw new ApiError(400, "퀴즈 보기 4개를 모두 입력해 주세요.");
    const options = b.quizOptions.map((o, i) => text(o, `퀴즈 보기 ${i + 1}`, 100));
    if (!isQuizAnswer(b.quizCorrectAnswer)) throw new ApiError(400, "퀴즈 정답 번호(1~4)를 선택해 주세요.");

    const db = getServiceClient();
    const now = new Date().toISOString();
    const ev = await db
      .from("event_settings")
      .update({
        event_title: eventTitle,
        event_description: eventDescription,
        start_date: b.startDate,
        end_date: b.endDate,
        is_active: b.isActive,
        homepage_url: b.homepageUrl,
        reservation_url: b.reservationUrl,
        prize_notice: prizeNotice,
        privacy_notice: privacyNotice,
        updated_at: now,
      })
      .eq("id", 1);
    if (ev.error) throw dbError(ev.error, "이벤트 설정을 저장하지 못했어요.");

    const qz = await db
      .from("quiz_settings")
      .update({
        question: quizQuestion,
        option_1: options[0],
        option_2: options[1],
        option_3: options[2],
        option_4: options[3],
        correct_answer: b.quizCorrectAnswer,
        updated_at: now,
      })
      .eq("id", 1);
    if (qz.error) throw dbError(qz.error, "퀴즈 설정을 저장하지 못했어요.");

    return json(await loadSettings());
  });
}
