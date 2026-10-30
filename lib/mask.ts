// 개인정보 마스킹

/** 홍길동 → 홍*동, 김철 → 김*, 남궁민수 → 남**수 */
export function maskName(name: string | null | undefined): string {
  if (!name) return "-";
  const chars = Array.from(name);
  if (chars.length === 1) return "*";
  if (chars.length === 2) return `${chars[0]}*`;
  return chars[0] + "*".repeat(chars.length - 2) + chars[chars.length - 1];
}

/** 01012345678 → 010-****-5678 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "-";
  const d = phone.replace(/[^0-9]/g, "");
  if (d.length < 8) return "***";
  return `${d.slice(0, 3)}-****-${d.slice(-4)}`;
}
