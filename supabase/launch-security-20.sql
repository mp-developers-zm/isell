-- iSell: launch-security-20 database fixes (prepared 13 Dec 2026).
-- What it does:
--   1) Limits on the public forms: per connection 6 orders, 6 messages and 4 offer sign-ups an hour;
--      whole shop 60 / 60 / 120 an hour; length limits on messages and sign-ups. Staff are never limited.
--   2) Promo code checks: 20 per connection an hour, 400 for the whole shop (stops code guessing).
--   3) Trigger-only functions can no longer be called from the website (they still run as triggers).
--   4) join_rewards (unused by any page) can no longer be called; it skipped save_profile's phone checks.
-- Connections are stored only as a one-way fingerprint (md5) and deleted after a day.
-- Undo:
--   drop trigger orders_flood_guard on public.orders; drop trigger messages_flood_guard on public.messages;
--   drop trigger subscribers_flood_guard on public.subscribers;
--   alter table public.messages drop constraint messages_size_limits; alter table public.subscribers drop constraint subscribers_size_limits;
--   For check_promo / check_promo_cart: remove the line "perform private.promo_guard();" and change VOLATILE back to STABLE.
--   grant execute on function public.join_rewards(text, text) to authenticated;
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


-- 2) promo code checks: at most 20 per connection an hour, 400 for the whole shop (stops code guessing)
create or replace function private.promo_guard() returns void
language plpgsql security definer set search_path = '' as $fn$
declare
  v_hdr json := nullif(current_setting('request.headers', true), '')::json;
  v_ip  text := trim(split_part(coalesce(v_hdr->>'cf-connecting-ip', v_hdr->>'x-forwarded-for', ''), ',', 1));
  v_who text := md5(coalesce(nullif(v_ip, ''), 'unknown') || ':promo');
  n int;
begin
  if (select public.is_admin()) then return; end if;
  select count(*) into n from private.form_hits h where h.bucket = 'promo' and h.who = v_who and h.at > now() - interval '1 hour';
  if n >= 20 then raise exception 'Too many code checks from this connection. Please try again in an hour or WhatsApp iSell.'; end if;
  select count(*) into n from private.form_hits h where h.bucket = 'promo' and h.at > now() - interval '1 hour';
  if n >= 400 then raise exception 'Code checks are busy right now. Please try again in a little while.'; end if;
  insert into private.form_hits (bucket, who) values ('promo', v_who);
end $fn$;
revoke all on function private.promo_guard() from public, anon, authenticated;

do $do$
declare f text; d text;
begin
  foreach f in array array['public.check_promo(text,integer)', 'public.check_promo_cart(text,jsonb,text)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('promo_guard' in d) = 0 then
      d := replace(d, 'STABLE SECURITY DEFINER', 'VOLATILE SECURITY DEFINER');
      d := regexp_replace(d, E'\nbegin\n', E'\nbegin\n  perform private.promo_guard();\n');
      if position('promo_guard' in d) = 0 then raise exception 'could not add guard to %', f; end if;
      execute d;
    end if;
  end loop;
end $do$;

-- 3) trigger-only functions are not meant to be called from the website: take away the public call right
--    (triggers still run; calling these directly only ever errored)
revoke execute on function public.on_campaign_insert(), public.on_code_change(), public.on_message_update(),
  public.on_order_update(), public.on_product_change(), public.on_settings_change(), public.on_product_qty(),
  public.tx_locked(), public.rls_auto_enable() from public, anon, authenticated;

-- 4) join_rewards is not used by any iSell page and lets a signed-in user put any phone number on their profile
--    (skipping save_profile's checks) and then see that number's points. Take away the call right.
revoke execute on function public.join_rewards(text, text) from public, anon, authenticated;
commit;
