-- 방문수 집계 (홈페이지 / 광고 랜딩페이지 분리)
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 안전합니다.
-- 개인정보(이름·연락처·IP·기기 식별값)는 저장하지 않습니다. 페이지 이름, 광고 유입 여부, 유입 매체만 남깁니다.

create table if not exists public.page_visits (
  id bigint generated always as identity primary key,
  visited_at timestamptz not null default now(),
  page text not null,
  channel text not null check (channel in ('homepage', 'landing')),
  is_ad boolean not null default false,
  source text
);
create index if not exists page_visits_visited_at_idx on public.page_visits (visited_at);

alter table public.page_visits enable row level security;
revoke all on public.page_visits from anon, authenticated;
grant select on public.page_visits to authenticated;

drop policy if exists page_visits_admin_read on public.page_visits;
create policy page_visits_admin_read on public.page_visits
  for select to authenticated using ((select public.is_cleaning_admin()));

-- 방문 기록: 홈페이지 방문자(로그인 없음)가 호출합니다. 정해진 페이지 이름만 받습니다.
create or replace function public.record_page_visit(p_page text, p_is_ad boolean default false, p_source text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_page is null or p_page not in ('home', 'homecare', 'business', 'appliance', 'privacy', 'lp_movein') then
    return;
  end if;
  insert into public.page_visits (page, channel, is_ad, source)
  values (
    p_page,
    case when p_page like 'lp\_%' then 'landing' else 'homepage' end,
    coalesce(p_is_ad, false),
    nullif(left(regexp_replace(coalesce(p_source, ''), '[^0-9A-Za-z가-힣_.-]', '', 'g'), 40), '')
  );
end;
$$;
revoke all on function public.record_page_visit(text, boolean, text) from public;
grant execute on function public.record_page_visit(text, boolean, text) to anon, authenticated;

-- 관리자용 요약: 기간 안의 방문수를 경로·페이지별로 합산합니다.
create or replace function public.page_visit_summary(p_days int default 30)
returns table (channel text, page text, visits bigint, ad_visits bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_cleaning_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select v.channel, v.page, count(*)::bigint, count(*) filter (where v.is_ad)::bigint
    from public.page_visits v
    where v.visited_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 366)))
    group by v.channel, v.page;
end;
$$;
revoke all on function public.page_visit_summary(int) from public;
grant execute on function public.page_visit_summary(int) to authenticated;

-- API가 새 표와 함수를 바로 알아보도록 새로고침합니다.
notify pgrst, 'reload schema';
