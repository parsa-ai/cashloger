-- Box prices change all the time (gold, dollar, …), so a box no longer has one fixed price.
-- Every buy/sell is a box_entries row with the price per unit on that day; the box's amount and
-- cost come from its entries. boxes.unit is now a unit id from the app's list (gram, mithqal, dollar,
-- cent, …) and only picks how the amount is shown: amounts are stored in the unit family's base unit
-- (gram for weights, dollar for USD, bitcoin for BTC, …).

create table if not exists public.box_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  box_id      uuid not null references public.boxes (id) on delete cascade,
  kind        text not null check (kind in ('buy', 'sell')),
  amount      numeric not null check (amount > 0),
  -- price of one base unit in toman at the time; null for sells entered without a price
  price       numeric check (price is null or price > 0),
  occurred_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

create index if not exists box_entries_user_id_idx on public.box_entries (user_id);
create index if not exists box_entries_box_id_idx on public.box_entries (box_id);

alter table public.box_entries enable row level security;

drop policy if exists "box_entries: own rows" on public.box_entries;
create policy "box_entries: own rows" on public.box_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.boxes b where b.id = box_id and b.user_id = (select auth.uid()))
  );

revoke all on public.box_entries from anon;
grant select, insert, update, delete on public.box_entries to authenticated;

-- What a box already held becomes its first buy, at its old price if it had one.
-- The column checks keep this re-runnable after the old columns are dropped.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'boxes' and column_name = 'amount'
  ) then
    insert into public.box_entries (user_id, box_id, kind, amount, price, occurred_at)
    select user_id, id, 'buy', amount, price, created_at from public.boxes where amount > 0;

    alter table public.boxes drop column amount;
    alter table public.boxes drop column price;
  end if;
end $$;

-- Free-text units become unit ids
update public.boxes set unit = case btrim(unit)
  when 'گرم' then 'gram'
  when 'مثقال' then 'mithqal'
  when 'سوت' then 'sot'
  when 'دلار' then 'dollar'
  when 'سنت' then 'cent'
  when 'یورو' then 'euro'
  when 'پوند' then 'pound'
  when 'تتر' then 'usdt'
  when 'بیت‌کوین' then 'btc'
  when 'سکه' then 'coin'
  else unit
end;
