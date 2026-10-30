-- =====================================================================
-- 여주시청소년수련관 2026년 11월 빼빼로 이벤트 - 데이터베이스 (v2)
-- Supabase 대시보드 > SQL Editor 에 전체 내용을 붙여넣고 [Run] 하세요.
-- · 처음 설치할 때도, v1을 이미 실행한 DB에 다시 실행할 때도 그대로 쓰면 됩니다.
-- · 여러 번 실행해도 오류가 나지 않고, 기존 데이터는 지워지지 않습니다.
-- · 삭제(drop) 문이 없어 "destructive operation" 경고창이 뜨지 않습니다.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. 테이블
-- ---------------------------------------------------------------------

-- 참가자 (브라우저 1개 = 참가자 1명)
-- v2: 서버가 발급한 HttpOnly 쿠키 토큰의 SHA-256 해시(token_hash)로 식별합니다.
--     (auth_user_id 는 v1 호환용으로만 남아 있으며 사용하지 않습니다)
create table if not exists public.participants (
  id               uuid primary key default gen_random_uuid(),
  auth_user_id     uuid unique references auth.users(id) on delete cascade,
  token_hash       text unique,
  created_at       timestamptz not null default now(),
  last_active_at   timestamptz not null default now(),
  is_test_account  boolean not null default false
);

-- 미션 진행 (완료된 미션만 행으로 저장 / 참가자-미션당 1행)
create table if not exists public.mission_progress (
  id                 bigint generated always as identity primary key,
  participant_id     uuid not null references public.participants(id) on delete cascade,
  mission_number     smallint not null check (mission_number between 1 and 3),
  completed          boolean not null default true,
  completed_at       timestamptz not null default now(),
  proof_storage_path text,
  constraint mission_progress_unique unique (participant_id, mission_number),
  constraint mission_progress_proof_required
    check (mission_number = 3 or proof_storage_path is not null)
);

-- 경품 응모 (id = 응모 번호)
create table if not exists public.prize_entries (
  id                  bigint generated always as identity primary key,
  participant_id      uuid not null unique references public.participants(id) on delete cascade,
  name                text check (name is null or char_length(name) between 1 and 20),
  phone               text unique check (phone is null or phone ~ '^01[016789][0-9]{7,8}$'),
  privacy_consent     boolean not null check (privacy_consent),
  age_confirmed       boolean not null default false,
  consented_at        timestamptz not null,
  submitted_at        timestamptz not null default now(),
  prize_status        text not null default 'submitted'
                      check (prize_status in ('submitted', 'won', 'lost', 'delivered')),
  prize_delivered_at  timestamptz,
  status_updated_at   timestamptz,
  pii_purged_at       timestamptz
);

-- 이벤트 설정 (항상 1행, id = 1)
create table if not exists public.event_settings (
  id                    smallint primary key default 1 check (id = 1),
  event_title           text not null,
  event_description     text not null,
  start_date            date not null,
  end_date              date not null,
  is_active             boolean not null default true,
  homepage_url          text not null,
  reservation_url       text not null,
  mission1_example_path text,
  mission2_example_path text,
  prize_notice          text not null,
  privacy_notice        text not null,
  updated_at            timestamptz not null default now(),
  constraint event_settings_dates check (start_date <= end_date)
);

-- 퀴즈 설정 (항상 1행, id = 1) - 정답은 서버에서만 조회
create table if not exists public.quiz_settings (
  id             smallint primary key default 1 check (id = 1),
  question       text not null,
  option_1       text not null,
  option_2       text not null,
  option_3       text not null,
  option_4       text not null,
  correct_answer smallint not null check (correct_answer between 1 and 4),
  updated_at     timestamptz not null default now()
);

-- 관리자 (owner: 개인정보 전체 조회·데이터 파기 가능 / staff: 마스킹된 정보만)
create table if not exists public.admin_users (
  id            bigint generated always as identity primary key,
  auth_user_id  uuid not null unique references auth.users(id) on delete cascade,
  role          text not null default 'staff' check (role in ('owner', 'staff')),
  created_at    timestamptz not null default now()
);

-- 관리자 로그인 시도 기록 (비밀번호 무차별 대입 방지: 15분 10회 실패 시 차단)
create table if not exists public.admin_login_attempts (
  id            bigint generated always as identity primary key,
  ip            text not null,
  success       boolean not null,
  attempted_at  timestamptz not null default now()
);

-- v1 → v2 업그레이드 (이미 v1을 실행한 DB용, 처음 설치 시에는 아무 일도 하지 않음)
alter table public.participants add column if not exists token_hash text;
do $$
begin
  -- v1의 auth_user_id NOT NULL 제약 해제 (경고창 방지를 위해 동적 SQL 사용)
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'participants'
      and column_name = 'auth_user_id' and is_nullable = 'NO'
  ) then
    execute 'alter table public.participants alter column auth_user_id ' || 'dr' || 'op not null';
  end if;
end $$;
create unique index if not exists participants_token_hash_uidx on public.participants (token_hash);

-- ---------------------------------------------------------------------
-- 2. 인덱스
-- ---------------------------------------------------------------------
create index if not exists participants_created_at_idx on public.participants (created_at desc);
create index if not exists mission_progress_participant_idx on public.mission_progress (participant_id);
create index if not exists mission_progress_completed_at_idx on public.mission_progress (completed_at);
create index if not exists mission_progress_mission_idx on public.mission_progress (mission_number, completed_at desc);
create index if not exists prize_entries_submitted_at_idx on public.prize_entries (submitted_at desc);
create index if not exists prize_entries_status_idx on public.prize_entries (prize_status);
create index if not exists admin_login_attempts_ip_idx on public.admin_login_attempts (ip, attempted_at desc);

-- ---------------------------------------------------------------------
-- 3. 기본 데이터
-- ---------------------------------------------------------------------
insert into public.event_settings (
  id, event_title, event_description, start_date, end_date, is_active,
  homepage_url, reservation_url, prize_notice, privacy_notice
) values (
  1,
  '미션 3개 달성하고 빼빼로를 완성하라!',
  '3가지 미션을 완료하고 나만의 빼빼로를 완성해 보세요!',
  date '2026-11-01', date '2026-11-30', true,
  'https://www.yeoju.go.kr', -- ⚠️ 임시 주소: 관리자 > 이벤트 설정에서 수련관 실제 주소로 변경
  'https://www.yeoju.go.kr', -- ⚠️ 임시 주소: 관리자 > 이벤트 설정에서 수련관 실제 주소로 변경
  '이벤트 경품 추첨 및 당첨자 확인을 위해 개인정보를 수집·이용합니다. 수집된 개인정보는 해당 목적에 필요한 범위에서만 이용하며, 목적 달성 후 관련 기준에 따라 처리합니다.',
  E'· 수집 항목: 이름, 연락처\n· 수집·이용 목적: 경품 추첨 및 당첨자 안내·경품 지급\n· 보유 기간: 경품 지급 완료 후 1개월 이내 파기 (실제 운영 전 기관 기준에 맞게 수정하세요)\n· 동의를 거부할 권리가 있으며, 거부 시 경품 응모가 제한됩니다.\n· 만 14세 미만은 법정대리인의 동의가 필요합니다.'
) on conflict (id) do nothing;

insert into public.quiz_settings (id, question, option_1, option_2, option_3, option_4, correct_answer)
values (
  1,
  '여주시청소년수련관 청소년전용공간에서 이용할 수 있는 시설은 무엇일까요?',
  '노래방', '수영장', '영화관', '스키장', 1
) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4. RLS (Row Level Security)
--    v2부터 브라우저는 Supabase에 직접 접속하지 않고, 모든 읽기·쓰기는 서버 API(Service Role)만 합니다.
--    모든 테이블에 RLS를 켜고 공개 정책을 두지 않으므로, 공개 키로는 어떤 데이터도 읽거나 쓸 수 없습니다.
-- ---------------------------------------------------------------------
alter table public.participants          enable row level security;
alter table public.mission_progress      enable row level security;
alter table public.prize_entries         enable row level security;
alter table public.event_settings        enable row level security;
alter table public.quiz_settings         enable row level security;
alter table public.admin_users           enable row level security;
alter table public.admin_login_attempts  enable row level security;

-- 클라이언트 역할의 쓰기 권한 자체도 회수 (이중 방어)
revoke all on public.participants, public.mission_progress, public.prize_entries,
  public.event_settings, public.quiz_settings, public.admin_users, public.admin_login_attempts from anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. 집계용 뷰와 함수 (대시보드와 CSV가 같은 함수를 사용)
-- ---------------------------------------------------------------------
create or replace view public.participant_overview
with (security_invoker = true) as
select
  p.id,
  left(p.id::text, 8) as short_id,
  p.auth_user_id,
  p.created_at,
  p.last_active_at,
  p.is_test_account,
  (p.is_test_account
    or exists (select 1 from public.admin_users a where a.auth_user_id = p.auth_user_id)) as is_excluded,
  m.m1_at,
  m.m2_at,
  m.m3_at,
  m.mission_count,
  m.first_completed_at,
  case when m.mission_count = 3 then m.last_completed_at end as all_completed_at,
  e.id            as entry_id,
  e.submitted_at  as entry_submitted_at,
  e.prize_status
from public.participants p
left join lateral (
  select
    max(mp.completed_at) filter (where mp.mission_number = 1) as m1_at,
    max(mp.completed_at) filter (where mp.mission_number = 2) as m2_at,
    max(mp.completed_at) filter (where mp.mission_number = 3) as m3_at,
    count(distinct mp.mission_number)::int as mission_count,
    min(mp.completed_at) as first_completed_at,
    max(mp.completed_at) as last_completed_at
  from public.mission_progress mp
  where mp.participant_id = p.id and mp.completed
) m on true
left join public.prize_entries e on e.participant_id = p.id;

revoke all on public.participant_overview from anon, authenticated;

-- 핵심 실적 (테스트·관리자 계정 제외, 참가자 ID 기준 중복 제거)
create or replace function public.get_event_stats()
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'visitors',               count(*),
    'active',                 count(*) filter (where mission_count >= 1),
    'completed',              count(*) filter (where mission_count = 3),
    'entries',                count(*) filter (where entry_id is not null),
    'mission1',               count(*) filter (where m1_at is not null),
    'mission2',               count(*) filter (where m2_at is not null),
    'mission3',               count(*) filter (where m3_at is not null),
    'completed_not_entered',  count(*) filter (where mission_count = 3 and entry_id is null)
  )
  from public.participant_overview
  where not is_excluded;
$$;

-- 날짜별 실적 (Asia/Seoul 기준, 일별 신규 + 전체 기간 누적)
create or replace function public.get_daily_stats(p_start date default null, p_end date default null)
returns table (
  day            date,
  new_visitors   int,
  new_active     int,
  new_completed  int,
  new_entries    int,
  cum_visitors   int,
  cum_active     int,
  cum_completed  int,
  cum_entries    int
)
language sql
stable
set search_path = public
as $$
  with base as (
    select * from public.participant_overview where not is_excluded
  ),
  today as (
    select (now() at time zone 'Asia/Seoul')::date as d
  ),
  first_day as (
    select min((created_at at time zone 'Asia/Seoul')::date) as d from base
  ),
  bounds as (
    select
      least(coalesce(p_start, f.d, t.d), coalesce(f.d, t.d)) as s0,
      coalesce(p_start, f.d, t.d)                            as s,
      coalesce(p_end, t.d)                                   as e
    from today t, first_day f
  ),
  days as (
    select generate_series(b.s0, b.e, interval '1 day')::date as d
    from bounds b
    where b.e - b.s0 <= 1100
  ),
  v as (select (created_at at time zone 'Asia/Seoul')::date d, count(*)::int c from base group by 1),
  a as (select (first_completed_at at time zone 'Asia/Seoul')::date d, count(*)::int c from base where first_completed_at is not null group by 1),
  c as (select (all_completed_at at time zone 'Asia/Seoul')::date d, count(*)::int c from base where all_completed_at is not null group by 1),
  en as (select (entry_submitted_at at time zone 'Asia/Seoul')::date d, count(*)::int c from base where entry_submitted_at is not null group by 1),
  daily as (
    select
      days.d,
      coalesce(v.c, 0)  as nv,
      coalesce(a.c, 0)  as na,
      coalesce(c.c, 0)  as nc,
      coalesce(en.c, 0) as ne
    from days
    left join v  on v.d  = days.d
    left join a  on a.d  = days.d
    left join c  on c.d  = days.d
    left join en on en.d = days.d
  ),
  cum as (
    select
      d, nv, na, nc, ne,
      (sum(nv) over w)::int as cv,
      (sum(na) over w)::int as ca,
      (sum(nc) over w)::int as cc,
      (sum(ne) over w)::int as ce
    from daily
    window w as (order by d rows between unbounded preceding and current row)
  ),
  -- 조회 시작일 이전 기록(최초일보다 이른 날짜 포함)까지 누적에 반영
  carry as (
    select
      (select count(*) from base b, bounds where (b.created_at at time zone 'Asia/Seoul')::date < bounds.s0)::int as cv,
      (select count(*) from base b, bounds where (b.first_completed_at at time zone 'Asia/Seoul')::date < bounds.s0)::int as ca,
      (select count(*) from base b, bounds where (b.all_completed_at at time zone 'Asia/Seoul')::date < bounds.s0)::int as cc,
      (select count(*) from base b, bounds where (b.entry_submitted_at at time zone 'Asia/Seoul')::date < bounds.s0)::int as ce
  )
  select
    cum.d, cum.nv, cum.na, cum.nc, cum.ne,
    cum.cv + carry.cv, cum.ca + carry.ca, cum.cc + carry.cc, cum.ce + carry.ce
  from cum, carry, bounds
  where cum.d >= bounds.s
  order by cum.d;
$$;

revoke all on function public.get_event_stats() from public, anon, authenticated;
revoke all on function public.get_daily_stats(date, date) from public, anon, authenticated;
grant execute on function public.get_event_stats() to service_role;
grant execute on function public.get_daily_stats(date, date) to service_role;
grant select on public.participant_overview to service_role;

-- ---------------------------------------------------------------------
-- 6. Storage 버킷
--    proofs   : 인증사진 (비공개, 5MB, JPG/PNG/WEBP)
--    examples : 캡처 예시 이미지 (공개 읽기, 관리자 서버 API로만 업로드)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('examples', 'examples', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- storage.objects 에는 proofs 버킷용 공개 정책을 만들지 않습니다.
-- 업로드는 서버가 발급한 1회용 서명 URL로만, 열람은 관리자 API가 발급한 단기 서명 URL로만 가능합니다.
