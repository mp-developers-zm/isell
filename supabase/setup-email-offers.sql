-- iSell shop: offer emails to customers who said yes (12 Dec 2026).
-- Lets the shop owner write one email in admin → Campaigns → Email and send it to every customer who ticked
-- "Send me iSell offers by email", from support@isellzm.com, through Brevo's free plan (300 emails a day).
--
-- How it stays safe:
--   * Only customers who ticked the email box get offer emails. Ticking "offers on WhatsApp" is NOT enough.
--   * Every email carries an unsubscribe link (isellzm.com/?unsubscribe=...) that works without signing in.
--   * The Brevo key lives in Supabase Vault (secret name: brevo_api_key). It never reaches a browser and is not
--     in this file. Only the functions below read it, inside the database.
--   * Only the owner (public.admins role 'owner') can send. Staff can see the page and the history.
--   * At most 280 emails in any 24 hours (Brevo's free limit is 300; the rest is a safety margin). A bigger list
--     is sent in parts: the owner presses "Send the next part" the next day.
--   * Nobody reads or writes these tables directly; the functions are the only way in.
--
-- Run once in Supabase (iSell shop project, isell-website): Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again. Then add the Brevo key: Dashboard → Integrations → Vault → Add new secret,
-- name brevo_api_key, value = the key from Brevo. Until the key is added, nothing is sent.
--
-- Undo (removes everything this file adds; opt-ins are lost):
--   drop function if exists public.email_offers_get(), public.email_offers_set(boolean, text), public.email_unsubscribe(uuid),
--     public.email_admin_status(), public.email_send(text, text, text, boolean), public.email_send_more(bigint),
--     public.email_refresh_results(), private.email_is_owner(), private.email_wrap(text, text, text),
--     private.email_dispatch(bigint);
--   drop table if exists public.email_batches, public.email_sends, public.email_campaigns, public.email_optins;

create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 1. Who said yes to offer emails --------------------------------------------------------------------------
create table if not exists public.email_optins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  opted_in    boolean not null default false,
  source      text,                                   -- 'signup' or 'account'
  opted_at    timestamptz,
  unsub_at    timestamptz,
  unsub_token uuid not null default gen_random_uuid() unique
);

-- 2. Each email written in admin -----------------------------------------------------------------------------
create table if not exists public.email_campaigns (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  by_user    uuid,
  by_name    text,
  subject    text not null,
  preheader  text,
  body_html  text not null,
  is_test    boolean not null default false
);

-- 3. One row per person per email (queued → sent, or skipped if they unsubscribed before their turn) -----------
create table if not exists public.email_sends (
  id          bigint generated always as identity primary key,
  campaign_id bigint not null references public.email_campaigns (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete cascade,
  email       text not null,
  first_name  text not null default 'there',
  token       uuid,
  status      text not null default 'queued' check (status in ('queued','sent','skipped','failed')),
  sent_at     timestamptz,
  batch_id    bigint,
  unique (campaign_id, email)
);
create index if not exists email_sends_sent_at on public.email_sends (sent_at) where status in ('sent','failed');
create index if not exists email_sends_queue on public.email_sends (campaign_id) where status = 'queued';

-- 4. Each call to Brevo and what Brevo answered ----------------------------------------------------------------
create table if not exists public.email_batches (
  id          bigint generated always as identity primary key,
  campaign_id bigint not null references public.email_campaigns (id) on delete cascade,
  request_id  bigint,
  recipients  integer not null,
  at          timestamptz not null default now(),
  status_code integer,
  result      text                                    -- 'accepted', 'failed: ...', 'no answer: ...'
);

-- Locked: no direct access at all. Browsers only use the functions below.
alter table public.email_optins    enable row level security;
alter table public.email_campaigns enable row level security;
alter table public.email_sends     enable row level security;
alter table public.email_batches   enable row level security;
revoke all on public.email_optins, public.email_campaigns, public.email_sends, public.email_batches from public, anon, authenticated;

-- Helpers ------------------------------------------------------------------------------------------------------
create or replace function private.email_is_owner()
returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from public.admins a where a.user_id = (select auth.uid()) and a.role = 'owner') $$;
revoke all on function private.email_is_owner() from public, anon, authenticated;

-- The email around the owner's message. The unsubscribe link and the footer are always added here, so they can't
-- be left out. {{params.*}} are filled in by Brevo for each person. Braces typed by staff are broken up so Brevo
-- doesn't read them as template code.
create or replace function private.email_wrap(p_subject text, p_preheader text, p_body text)
returns text language sql immutable set search_path to ''
as $$
select '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  || '<title>' || replace(replace(replace(p_subject, '&', '&amp;'), '<', '&lt;'), '{', '&#123;') || '</title></head>'
  || '<body style="margin:0;padding:0;background:#f4f2fa;font-family:Helvetica,Arial,sans-serif;color:#1d1b24">'
  || '<div style="display:none;max-height:0;overflow:hidden;opacity:0">'
  || replace(replace(replace(coalesce(p_preheader, ''), '&', '&amp;'), '<', '&lt;'), '{', '&#123;') || '</div>'
  || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fa"><tr><td align="center" style="padding:24px 12px">'
  || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">'
  || '<tr><td style="background:#5B2E9E;padding:22px 28px"><a href="https://isellzm.com/" style="color:#ffffff;text-decoration:none;font-size:26px;font-weight:700;letter-spacing:-.5px">iSell</a></td></tr>'
  || '<tr><td style="padding:28px 28px 8px;font-size:16px;line-height:1.55">'
  || '<p style="margin:0 0 14px">Hi {{params.first}},</p>'
  || replace(replace(p_body, '{', '&#123;'), '}', '&#125;')
  || '</td></tr>'
  || '<tr><td style="padding:8px 28px 28px"><a href="https://isellzm.com/" style="display:inline-block;background:#5B2E9E;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">Shop at isellzm.com</a></td></tr>'
  || '<tr><td style="padding:18px 28px;background:#faf9fd;font-size:12px;line-height:1.5;color:#6b6878">'
  || 'You are getting this because you ticked “Send me iSell offers by email” on isellzm.com. '
  || '<a href="{{params.unsub}}" style="color:#5B2E9E">Unsubscribe</a> and we won’t send you offer emails again.<br>'
  || 'iSell Innovations Limited · Rotana Mall, Shop 3, Chachacha Road, Lusaka, Zambia · +260 978 088 880 · support@isellzm.com'
  || '</td></tr></table></td></tr></table></body></html>'
$$;
revoke all on function private.email_wrap(text, text, text) from public, anon, authenticated;

-- Sends as many queued emails of one campaign as today's allowance lets. Returns how many were handed to Brevo.
create or replace function private.email_dispatch(p_campaign bigint)
returns integer language plpgsql security definer set search_path to ''
as $$
declare
  c        public.email_campaigns;
  v_key    text;
  v_left   integer;
  v_html   text;
  v_text   text;
  v_batch  bigint;
  v_req    bigint;
  v_ids    bigint[];
  v_vers   jsonb;
  v_total  integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('isell_offer_emails'));   -- one sender at a time, so the count stays right
  select * into c from public.email_campaigns where id = p_campaign;
  if not found then raise exception 'That email was not found.'; end if;

  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  if coalesce(v_key, '') = '' then raise exception 'Brevo is not connected yet. Add the Brevo key in Supabase Vault as brevo_api_key.'; end if;

  -- people who unsubscribed after the email was queued are skipped
  update public.email_sends s set status = 'skipped'
   where s.campaign_id = p_campaign and s.status = 'queued' and not c.is_test
     and not exists (select 1 from public.email_optins o where o.user_id = s.user_id and o.opted_in);

  select 280 - count(*) into v_left from public.email_sends where status in ('sent','failed') and sent_at > now() - interval '24 hours';
  if v_left <= 0 then return 0; end if;

  v_html := private.email_wrap(c.subject, c.preheader, c.body_html);
  v_text := 'Hi {{params.first}},' || chr(10) || chr(10)
         || regexp_replace(regexp_replace(replace(replace(c.body_html, '{', '('), '}', ')'), '<(br|/p|/li|/h[1-6])[^>]*>', chr(10), 'gi'), '<[^>]+>', '', 'g')
         || chr(10) || chr(10) || 'Shop: https://isellzm.com/' || chr(10)
         || 'Unsubscribe: {{params.unsub}}' || chr(10) || 'iSell Innovations Limited, Rotana Mall, Shop 3, Chachacha Road, Lusaka, Zambia';

  -- up to 100 people per call to Brevo (Brevo allows 1,000)
  loop
    select array_agg(id), jsonb_agg(jsonb_build_object(
             'to', jsonb_build_array(jsonb_build_object('email', email)),
             'params', jsonb_build_object('first', first_name,
                        'unsub', 'https://isellzm.com/?unsubscribe=' || coalesce(token::text, 'test'))))
      into v_ids, v_vers
      from (select id, email, first_name, token from public.email_sends
             where campaign_id = p_campaign and status = 'queued' order by id limit least(100, v_left)) q;
    exit when v_ids is null;

    insert into public.email_batches (campaign_id, recipients) values (p_campaign, cardinality(v_ids)) returning id into v_batch;
    select net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      body := jsonb_build_object(
        'sender', jsonb_build_object('email', 'support@isellzm.com', 'name', 'iSell'),
        'replyTo', jsonb_build_object('email', 'support@isellzm.com', 'name', 'iSell'),
        'subject', replace(c.subject, '{', '('),
        'htmlContent', v_html,
        'textContent', v_text,
        'tags', jsonb_build_array(case when c.is_test then 'isell-offers-test' else 'isell-offers' end),
        'messageVersions', v_vers),
      headers := jsonb_build_object('api-key', v_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
      timeout_milliseconds := 20000) into v_req;
    update public.email_batches set request_id = v_req where id = v_batch;
    update public.email_sends set status = 'sent', sent_at = now(), batch_id = v_batch where id = any (v_ids);

    v_total := v_total + cardinality(v_ids);
    v_left := v_left - cardinality(v_ids);
    exit when v_left <= 0;
  end loop;

  -- keep addresses no longer than needed: send records older than 180 days are removed
  delete from public.email_sends where sent_at < now() - interval '180 days';
  return v_total;
end $$;
revoke all on function private.email_dispatch(bigint) from public, anon, authenticated;

-- Shop page: the signed-in customer's own choice ---------------------------------------------------------------
create or replace function public.email_offers_get()
returns boolean language sql stable security definer set search_path to ''
as $$ select coalesce((select opted_in from public.email_optins where user_id = (select auth.uid())), false) $$;
revoke all on function public.email_offers_get() from public, anon;
grant execute on function public.email_offers_get() to authenticated;

create or replace function public.email_offers_set(p_on boolean, p_source text default 'account')
returns boolean language plpgsql security definer set search_path to ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  insert into public.email_optins as o (user_id, opted_in, source, opted_at, unsub_at)
  values (v_uid, coalesce(p_on, false), case when p_source = 'signup' then 'signup' else 'account' end,
          case when p_on then now() end, case when not p_on then now() end)
  on conflict (user_id) do update set
    opted_in = excluded.opted_in,
    source   = case when excluded.opted_in and not o.opted_in then excluded.source else o.source end,
    opted_at = case when excluded.opted_in and not o.opted_in then now() else o.opted_at end,
    unsub_at = case when not excluded.opted_in and o.opted_in then now() else o.unsub_at end;
  return coalesce(p_on, false);
end $$;
revoke all on function public.email_offers_set(boolean, text) from public, anon;
grant execute on function public.email_offers_set(boolean, text) to authenticated;

-- Unsubscribe link in every email: works for anyone holding the link, no sign-in. The token is random and
-- belongs to one person, so it can't be guessed. Answers true if the token was found.
create or replace function public.email_unsubscribe(p_token uuid)
returns boolean language plpgsql security definer set search_path to ''
as $$
declare v_uid uuid;
begin
  update public.email_optins set opted_in = false, unsub_at = coalesce(unsub_at, now())
   where unsub_token = p_token
   returning user_id into v_uid;
  if v_uid is null then return false; end if;
  update public.email_sends set status = 'skipped' where user_id = v_uid and status = 'queued';
  return true;
end $$;
revoke all on function public.email_unsubscribe(uuid) from public;
grant execute on function public.email_unsubscribe(uuid) to anon, authenticated;

-- Admin page -------------------------------------------------------------------------------------------------
-- Everything the Email page shows. Staff can look; only the owner can send.
create or replace function public.email_admin_status()
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare v jsonb;
begin
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid())) then raise exception 'Staff only.'; end if;
  select jsonb_build_object(
    'key_added', exists (select 1 from vault.decrypted_secrets where name = 'brevo_api_key' and coalesce(decrypted_secret, '') <> ''),
    'is_owner',  private.email_is_owner(),
    'audience',  (select count(*) from public.email_optins o join auth.users u on u.id = o.user_id
                   where o.opted_in and u.email is not null and u.email_confirmed_at is not null),
    'unsubscribed', (select count(*) from public.email_optins where not opted_in and opted_at is not null),
    'sent_24h',  (select count(*) from public.email_sends where status in ('sent','failed') and sent_at > now() - interval '24 hours'),
    'limit_24h', 280,
    'campaigns', coalesce((select jsonb_agg(x order by x.at desc) from (
        select c.id, c.at, c.subject, c.by_name, c.is_test,
               count(s.*) filter (where s.status = 'sent')    as sent,
               count(s.*) filter (where s.status = 'queued')  as queued,
               count(s.*) filter (where s.status = 'skipped') as skipped,
               count(s.*) filter (where s.status = 'failed')  as failed,
               (select string_agg(distinct b.result, '; ') from public.email_batches b
                 where b.campaign_id = c.id and b.result is not null and b.result <> 'accepted') as problems,
               (select count(*) from public.email_batches b where b.campaign_id = c.id and b.result is null) as waiting
          from public.email_campaigns c left join public.email_sends s on s.campaign_id = c.id
         group by c.id order by c.at desc limit 40) x), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.email_admin_status() from public, anon;
grant execute on function public.email_admin_status() to authenticated;

-- Owner sends an email. p_test true sends it only to the owner's own sign-in email (counts toward the allowance).
create or replace function public.email_send(p_subject text, p_preheader text, p_body_html text, p_test boolean default true)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_name  text;
  v_email text;
  v_id    bigint;
  v_n     integer;
  v_sent  integer;
begin
  if not private.email_is_owner() then raise exception 'Only the shop owner can send emails.'; end if;
  p_subject := trim(coalesce(p_subject, '')); p_preheader := left(trim(coalesce(p_preheader, '')), 150);
  if char_length(p_subject) < 3 or char_length(p_subject) > 120 then raise exception 'Write a subject of 3 to 120 characters.'; end if;
  if char_length(coalesce(p_body_html, '')) < 10 or char_length(p_body_html) > 60000 then raise exception 'The message is empty or too long.'; end if;
  if p_body_html ~* '<\s*(script|iframe|object|embed|form)' then raise exception 'The message has content emails can''t carry.'; end if;
  -- a second press within a minute doesn't send the same email twice
  if not p_test and exists (select 1 from public.email_campaigns where not is_test and subject = p_subject and at > now() - interval '1 minute') then
    raise exception 'This email was just sent. Check the list below.';
  end if;

  select a.name into v_name from public.admins a where a.user_id = v_uid;
  insert into public.email_campaigns (by_user, by_name, subject, preheader, body_html, is_test)
  values (v_uid, v_name, p_subject, nullif(p_preheader, ''), p_body_html, coalesce(p_test, true)) returning id into v_id;

  if coalesce(p_test, true) then
    select email into v_email from auth.users where id = v_uid;
    if v_email is null then raise exception 'Your staff account has no email address.'; end if;
    insert into public.email_sends (campaign_id, user_id, email, first_name, token)
    values (v_id, v_uid, lower(v_email), coalesce(nullif(split_part(trim(coalesce(v_name, '')), ' ', 1), ''), 'there'), null);
  else
    insert into public.email_sends (campaign_id, user_id, email, first_name, token)
    select v_id, o.user_id, lower(u.email),
           coalesce(nullif(regexp_replace(split_part(trim(coalesce(m.name, '')), ' ', 1), '[^[:alpha:]''-]', '', 'g'), ''), 'there'),
           o.unsub_token
      from public.email_optins o
      join auth.users u on u.id = o.user_id
      left join public.members m on m.user_id = o.user_id
     where o.opted_in and u.email is not null and u.email_confirmed_at is not null
    on conflict (campaign_id, email) do nothing;
  end if;

  select count(*) into v_n from public.email_sends where campaign_id = v_id;
  if v_n = 0 then
    delete from public.email_campaigns where id = v_id;
    raise exception 'Nobody has said yes to offer emails yet.';
  end if;
  v_sent := private.email_dispatch(v_id);
  return jsonb_build_object('id', v_id, 'recipients', v_n, 'sent_now', v_sent, 'waiting', v_n - v_sent);
end $$;
revoke all on function public.email_send(text, text, text, boolean) from public, anon;
grant execute on function public.email_send(text, text, text, boolean) to authenticated;

-- Owner sends the next part of a big email once the 24-hour allowance has room again.
create or replace function public.email_send_more(p_campaign bigint)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_sent integer; v_left integer;
begin
  if not private.email_is_owner() then raise exception 'Only the shop owner can send emails.'; end if;
  v_sent := private.email_dispatch(p_campaign);
  select count(*) into v_left from public.email_sends where campaign_id = p_campaign and status = 'queued';
  return jsonb_build_object('sent_now', v_sent, 'waiting', v_left);
end $$;
revoke all on function public.email_send_more(bigint) from public, anon;
grant execute on function public.email_send_more(bigint) to authenticated;

-- Reads Brevo's answers (they arrive a few seconds after sending). If Brevo turned a part down, for example
-- because the sender isn't verified yet, those people go back in the queue so they can be sent again.
-- If Brevo didn't answer in time we can't know whether it sent, so those people are NOT re-queued.
create or replace function public.email_refresh_results()
returns integer language plpgsql security definer set search_path to ''
as $$
declare r record; n integer := 0;
begin
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid())) then raise exception 'Staff only.'; end if;
  for r in select b.id, b.at, h.status_code, h.timed_out, h.error_msg, left(h.content, 200) as content, (h.id is not null) as answered
             from public.email_batches b left join net._http_response h on h.id = b.request_id
            where b.result is null loop
    if r.answered and r.status_code between 200 and 299 then
      update public.email_batches set status_code = r.status_code, result = 'accepted' where id = r.id;
    elsif r.answered and r.status_code is not null and not coalesce(r.timed_out, false) then
      update public.email_batches set status_code = r.status_code, result = 'failed: ' || coalesce(r.content, 'HTTP ' || r.status_code) where id = r.id;
      update public.email_sends set status = 'queued', sent_at = null, batch_id = null where batch_id = r.id;
    elsif r.answered or r.at < now() - interval '6 hours' then
      update public.email_batches set result = 'no answer: ' || coalesce(r.error_msg, 'Brevo did not reply in time; check Brevo → Transactional → Logs') where id = r.id;
      update public.email_sends set status = 'failed' where batch_id = r.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.email_refresh_results() from public, anon;
grant execute on function public.email_refresh_results() to authenticated;
