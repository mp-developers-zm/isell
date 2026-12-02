-- iSell shop: one-time setup so the products table accepts the new
-- Printers and Toner & ink categories (needed for admin → Products → "Add 16 products").
-- Run once in Supabase (iSell shop project): Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again.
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
