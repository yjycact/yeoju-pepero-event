// UTF-8 BOM CSV 생성 + CSV 수식 삽입(Formula Injection) 방지

const BOM = "﻿";

/**
 * 셀 값이 =, +, -, @, 탭, CR 로 시작하면 엑셀이 수식으로 해석할 수 있으므로
 * 앞에 작은따옴표(')를 붙여 문자열로 처리합니다. (숫자 타입은 그대로 둡니다)
 */
export function sanitizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "Y" : "N";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(sanitizeCell).join(",")];
  for (const row of rows) lines.push(row.map(sanitizeCell).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** 여러 표를 한 파일에 담을 때 사용 (표 사이 빈 줄) */
export function toCsvSections(sections: Array<{ title: string; headers: string[]; rows: unknown[][] }>): string {
  const parts: string[] = [];
  for (const sec of sections) {
    const lines = [sanitizeCell(sec.title), sec.headers.map(sanitizeCell).join(",")];
    for (const row of sec.rows) lines.push(row.map(sanitizeCell).join(","));
    parts.push(lines.join("\r\n"));
  }
  return BOM + parts.join("\r\n\r\n") + "\r\n";
}
