-- Boxes: holdings kept in a unit other than toman (grams of gold, dollars, pounds, bitcoin, tether, …).
-- amount is in the box's own unit; price is the optional price of one unit in toman, used to value the box.
-- Goals can count part of a box toward their target: goals.holdings is [{ box_id, amount }].

create table if not exists public.boxes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label      text not null check (char_length(btrim(label)) between 1 and 40),
  unit       text not null check (char_length(btrim(unit)) between 1 and 20),
  amount     numeric not null default 0 check (amount >= 0),
  price      numeric check (price is null or price > 0),
  color      text not null check (color ~ '^oklch\([0-9. ]{5,30}\)$'),
  created_at timestamptz not null default now()
);

create index if not exists boxes_user_id_idx on public.boxes (user_id);

alter table public.boxes enable row level security;

drop policy if exists "boxes: own rows" on public.boxes;
create policy "boxes: own rows" on public.boxes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.boxes from anon;
grant select, insert, update, delete on public.boxes to authenticated;

alter table public.goals
  add column if not exists holdings jsonb not null default '[]'::jsonb;

alter table public.goals drop constraint if exists goals_holdings_array_check;
alter table public.goals
  add constraint goals_holdings_array_check check (jsonb_typeof(holdings) = 'array');
