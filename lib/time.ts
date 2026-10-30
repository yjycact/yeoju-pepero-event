// 한국 표준시(Asia/Seoul) 관련 유틸

const KST = "Asia/Seoul";

/** 현재(또는 주어진 시각)의 KST 날짜 YYYY-MM-DD */
export function kstDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: KST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** KST 날짜의 시작 시각(UTC ISO) */
export function kstDayStartIso(date: string): string {
  return new Date(`${date}T00:00:00+09:00`).toISOString();
}

/** KST 날짜 다음날 0시(UTC ISO) - 종료일 포함 조회용 (< 비교) */
export function kstNextDayStartIso(date: string): string {
  const t = new Date(`${date}T00:00:00+09:00`).getTime() + 24 * 60 * 60 * 1000;
  return new Date(t).toISOString();
}

/** 2026-11-03 14:05 형태 (KST) */
export function formatKst(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/**
 * 이벤트 참여 가능 여부
 * - is_active 가 꺼져 있으면 불가
 * - 오늘(KST)이 시작일~종료일(포함) 범위 밖이면 불가
 */
export function getEventOpenState(
  s: { isActive: boolean; startDate: string; endDate: string },
  now: Date = new Date(),
): { open: boolean; reason: string | null } {
  const today = kstDate(now);
  if (!s.isActive) return { open: false, reason: "현재 이벤트 참여가 중지되었어요." };
  if (today < s.startDate) return { open: false, reason: `이벤트는 ${s.startDate}부터 참여할 수 있어요.` };
  if (today > s.endDate) return { open: false, reason: "이벤트가 종료되었어요. 참여해 주셔서 감사합니다!" };
  return { open: true, reason: null };
}
