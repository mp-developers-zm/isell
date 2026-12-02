-- iSell: one-time setup for (1) the new Printers and Toner & ink categories and
-- (2) the "Request a quote" form for IT services.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again: every step checks what already exists.

-- 1. Products: allow the new categories --------------------------------------
-- Removes any old category rule on products and puts back one that includes
-- 'printers' and 'toner'.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.products'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.products drop constraint %I', c);
  end loop;
end $$;
alter table public.products add constraint products_category_check
  check (category in ('phones','computers','printers','toner','gaming','audio','cameras','accessories')) not valid;

-- 2. Quote requests -----------------------------------------------------------
create table if not exists public.quote_requests (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  service      text not null check (char_length(service) between 2 and 120),
  name         text not null check (char_length(name) between 2 and 60),
  organisation text check (char_length(organisation) <= 80),
  phone        text not null check (char_length(phone) between 9 and 20),
  email        text check (char_length(email) <= 80),
  timing       text check (char_length(timing) <= 40),
  details      text not null check (char_length(details) between 5 and 800),
  status       text not null default 'new' check (status in ('new','quoted','won','lost')),
  amount       numeric(12,2) check (amount >= 0),
  note         text check (char_length(note) <= 500),
  handled_by   text,
  handled_at   timestamptz
);
create index if not exists quote_requests_at_idx on public.quote_requests (at desc);

-- Row Level Security: the public can't read or write the table directly.
-- Only signed-in staff (people on the admins list) can read and update it.
alter table public.quote_requests enable row level security;
revoke all on public.quote_requests from anon, authenticated;
grant select, update on public.quote_requests to authenticated;

drop policy if exists "staff read quote requests" on public.quote_requests;
create policy "staff read quote requests" on public.quote_requests
  for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "staff update quote requests" on public.quote_requests;
create policy "staff update quote requests" on public.quote_requests
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- The website adds a request only through this function. It checks the form
-- and limits floods: 3 requests per phone number per hour, 30 per minute overall.
create or replace function public.request_quote(
  p_service text, p_name text, p_org text, p_phone text,
  p_email text, p_timing text, p_details text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare d text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if char_length(trim(coalesce(p_service, ''))) < 2
     or char_length(trim(coalesce(p_name, ''))) < 2
     or char_length(d) not between 9 and 15
     or char_length(trim(coalesce(p_details, ''))) < 5 then
    raise exception 'Please complete the quote form.';
  end if;
  if (select count(*) from public.quote_requests
      where at > now() - interval '1 hour'
        and regexp_replace(phone, '\D', '', 'g') = d) >= 3 then
    raise exception 'Too many requests from this number. Please try again later.';
  end if;
  if (select count(*) from public.quote_requests where at > now() - interval '1 minute') >= 30 then
    raise exception 'We are busy. Please try again in a minute.';
  end if;
  insert into public.quote_requests (service, name, organisation, phone, email, timing, details)
  values (left(trim(p_service), 120),
          left(trim(p_name), 60),
          nullif(left(trim(coalesce(p_org, '')), 80), ''),
          left(trim(p_phone), 20),
          nullif(lower(left(trim(coalesce(p_email, '')), 80)), ''),
          nullif(left(trim(coalesce(p_timing, '')), 40), ''),
          left(trim(p_details), 800));
end $$;

revoke all on function public.request_quote(text, text, text, text, text, text, text) from public;
grant execute on function public.request_quote(text, text, text, text, text, text, text) to anon, authenticated;
