# 🍫 여주시청소년수련관 2026년 11월 빼빼로 이벤트 (v2)

**「미션 3개 달성하고 빼빼로를 완성하라!」** 참가자용 모바일 웹게임 + 관리자 페이지

| 주소 | 용도 |
|---|---|
| `https://<배포주소>/` | 참가자 화면 (QR코드에 넣는 주소) |
| `https://<배포주소>/admin` | 관리자 페이지 (비밀번호만 입력) |
| `https://<배포주소>/check` | **시스템 점검** — 배포 설정이 맞는지 자동 확인 |

기술: Next.js(App Router) · React · TypeScript · Tailwind CSS · Supabase(PostgreSQL / Storage) · GitHub · Vercel

---

## ⭐ v2에서 바뀐 점 (v1을 이미 설치했다면 꼭 읽어 주세요)

1. **참가자 화면이 Supabase 로그인 설정에 의존하지 않습니다.**
   v1은 Supabase "익명 로그인"으로 참가자를 구분했는데, ① 설정 스위치를 하나라도 놓치면 화면이 열리지 않고 ② **같은 와이파이(같은 IP)에서 1시간에 약 30명까지만** 새로 들어올 수 있는 제한이 있어, 수련관·학교 와이파이로 많은 학생이 동시에 접속하는 행사에서 막힐 위험이 있었습니다.
   v2는 서버가 직접 발급하는 보안 쿠키로 참가자를 구분하므로 **링크(QR)만 있으면 누구나 바로 참여**할 수 있고, Supabase Authentication 설정은 아무것도 건드릴 필요가 없습니다.
2. **관리자 로그인은 비밀번호만 입력합니다.** (이메일 계정·관리자 등록 SQL 불필요)
3. **`/check` 시스템 점검 페이지**가 환경변수·DB·저장소 쓰기까지 실제로 확인하고, 문제가 있으면 해결 방법을 알려 줍니다.
4. 브라우저가 Supabase에 직접 접속하지 않으므로 **anon(공개) 키가 필요 없습니다.** 사진도 이 사이트의 서버를 거쳐 저장됩니다.
5. SQL에 삭제(drop) 문이 없어 Supabase SQL Editor에서 **경고창이 뜨지 않습니다.** v1 DB 위에 그대로 다시 실행하면 자동 업그레이드됩니다.

---

## A. 이미 v1을 설치한 경우 — 업데이트 순서 (약 15분)

1. **GitHub에 새 파일 덮어쓰기**
   저장소 화면 → **Add file → Upload files** → 압축 푼 폴더 **안의 내용물 전체**를 끌어다 놓기 → **Commit changes**
   (같은 이름의 파일은 자동으로 교체됩니다. 따로 지울 파일은 없습니다.)
2. **Supabase SQL 다시 실행**
   SQL Editor → New query → `supabase/migrations/20261101000000_init.sql` 전체 붙여넣기 → **Run** → "Success" 확인
   (기존 데이터는 지워지지 않습니다)
3. **Vercel 환경변수 추가** — Settings → Environment Variables
   - `ADMIN_PASSWORD` : 관리자 비밀번호 (8자 이상, Type **Secret**)
   - 이미 등록한 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` 는 그대로 두면 됩니다.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` 는 더 이상 쓰지 않습니다(지워도, 남겨도 됨).
4. **다시 배포** — Deployments → 맨 위 **⋯ → Redeploy**
   (1번 커밋으로 자동 배포가 시작됐더라도, 3번에서 환경변수를 추가했다면 Redeploy를 한 번 더 해 주세요)
5. **`https://<배포주소>/check` 접속 → 모두 ✅ 인지 확인** → 아래 「C. 운영 전 테스트」로

---

## B. 처음 설치하는 경우

### B-1. Supabase (약 10분)
1. https://supabase.com → **New project** (Region: **Northeast Asia (Seoul)**)
2. **SQL Editor → New query** → `supabase/migrations/20261101000000_init.sql` 전체 붙여넣기 → **Run** → "Success"
   - 테이블, 보안 규칙(RLS), 집계 함수, 사진 저장소(Storage 버킷)가 한 번에 만들어집니다.
3. **Project Settings → API** 에서 두 가지 메모
   - **Project URL** (`https://xxxx.supabase.co`)
   - **service_role key** (또는 secret key) ⚠️ 절대 공개 금지
4. Authentication(로그인) 설정은 **건드릴 필요 없습니다.**

### B-2. GitHub (약 5분)
1. **New repository** → 이름 `yeoju-pepero-event` → **Private** 권장 (사이트 접속에는 영향 없음)
2. **uploading an existing file** → 압축 푼 폴더 **안의 내용물 전체** 업로드 → **Commit changes**
   - `app`, `lib`, `package.json` 등이 저장소 맨 위에 보여야 합니다.

### B-3. Vercel (약 5분)
1. **Add New → Project** → 저장소 **Import** (Framework: Next.js 자동)
2. **Environment Variables** 3개 등록

   | Key | Value | Type |
   |---|---|---|
   | `SUPABASE_URL` | Project URL | Config (또는 Plain) |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key | **Secret** |
   | `ADMIN_PASSWORD` | 관리자 비밀번호 (8자 이상) | **Secret** |

   선택: `ADMIN_STAFF_PASSWORD` (운영 담당자용 — 응모자 이름·연락처가 가려진 상태로만 보임)
3. **Deploy** → 완료 화면의 주소가 배포 주소입니다.
4. **`https://<배포주소>/check` 접속 → 모두 ✅ 확인**

> ⚠️ 환경변수를 추가·수정한 뒤에는 반드시 **Deployments → ⋯ → Redeploy** 해야 반영됩니다.
> ⚠️ Vercel → Settings → **Deployment Protection** 의 Vercel Authentication 이 켜져 있으면 일부 주소에서 Vercel 로그인 화면이 뜰 수 있습니다. 참가자 주소(기본 `…vercel.app`)가 로그인 없이 열리는지 꼭 확인하세요.

---

## C. 운영 전 테스트 (스마트폰으로)

> 📅 **이벤트 시작일(11/1) 이전에는** 참가자 화면은 열리지만 미션은 "11-01부터 참여할 수 있어요"로 막힙니다.
> 미리 테스트하려면 관리자 → 이벤트 설정에서 **시작일을 오늘로 바꿔 저장 → 테스트 → 테스트 기록 정리 → 시작일을 11-01로 되돌리기** 순서로 하세요.

| # | 확인 항목 | 기대 결과 |
|---|---|---|
| 1 | `/check` | 모든 항목 ✅ (홈페이지 주소 ⚠️ 는 2번에서 해결) |
| 2 | `/admin` 비밀번호 로그인 → 이벤트 설정 | 수련관 홈페이지·예약 URL을 실제 주소로, 기간·퀴즈·개인정보 문구 확인 후 저장 |
| 3 | 예시 이미지 교체 | 실제 마이페이지·예약내역 캡처로 교체 |
| 4 | **시크릿 모드 / LTE·5G** 휴대폰으로 참가자 주소 접속 | 빼빼로 0/3 화면이 바로 표시 (로그인 화면 없음) |
| 5 | 카카오톡으로 주소를 보내 카톡 안에서 열기 | 동일하게 작동 |
| 6 | 미션 1·2 사진 업로드 (아이폰·갤럭시 각각) | 진행률 표시 → "미션 완료" |
| 7 | 미션 3 오답 → 정답 | 오답 안내 → "정답입니다! 미션 완료!" |
| 8 | 3/3 → 경품 응모 | 빼빼로 완성 효과 → 응모 완료 메시지 |
| 9 | 새로고침 | 진행 상황 유지 |
| 10 | 같은 연락처로 다른 기기에서 응모 | "이미 응모된 연락처예요" |
| 11 | 관리자 대시보드·참가자·인증사진·응모자·CSV | 숫자·사진·명단 확인, CSV가 엑셀에서 한글 정상 |
| 12 | 설정에서 "참여 가능" 끄기 → 참가자 새로고침 | 참여 중지 안내 → 다시 켜기 |
| 13 | **테스트 기록 정리** | 참가자 현황에서 테스트 기기의 참가 번호(화면 맨 아래 8자리)를 "테스트 지정", 또는 개시 직전 설정 > 데이터 파기 > "모든 참가 기록 삭제" |

## D. QR코드
1. `/check` 페이지의 **"QR코드에 넣을 참가자 주소"** 를 복사 (짧은 기본 주소 `https://프로젝트명.vercel.app/`)
   - 배포마다 바뀌는 긴 주소(`프로젝트명-영문숫자-계정명.vercel.app`)는 넣지 마세요.
2. 네이버 QR코드 또는 Chrome 주소창의 "QR 코드 만들기"로 생성
3. 인쇄 전 아이폰·갤럭시 기본 카메라로 찍어서 접속 확인

---

## E. 운영 중 / 종료 후
- 실적 확인: 관리자 대시보드 (새로고침)
- 종료: 종료일 다음 날 0시(KST)부터 자동으로 신규 참여·미션·응모 차단 / 즉시 막으려면 설정에서 "참여 가능" 끄기
- 결과보고: 대시보드 하단 **📦 결과보고 통합(①~③)** + **④ 경품 응모자 명단** CSV
- 당첨 처리: 경품 응모자 메뉴에서 상태 변경(즉시 저장, 지급 완료 시 지급 일시 자동 기록)
- 개인정보 파기: 이벤트 설정 맨 아래 **데이터 파기** (최고 관리자 비밀번호로 로그인 시에만)
- 관리자 비밀번호 변경: Vercel 환경변수 `ADMIN_PASSWORD` 수정 → Redeploy (기존 로그인은 자동 만료)
- ⚠️ Supabase 무료 요금제는 7일간 요청이 없으면 일시 정지됩니다. 행사 직전 `/check` 로 확인하세요.

---

## F. 문제 해결
| 증상 | 원인·해결 |
|---|---|
| 참가자 화면 "이벤트 준비 중이에요" (오류 코드 setup_…) | `/check` 에서 ❌ 항목의 안내대로 해결 |
| `/check` 환경변수 ❌ | Vercel 환경변수 이름·값 확인 → **Redeploy** |
| `/check` 데이터베이스 ❌ (… does not exist) | init.sql 전체를 다시 실행 |
| `/check` "Invalid API key" | service_role 키를 다시 복사해 Vercel에 저장 → Redeploy |
| 관리자 "비밀번호를 여러 번 틀렸어요" | 같은 인터넷에서 15분 내 10회 실패 시 15분 잠금 — 잠시 후 재시도 |
| Vercel에서 `NEXT_PUBLIC_…` 변수를 Secret으로 저장 못 함 | `NEXT_PUBLIC_` 변수는 Config 타입으로 저장. v2에서는 `SUPABASE_URL`(접두어 없음) 사용 권장 |
| 미션 버튼을 누르면 "…부터 참여할 수 있어요" | 이벤트 시작 전. 테스트 시 설정에서 시작일 임시 변경 |

---

## G. 실적 집계 기준
| 구분 | 기준 |
|---|---|
| 접속 인원 | 참가자 화면에 접속해 참가자 기록이 생성된 고유 인원(브라우저 단위) |
| 실제 참여 인원 | 미션 1개 이상 완료 |
| 미션 완료 인원 | 미션 3개 모두 완료 |
| 경품 응모 인원 | 개인정보 동의 후 응모 저장 완료 |

- 실제 참여율 = 실제 참여 ÷ 접속 ×100 / 미션 완료율 = 미션 완료 ÷ 실제 참여 ×100 / 경품 응모율 = 응모 ÷ 미션 완료 ×100 (분모 0 → 0.0%)
- 미션별 완료율·미완료 인원은 실제 참여 인원 기준 / 테스트 지정 참가자는 모든 집계에서 제외
- 날짜별 집계는 한국 표준시 기준, 대시보드와 CSV는 같은 DB 함수를 사용해 숫자가 항상 일치
- 이벤트 기간이 아니거나 참여 중지 상태에서는 새 접속이 집계되지 않음

## H. 보안·개인정보 설계
| 항목 | 구현 |
|---|---|
| 참가자 식별 | 서버가 만든 256비트 무작위 토큰을 HttpOnly·Secure·SameSite=Lax 쿠키로 저장, DB에는 SHA-256 해시만 저장 |
| 관리자 인증 | 비밀번호(환경변수) 비교는 시간 일정 방식, 성공 시 HMAC 서명 세션 쿠키(HttpOnly·Secure·SameSite=Strict, 12시간), 15분 10회 실패 시 IP 잠금, 변경 요청은 같은 사이트 출처만 허용 |
| 데이터 접근 | 모든 테이블 RLS + 공개 역할 권한 회수 → 공개 키로는 어떤 데이터도 접근 불가. 모든 읽기·쓰기는 서버 API(Service Role)만 |
| 미션 조작 방지 | 완료 기록은 서버가 쿠키·이벤트 기간·파일 형식(시그니처)·용량·정답을 검증한 뒤에만 저장, DB 고유 제약으로 중복 차단 |
| 인증사진 | 비공개 버킷, 관리자에게만 10분짜리 서명 URL로 표시 |
| 개인정보 | 브라우저 저장 금지, 기본 마스킹, 최고 관리자만 전체 보기, 파기 기능, 만 14세 미만 법정대리인 동의 확인 |
| 비밀값 | Service Role Key·관리자 비밀번호는 서버 환경변수에만, `/check` 결과에도 값은 표시 안 함 |
| CSV | UTF-8 BOM, 수식 삽입 방지 |

## I. 폴더 구조
```
app/
  page.tsx                  참가자 화면
  check/page.tsx            시스템 점검 페이지
  admin/(page|login|participants|proofs|entries|settings)
  api/
    participant/            참가자 확인·생성(쿠키 발급)·진행 상황
    missions/proof/         인증사진 업로드 → 서버 검증 → 저장 → 완료
    missions/quiz/          퀴즈 정답 판정
    entries/                경품 응모
    health/                 시스템 점검
    admin/(login|logout|me|stats|participants|proofs|entries|settings|example-image|export|purge)
components/participant/     EventApp, PeperoStage(빼빼로 애니메이션), MissionCard, ProofMission, QuizMission, PrizeSection
components/admin/           AdminShell, Charts, common
lib/                        session-core(쿠키·서명), image(사진 자동 축소), validation, csv, mask, time, analytics, server/*
supabase/migrations/        DB 전체 SQL (v1 위에 재실행 시 자동 업그레이드)
tests/                      단위 테스트
```

## J. 개발자용 로컬 실행
```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev                  # http://localhost:3000  (점검: /check)
npm run typecheck && npm test && npm run build
```
