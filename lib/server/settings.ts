import "server-only";
import { getServiceClient, getSupabaseUrl } from "@/lib/supabase/server";
import { ApiError, dbError } from "@/lib/server/http";
import type { AdminSettings, PublicSettings } from "@/lib/types";

export const DEFAULT_EXAMPLE_IMAGES = {
  1: "/examples/mission1-example.svg",
  2: "/examples/mission2-example.svg",
} as const;

interface EventSettingsRow {
  event_title: string;
  event_description: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  homepage_url: string;
  reservation_url: string;
  mission1_example_path: string | null;
  mission2_example_path: string | null;
  prize_notice: string;
  privacy_notice: string;
  updated_at: string;
}

interface QuizRow {
  question: string;
  option_1: string;
  option_2: string;
  option_3: string;
  option_4: string;
  correct_answer: number;
}

export function exampleImageUrl(path: string | null, mission: 1 | 2): string {
  if (!path) return DEFAULT_EXAMPLE_IMAGES[mission];
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${getSupabaseUrl()}/storage/v1/object/public/examples/${encoded}`;
}

export async function loadSettings(): Promise<AdminSettings> {
  const db = getServiceClient();
  const [ev, qz] = await Promise.all([
    db.from("event_settings").select("*").eq("id", 1).maybeSingle(),
    db.from("quiz_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (ev.error) throw dbError(ev.error, "이벤트 설정을 불러오지 못했어요.");
  if (qz.error) throw dbError(qz.error, "퀴즈 설정을 불러오지 못했어요.");
  if (!ev.data || !qz.data) {
    console.error("[setup] event_settings / quiz_settings 기본 행이 없습니다. init.sql 을 다시 실행하세요.");
    throw new ApiError(503, "이벤트 준비 중이에요. 잠시 후 다시 접속해 주세요.", "setup_db");
  }
  const e = ev.data as EventSettingsRow;
  const q = qz.data as QuizRow;
  return {
    eventTitle: e.event_title,
    eventDescription: e.event_description,
    startDate: String(e.start_date).slice(0, 10),
    endDate: String(e.end_date).slice(0, 10),
    isActive: e.is_active,
    homepageUrl: e.homepage_url,
    reservationUrl: e.reservation_url,
    mission1ExamplePath: e.mission1_example_path,
    mission2ExamplePath: e.mission2_example_path,
    mission1ExampleUrl: exampleImageUrl(e.mission1_example_path, 1),
    mission2ExampleUrl: exampleImageUrl(e.mission2_example_path, 2),
    prizeNotice: e.prize_notice,
    privacyNotice: e.privacy_notice,
    quizQuestion: q.question,
    quizOptions: [q.option_1, q.option_2, q.option_3, q.option_4],
    quizCorrectAnswer: q.correct_answer as 1 | 2 | 3 | 4,
  };
}

/** 참가자에게 내려줄 설정 (퀴즈 정답·내부 경로 제외) */
export function toPublicSettings(s: AdminSettings): PublicSettings {
  return {
    eventTitle: s.eventTitle,
    eventDescription: s.eventDescription,
    startDate: s.startDate,
    endDate: s.endDate,
    isActive: s.isActive,
    homepageUrl: s.homepageUrl,
    reservationUrl: s.reservationUrl,
    mission1ExampleUrl: s.mission1ExampleUrl,
    mission2ExampleUrl: s.mission2ExampleUrl,
    prizeNotice: s.prizeNotice,
    privacyNotice: s.privacyNotice,
    quiz: { question: s.quizQuestion, options: s.quizOptions },
  };
}
