// 입력값·파일 검증 (서버와 클라이언트 공용, 외부 의존성 없음)

export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export const IMAGE_EXTENSION: Record<AllowedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isAllowedImageType(type: string): type is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

/** 클라이언트에서 파일을 고른 직후 1차 검사. 오류 메시지 또는 null 반환 */
export function checkImageFile(file: { type: string; size: number } | null | undefined): string | null {
  if (!file) return "인증사진을 선택해 주세요.";
  if (!isAllowedImageType(file.type)) return "JPG, PNG, WEBP 형식의 사진만 올릴 수 있어요.";
  if (file.size <= 0) return "비어 있는 파일이에요. 다른 사진을 선택해 주세요.";
  if (file.size > MAX_PROOF_BYTES) return "사진 용량이 5MB를 넘어요. 더 작은 사진을 선택해 주세요.";
  return null;
}

/** 파일 앞부분(매직 바이트)으로 실제 이미지 형식 판별 - 서버 측 검증용 */
export function detectImageType(bytes: Uint8Array): AllowedImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return "image/webp";
  return null;
}

/** 휴대전화 번호를 숫자만 남겨 정규화. 유효하지 않으면 null */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const digits = input.replace(/[^0-9]/g, "");
  return /^01[016789][0-9]{7,8}$/.test(digits) ? digits : null;
}

/** 010-1234-5678 형태로 표시 */
export function formatPhone(digits: string): string {
  const d = digits.replace(/[^0-9]/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

/** 이름 검증: 앞뒤 공백 제거 후 1~20자, 제어문자 금지 */
export function normalizeName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 20) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f<>]/.test(name)) return null;
  return name;
}

export function isMissionNumber(n: unknown): n is 1 | 2 | 3 {
  return n === 1 || n === 2 || n === 3;
}

export function isProofMission(n: unknown): n is 1 | 2 {
  return n === 1 || n === 2;
}

export function isQuizAnswer(n: unknown): n is 1 | 2 | 3 | 4 {
  return n === 1 || n === 2 || n === 3 || n === 4;
}

export function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
