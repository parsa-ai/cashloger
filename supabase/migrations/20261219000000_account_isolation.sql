-- Keep ownership consistent even for writes that bypass RLS.
-- An invalid category link can be removed without changing the log itself.
update public.transactions t
set category_id = null
where category_id is not null
  and not exists (
    select 1 from public.categories c
    where c.id = t.category_id and c.user_id = t.user_id and c.kind = t.kind
  );

alter table public.categories add constraint categories_id_owner_kind_key unique (id, user_id, kind);
alter table public.goals add constraint goals_id_owner_key unique (id, user_id);
alter table public.boxes add constraint boxes_id_owner_key unique (id, user_id);
alter table public.box_entries add constraint box_entries_id_owner_key unique (id, user_id);

alter table public.transactions
  drop constraint transactions_category_id_fkey,
  add constraint transactions_category_owner_fkey
    foreign key (category_id, user_id, kind)
    references public.categories (id, user_id, kind) on delete set null (category_id),
  drop constraint transactions_goal_id_fkey,
  add constraint transactions_goal_owner_fkey
    foreign key (goal_id, user_id)
    references public.goals (id, user_id) on delete cascade,
  drop constraint transactions_box_entry_id_fkey,
  add constraint transactions_box_entry_owner_fkey
    foreign key (box_entry_id, user_id)
    references public.box_entries (id, user_id) on delete cascade;

alter table public.box_entries
  drop constraint box_entries_box_id_fkey,
  add constraint box_entries_box_owner_fkey
    foreign key (box_id, user_id)
    references public.boxes (id, user_id) on delete cascade;

-- A goal can refer only to boxes belonging to its owner.
alter policy "goals: own rows" on public.goals
  with check (
    (select auth.uid()) = user_id
    and not exists (
      select 1 from jsonb_array_elements(goals.holdings) h
      where not exists (
        select 1 from public.boxes b
        where b.user_id = goals.user_id and b.id::text = h->>'box_id'
      )
    )
  );

-- A deleted box must also be removed from its owner's goal allocations.
create function private.remove_box_holdings()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.goals g
  set holdings = coalesce((
    select jsonb_agg(h.value order by h.ordinality)
    from jsonb_array_elements(g.holdings) with ordinality h(value, ordinality)
    where h.value->>'box_id' is distinct from old.id::text
  ), '[]'::jsonb)
  where g.user_id = old.user_id
    and g.holdings @> jsonb_build_array(jsonb_build_object('box_id', old.id::text));
  return old;
end;
$$;

revoke execute on function private.remove_box_holdings() from public, anon, authenticated;

create trigger remove_box_holdings
  before delete on public.boxes
  for each row execute function private.remove_box_holdings();

-- Supabase's historic default grants included TRUNCATE, which bypasses RLS.
revoke truncate, references, trigger on public.categories, public.transactions,
  public.goals, public.boxes, public.box_entries, public.profiles,
  public.reminder_settings from public, anon, authenticated;

-- The original logs table exists in older deployments and has no owner column.
-- Keep its existing records for administrative recovery and disable client access.
do $$
begin
  if to_regclass('public.logs') is not null then
    execute 'alter table public.logs enable row level security';
    execute 'drop policy if exists "Allow inserts for authenticated users" on public.logs';
    execute 'revoke all on public.logs from public, anon, authenticated';
  end if;
end;
$$;
