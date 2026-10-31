-- Box buys and sells are real transactions, like goal deposits: a buy is kind 'cost' and a sell is
-- kind 'income' for amount × price, so they move the balance and show up in the transaction list.
-- Each one is linked to its box entry; deleting the entry (or the box) deletes the transaction.

alter table public.transactions
  add column if not exists box_entry_id uuid references public.box_entries (id) on delete cascade;

create unique index if not exists transactions_box_entry_id_idx
  on public.transactions (box_entry_id) where box_entry_id is not null;

alter table public.transactions drop constraint if exists transactions_box_entry_alone_check;
alter table public.transactions
  add constraint transactions_box_entry_alone_check
  check (box_entry_id is null or (category_id is null and goal_id is null));

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own" on public.transactions for insert
  to authenticated with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid()) and c.kind = transactions.kind
      )
    )
    and (
      goal_id is null
      or exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
    )
    and (
      box_entry_id is null
      or exists (select 1 from public.box_entries e where e.id = box_entry_id and e.user_id = (select auth.uid()))
    )
  );

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own" on public.transactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid()) and c.kind = transactions.kind
      )
    )
    and (
      goal_id is null
      or exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
    )
    and (
      box_entry_id is null
      or exists (select 1 from public.box_entries e where e.id = box_entry_id and e.user_id = (select auth.uid()))
    )
  );

-- Buys and sells already recorded with a price get their transaction
insert into public.transactions (user_id, kind, amount, occurred_at, box_entry_id)
select e.user_id,
       (case e.kind when 'buy' then 'cost' else 'income' end)::public.log_kind,
       round(e.amount * e.price),
       e.occurred_at,
       e.id
from public.box_entries e
where e.price is not null
  and round(e.amount * e.price) > 0
  and not exists (select 1 from public.transactions t where t.box_entry_id = e.id);
