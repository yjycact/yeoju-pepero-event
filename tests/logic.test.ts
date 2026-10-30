// 순수 로직 단위 테스트 (npm test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSummary, mapDaily, pct } from "../lib/analytics/math";
import { sanitizeCell, toCsv } from "../lib/csv";
import { maskName, maskPhone } from "../lib/mask";
import { getEventOpenState, kstDate, kstDayStartIso, kstNextDayStartIso } from "../lib/time";
import {
  checkImageFile,
  detectImageType,
  formatPhone,
  isValidHttpUrl,
  normalizeName,
  normalizePhone,
} from "../lib/validation";

test("백분율: 소수점 첫째 자리, 분모 0이면 0", () => {
  assert.equal(pct(1, 3), 33.3);
  assert.equal(pct(2, 3), 66.7);
  assert.equal(pct(5, 0), 0);
  assert.equal(pct(0, 10), 0);
  assert.equal(pct(10, 10), 100);
});

test("실적 요약: 전환율·미션별 완료율·미완료 인원", () => {
  // SQL 검증 데이터와 동일한 값 (접속 7, 참여 5, 완료 2, 응모 1, 미션 4/3/3)
  const s = buildSummary({
    visitors: 7, active: 5, completed: 2, entries: 1,
    mission1: 4, mission2: 3, mission3: 3, completed_not_entered: 1,
  });
  assert.equal(s.participationRate, 71.4); // 5/7
  assert.equal(s.completionRate, 40); // 2/5
  assert.equal(s.entryRate, 50); // 1/2
  assert.deepEqual(s.missions.map((m) => m.rate), [80, 60, 60]); // 실제 참여 인원 기준
  assert.deepEqual(s.missions.map((m) => m.incomplete), [1, 2, 2]);
  assert.equal(s.allIncomplete, 3);
  assert.equal(s.completedNotEntered, 1);
});

test("실적 요약: 데이터가 없을 때 0% (오류 없음)", () => {
  const s = buildSummary({ visitors: 0, active: 0, completed: 0, entries: 0, mission1: 0, mission2: 0, mission3: 0, completed_not_entered: 0 });
  assert.equal(s.participationRate, 0);
  assert.equal(s.completionRate, 0);
  assert.equal(s.entryRate, 0);
  assert.equal(s.missions[0].rate, 0);
});

test("날짜별 행 변환 (bigint 문자열도 숫자로)", () => {
  const rows = mapDaily([
    { day: "2026-11-02", new_visitors: 3, new_active: "3" as unknown as number, new_completed: 1, new_entries: 1, cum_visitors: 5, cum_active: 5, cum_completed: 1, cum_entries: 1 },
  ]);
  assert.equal(rows[0].newActive, 3);
  assert.equal(rows[0].cumVisitors, 5);
});

test("CSV: UTF-8 BOM + 수식 삽입 방지 + 따옴표 처리", () => {
  assert.equal(sanitizeCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(sanitizeCell("+821012345678"), "'+821012345678");
  assert.equal(sanitizeCell("-10"), "'-10");
  assert.equal(sanitizeCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(sanitizeCell("\tcmd"), "'\tcmd");
  assert.equal(sanitizeCell(-10), "-10"); // 숫자 타입은 그대로
  assert.equal(sanitizeCell("홍길동"), "홍길동");
  assert.equal(sanitizeCell("a,b"), '"a,b"');
  assert.equal(sanitizeCell(null), "");
  const csv = toCsv(["이름", "값"], [["홍길동", 1]]);
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes("이름,값\r\n홍길동,1"));
});

test("연락처 검증·정규화", () => {
  assert.equal(normalizePhone("010-1234-5678"), "01012345678");
  assert.equal(normalizePhone("011 123 4567"), "0111234567");
  assert.equal(normalizePhone("02-123-4567"), null);
  assert.equal(normalizePhone("010-1234"), null);
  assert.equal(normalizePhone(12345), null);
  assert.equal(formatPhone("01012345678"), "010-1234-5678");
  assert.equal(formatPhone("0101234"), "010-1234");
});

test("이름 검증", () => {
  assert.equal(normalizeName("  홍  길동 "), "홍 길동");
  assert.equal(normalizeName(""), null);
  assert.equal(normalizeName("가".repeat(21)), null);
  assert.equal(normalizeName("<script>"), null);
});

test("마스킹", () => {
  assert.equal(maskName("홍길동"), "홍*동");
  assert.equal(maskName("김철"), "김*");
  assert.equal(maskName("남궁민수"), "남**수");
  assert.equal(maskPhone("01012345678"), "010-****-5678");
});

test("이미지 파일 검사 (형식·용량) 및 매직 바이트 판별", () => {
  assert.equal(checkImageFile(null), "인증사진을 선택해 주세요.");
  assert.match(checkImageFile({ type: "image/gif", size: 10 }) ?? "", /JPG, PNG, WEBP/);
  assert.match(checkImageFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 }) ?? "", /5MB/);
  assert.equal(checkImageFile({ type: "image/png", size: 5 * 1024 * 1024 }), null);
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "image/webp");
  assert.equal(detectImageType(new TextEncoder().encode("<html>not image")), null);
});

test("URL 검증", () => {
  assert.ok(isValidHttpUrl("https://example.com/a"));
  assert.ok(!isValidHttpUrl("javascript:alert(1)"));
  assert.ok(!isValidHttpUrl("ftp://x"));
});

test("한국 표준시 날짜 경계", () => {
  assert.equal(kstDate(new Date("2026-10-31T14:59:59Z")), "2026-10-31");
  assert.equal(kstDate(new Date("2026-10-31T15:00:00Z")), "2026-11-01");
  assert.equal(kstDayStartIso("2026-11-01"), "2026-10-31T15:00:00.000Z");
  assert.equal(kstNextDayStartIso("2026-11-30"), "2026-11-30T15:00:00.000Z");
});

test("이벤트 참여 가능 여부 (시작 전/진행 중/종료/중지)", () => {
  const s = { isActive: true, startDate: "2026-11-01", endDate: "2026-11-30" };
  assert.equal(getEventOpenState(s, new Date("2026-10-31T14:59:00Z")).open, false); // KST 10/31 23:59
  assert.equal(getEventOpenState(s, new Date("2026-10-31T15:00:00Z")).open, true); // KST 11/01 00:00
  assert.equal(getEventOpenState(s, new Date("2026-11-30T14:59:00Z")).open, true); // KST 11/30 23:59
  assert.equal(getEventOpenState(s, new Date("2026-11-30T15:00:00Z")).open, false); // KST 12/01 00:00
  assert.equal(getEventOpenState({ ...s, isActive: false }, new Date("2026-11-10T00:00:00Z")).open, false);
});
