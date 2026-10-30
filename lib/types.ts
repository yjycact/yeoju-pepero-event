// 참가자·관리자 화면과 서버 API가 함께 사용하는 타입

export type MissionNumber = 1 | 2 | 3;
export type ProofMissionNumber = 1 | 2;

export type PrizeStatus = "submitted" | "won" | "lost" | "delivered";

export const PRIZE_STATUS_LABEL: Record<PrizeStatus, string> = {
  submitted: "응모 완료",
  won: "당첨",
  lost: "미당첨",
  delivered: "지급 완료",
};

export type AdminRole = "owner" | "staff";

/** 참가자에게 공개되는 설정 (퀴즈 정답 제외) */
export interface PublicSettings {
  eventTitle: string;
  eventDescription: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  isActive: boolean;
  homepageUrl: string;
  reservationUrl: string;
  mission1ExampleUrl: string;
  mission2ExampleUrl: string;
  prizeNotice: string;
  privacyNotice: string;
  quiz: {
    question: string;
    options: [string, string, string, string];
  };
}

export interface MissionState {
  completed: boolean;
  completedAt: string | null;
}

export interface ParticipantState {
  participant: { id: string; shortId: string; createdAt: string } | null;
  missions: Record<MissionNumber, MissionState>;
  completedCount: number;
  allCompleted: boolean;
  entry: { submitted: boolean; submittedAt: string | null };
  eventOpen: boolean;
  eventClosedReason: string | null;
  settings: PublicSettings;
}

/** 관리자 설정 화면용 (정답 포함) */
export interface AdminSettings {
  eventTitle: string;
  eventDescription: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  homepageUrl: string;
  reservationUrl: string;
  mission1ExamplePath: string | null;
  mission2ExamplePath: string | null;
  mission1ExampleUrl: string;
  mission2ExampleUrl: string;
  prizeNotice: string;
  privacyNotice: string;
  quizQuestion: string;
  quizOptions: [string, string, string, string];
  quizCorrectAnswer: 1 | 2 | 3 | 4;
}

export interface StatsSummary {
  visitors: number;
  active: number;
  completed: number;
  entries: number;
  participationRate: number;
  completionRate: number;
  entryRate: number;
  missions: Array<{
    mission: MissionNumber;
    completed: number;
    rate: number; // 실제 참여 인원 기준
    incomplete: number; // 실제 참여 인원 중 미완료
  }>;
  allIncomplete: number; // 실제 참여 인원 중 3개 미션 미완료
  completedNotEntered: number;
}

export interface DailyRow {
  day: string;
  newVisitors: number;
  newActive: number;
  newCompleted: number;
  newEntries: number;
  cumVisitors: number;
  cumActive: number;
  cumCompleted: number;
  cumEntries: number;
}
