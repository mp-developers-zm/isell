-- iSell shop: website problem reports (10 Dec 2026).
-- Errors on visitors' phones, slow loads and admin problems are written here by the website, so staff can see
-- them in admin → Settings → "Website problems" instead of hearing about them from a customer.
-- What is stored: the error text, the page (#/shop etc.), the browser/device string. No names, numbers or carts.
-- Run once in Supabase (iSell shop project): Dashboard → SQL Editor → New query → paste → Run. Safe to run again.
-- Until this is run, the website and admin work as before and simply don't send reports.

create table if not exists public.site_errors (
  id       bigint generated always as identity primary key,
  first_at timestamptz not null default now(),
  last_at  timestamptz not null default now(),
  hits     integer not null default 1,
  site     text not null,                -- 'shop' or 'admin'
  kind     text not null,                -- error, promise, section, boot, slow, live
  message  text not null,
  place    text,                         -- file:line or the part of the page
  page     text,                         -- e.g. #/shop
  ua       text                          -- browser and device
);
create index if not exists site_errors_last_at on public.site_errors (last_at desc);
create index if not exists site_errors_same on public.site_errors (site, kind, message);

-- Row Level Security: nobody reads or writes the table directly except staff listed in public.admins
alter table public.site_errors enable row level security;
revoke all on public.site_errors from anon, authenticated;
grant select, delete on public.site_errors to authenticated;

create or replace function public.site_errors_is_staff()
returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from public.admins a where a.user_id = (select auth.uid())) $$;
revoke all on function public.site_errors_is_staff() from public, anon;
grant execute on function public.site_errors_is_staff() to authenticated;

drop policy if exists "staff read website problems" on public.site_errors;
create policy "staff read website problems" on public.site_errors
  for select to authenticated using ((select public.site_errors_is_staff()));
drop policy if exists "staff clear website problems" on public.site_errors;
create policy "staff clear website problems" on public.site_errors
  for delete to authenticated using ((select public.site_errors_is_staff()));

-- The only way in for browsers. Limits: texts are cut short, the same problem within a day only adds to its
-- count, at most 200 new rows an hour for the whole site, and reports older than 60 days are removed.
create or replace function public.log_site_error(
  p_site text, p_kind text, p_message text,
  p_where text default null, p_page text default null, p_ua text default null)
returns void language plpgsql security definer set search_path to ''
as $$
declare
  v_site text := case when p_site in ('shop','admin') then p_site else 'shop' end;
  v_kind text := left(coalesce(nullif(trim(p_kind), ''), 'error'), 20);
  v_msg  text := left(coalesce(nullif(trim(p_message), ''), '?'), 300);
  v_id   bigint;
begin
  select id into v_id from public.site_errors
   where site = v_site and kind = v_kind and message = v_msg and last_at > now() - interval '1 day'
   order by last_at desc limit 1;
  if v_id is not null then
    update public.site_errors set hits = least(hits + 1, 1000000), last_at = now(),
           page = left(p_page, 60), ua = left(p_ua, 250)
     where id = v_id;
    return;
  end if;
  if (select count(*) from public.site_errors where first_at > now() - interval '1 hour') >= 200 then
    return;
  end if;
  insert into public.site_errors (site, kind, message, place, page, ua)
  values (v_site, v_kind, v_msg, left(p_where, 200), left(p_page, 60), left(p_ua, 250));
  delete from public.site_errors where last_at < now() - interval '60 days';
end $$;
revoke all on function public.log_site_error(text, text, text, text, text, text) from public;
grant execute on function public.log_site_error(text, text, text, text, text, text) to anon, authenticated;
