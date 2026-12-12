-- iSell shop: limits on the public forms (prepared 12 Dec 2026, NOT run yet).
-- Why: the database still accepts orders, messages and offers sign-ups from anyone with the website's public key,
-- limited only per phone number, so a bot that keeps changing numbers can flood them (security check of 10 Dec 2026).
-- The current website no longer writes to these tables (checkout goes to WhatsApp), so real customers should never
-- meet these limits. Staff (public.is_admin()) are never limited.
-- What it adds:
--   * per connection: at most 6 orders, 6 messages and 4 offers sign-ups an hour
--   * for the whole shop: at most 60 orders, 60 messages and 120 offers sign-ups an hour
--   * length limits on message and sign-up text
-- Connections are stored only as a one-way fingerprint (md5) and deleted after a day. No names or numbers are kept.
-- Run once in Supabase (iSell shop project, isell-website): SQL Editor -> New query -> paste -> Run. Safe to run again.
-- Undo: drop trigger orders_flood_guard on public.orders; drop trigger messages_flood_guard on public.messages;
--       drop trigger subscribers_flood_guard on public.subscribers;

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.form_hits (
  bucket text not null,
  who    text not null,
  at     timestamptz not null default now()
);
create index if not exists form_hits_lookup on private.form_hits (bucket, who, at desc);
alter table private.form_hits enable row level security;
revoke all on private.form_hits from public, anon, authenticated;

create or replace function private.flood_guard() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare
  v_hdr json := nullif(current_setting('request.headers', true), '')::json;
  v_ip  text := trim(split_part(coalesce(v_hdr->>'cf-connecting-ip', v_hdr->>'x-forwarded-for', ''), ',', 1));
  v_who text := md5(coalesce(nullif(v_ip, ''), 'unknown') || ':' || tg_table_name);
  v_mine int := 6; v_all int := 60; n int;
begin
  if (select public.is_admin()) then return new; end if;
  if tg_table_name = 'subscribers' then v_mine := 4; v_all := 120; end if;

  select count(*) into n from private.form_hits h
   where h.bucket = tg_table_name and h.who = v_who and h.at > now() - interval '1 hour';
  if n >= v_mine then
    raise exception 'You have sent a lot of requests from this connection. Please WhatsApp iSell or try again in an hour.';
  end if;

  select count(*) into n from private.form_hits h
   where h.bucket = tg_table_name and h.at > now() - interval '1 hour';
  if n >= v_all then
    raise exception 'We are getting a lot of requests right now. Please WhatsApp iSell or try again in a little while.';
  end if;

  insert into private.form_hits (bucket, who) values (tg_table_name, v_who);
  delete from private.form_hits where at < now() - interval '1 day';
  return new;
end $fn$;
revoke all on function private.flood_guard() from public, anon, authenticated;

drop trigger if exists orders_flood_guard on public.orders;
create trigger orders_flood_guard before insert on public.orders for each row execute function private.flood_guard();
drop trigger if exists messages_flood_guard on public.messages;
create trigger messages_flood_guard before insert on public.messages for each row execute function private.flood_guard();
drop trigger if exists subscribers_flood_guard on public.subscribers;
create trigger subscribers_flood_guard before insert on public.subscribers for each row execute function private.flood_guard();

-- length limits (NOT VALID: old rows are left alone, new rows are checked)
alter table public.messages drop constraint if exists messages_size_limits;
alter table public.messages add constraint messages_size_limits
  check (char_length(coalesce(body, '')) <= 2000 and char_length(coalesce(name, '')) <= 80 and char_length(coalesce(phone, '')) <= 25) not valid;
alter table public.subscribers drop constraint if exists subscribers_size_limits;
alter table public.subscribers add constraint subscribers_size_limits
  check (char_length(coalesce(name, '')) <= 80) not valid;

commit;

-- Check afterwards (should list the 3 triggers):
-- select tgname, tgrelid::regclass from pg_trigger where tgname like '%flood_guard';
