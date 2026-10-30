// 쿠키·세션 서명 단위 테스트
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidTokenFormat,
  newToken,
  parseCookies,
  safeEqual,
  serializeCookie,
  sha256Hex,
  signSession,
  verifySession,
} from "../lib/session-core";

test("참가자 토큰: 무작위·형식·해시", () => {
  const a = newToken();
  const b = newToken();
  assert.notEqual(a, b);
  assert.ok(isValidTokenFormat(a));
  assert.ok(!isValidTokenFormat("short"));
  assert.ok(!isValidTokenFormat("bad token with spaces and more than thirty two chars"));
  assert.equal(sha256Hex(a).length, 64);
  assert.equal(sha256Hex(a), sha256Hex(a));
});

test("쿠키 파싱·생성", () => {
  assert.deepEqual(parseCookies("a=1; pepero_pid=abc%3D; b=x=y"), { a: "1", pepero_pid: "abc=", b: "x=y" });
  assert.deepEqual(parseCookies(null), {});
  const c = serializeCookie("pepero_pid", "tok", { maxAge: 100, secure: true, sameSite: "Lax" });
  assert.match(c, /^pepero_pid=tok; Path=\/; Max-Age=100; HttpOnly; Secure; SameSite=Lax$/);
  const del = serializeCookie("pepero_admin", "", { maxAge: 0, secure: false, sameSite: "Strict" });
  assert.match(del, /Max-Age=0; Expires=Thu, 01 Jan 1970/);
  assert.ok(!del.includes("Secure"));
});

test("비밀번호 비교 (시간 일정)", () => {
  assert.ok(safeEqual("pw-1234!", "pw-1234!"));
  assert.ok(!safeEqual("pw-1234!", "pw-1234?"));
  assert.ok(!safeEqual("pw", "pw-longer"));
  assert.ok(!safeEqual("", "x"));
});

test("관리자 세션 서명·검증·만료·위조 차단", () => {
  const key = "k".repeat(64);
  const now = 1_800_000_000;
  const tok = signSession({ role: "owner", exp: now + 60 }, key);
  assert.deepEqual(verifySession(tok, key, now), { role: "owner", exp: now + 60 });
  assert.equal(verifySession(tok, key, now + 61), null); // 만료
  assert.equal(verifySession(tok, "other-key", now), null); // 다른 키(비밀번호 변경 시)
  // 본문을 바꿔 권한 상승 시도 → 서명 불일치
  const [, sig] = tok.split(".");
  const forged = Buffer.from(JSON.stringify({ role: "owner", exp: now + 99999 })).toString("base64url") + "." + sig;
  assert.equal(verifySession(forged, key, now), null);
  assert.equal(verifySession("garbage", key, now), null);
  assert.equal(verifySession(null, key, now), null);
});
