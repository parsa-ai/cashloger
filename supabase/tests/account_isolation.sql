-- Run with psql -v ON_ERROR_STOP=1 -f supabase/tests/account_isolation.sql.
-- Two synthetic accounts and all their changes are rolled back.
begin;

select set_config('cashlog.test_a', gen_random_uuid()::text, true),
       set_config('cashlog.test_b', gen_random_uuid()::text, true) \gset

insert into auth.users (id) values
  (current_setting('cashlog.test_a')::uuid),
  (current_setting('cashlog.test_b')::uuid);

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('cashlog.test_a'), true) \gset

-- Use the same defaults and relationships as the application.
insert into public.categories (id, kind, label, color)
values ('d3000000-0000-4000-8000-000000000001', 'cost', 'Isolation A', 'oklch(0.65 0.22 25)');
insert into public.goals (id, label, target, color)
values ('d3000000-0000-4000-8000-000000000002', 'Isolation A', 100, 'oklch(0.65 0.22 25)');
insert into public.boxes (id, label, unit, color)
values ('d3000000-0000-4000-8000-000000000003', 'Isolation A', 'gram', 'oklch(0.65 0.22 25)');
insert into public.box_entries (id, box_id, kind, amount, price)
values ('d3000000-0000-4000-8000-000000000004', 'd3000000-0000-4000-8000-000000000003', 'buy', 2, 20);
insert into public.transactions (id, category_id, kind, amount, description)
values ('d3000000-0000-4000-8000-000000000005', 'd3000000-0000-4000-8000-000000000001', 'cost', 123, 'Account A');
insert into public.transactions (goal_id, kind, amount)
values ('d3000000-0000-4000-8000-000000000002', 'cost', 20);
insert into public.transactions (box_entry_id, kind, amount)
values ('d3000000-0000-4000-8000-000000000004', 'cost', 40);
insert into public.reminder_settings (times) values ('{720}');
insert into public.profiles (id, username)
values (auth.uid(), 't_' || left(replace(auth.uid()::text, '-', ''), 18));
update public.goals set holdings = '[{"box_id":"d3000000-0000-4000-8000-000000000003","amount":1}]'
where id = 'd3000000-0000-4000-8000-000000000002';

-- B has its own entries, and can never read or modify A's rows.
select set_config('request.jwt.claim.sub', current_setting('cashlog.test_b'), true) \gset
insert into public.categories (id, kind, label, color)
values ('d3000000-0000-4000-8000-000000000011', 'income', 'Isolation B', 'oklch(0.65 0.22 25)');
insert into public.goals (id, label, target, color)
values ('d3000000-0000-4000-8000-000000000012', 'Isolation B', 100, 'oklch(0.65 0.22 25)');
insert into public.boxes (id, label, unit, color)
values ('d3000000-0000-4000-8000-000000000013', 'Isolation B', 'gram', 'oklch(0.65 0.22 25)');
insert into public.box_entries (id, box_id, kind, amount)
values ('d3000000-0000-4000-8000-000000000014', 'd3000000-0000-4000-8000-000000000013', 'sell', 1);
insert into public.transactions (id, category_id, kind, amount, description)
values ('d3000000-0000-4000-8000-000000000015', 'd3000000-0000-4000-8000-000000000011', 'income', 456, 'Account B');
insert into public.reminder_settings (times) values ('{900}');
insert into public.profiles (id, username)
values (auth.uid(), 't_' || left(replace(auth.uid()::text, '-', ''), 18));

do $$
declare
  relation text;
  affected bigint;
  other_user uuid := current_setting('cashlog.test_a')::uuid;
  command text;
begin
  foreach relation in array array['categories', 'transactions', 'goals', 'boxes', 'box_entries', 'reminder_settings'] loop
    execute format('select count(*) from public.%I where user_id <> auth.uid()', relation) into affected;
    if affected <> 0 then raise exception 'Cross-account read: %', relation; end if;
    execute format('update public.%I set user_id = auth.uid() where user_id = $1', relation) using other_user;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Cross-account update: %', relation; end if;
    execute format('delete from public.%I where user_id = $1', relation) using other_user;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Cross-account delete: %', relation; end if;
    begin
      execute format('update public.%I set user_id = $1 where user_id = auth.uid()', relation) using other_user;
      raise exception 'Owner reassignment accepted: %', relation;
    exception when insufficient_privilege or foreign_key_violation or unique_violation then null;
    end;
  end loop;
  if (select count(*) from public.profiles where id <> auth.uid()) <> 0 then
    raise exception 'Cross-account profile read';
  end if;
  if (select count(*) from public.transactions where amount = 456 and kind = 'income' and user_id = auth.uid()) <> 1 then
    raise exception 'Own log missing or stored incorrectly';
  end if;
  foreach command in array array[
    format('insert into public.transactions (user_id,kind,amount) values (%L, ''cost'', 1)', other_user),
    'insert into public.transactions (category_id,kind,amount) values (''d3000000-0000-4000-8000-000000000001'', ''cost'', 1)',
    'insert into public.transactions (goal_id,kind,amount) values (''d3000000-0000-4000-8000-000000000002'', ''cost'', 1)',
    'insert into public.transactions (box_entry_id,kind,amount) values (''d3000000-0000-4000-8000-000000000004'', ''cost'', 1)',
    'insert into public.box_entries (box_id,kind,amount) values (''d3000000-0000-4000-8000-000000000003'', ''buy'', 1)',
    'update public.goals set holdings = ''[{"box_id":"d3000000-0000-4000-8000-000000000003","amount":1}]'' where id = ''d3000000-0000-4000-8000-000000000012''',
    'insert into public.transactions (id,kind,amount) values (''d3000000-0000-4000-8000-000000000005'', ''cost'', 99) on conflict (id) do update set amount = excluded.amount'
  ] loop
    begin
      execute command;
      raise exception 'Cross-account write accepted: %', command;
    exception when insufficient_privilege or foreign_key_violation or unique_violation then null;
    end;
  end loop;
end;
$$;

-- Check the other direction and verify edits, category removal, box removal and goal removal.
select set_config('request.jwt.claim.sub', current_setting('cashlog.test_a'), true) \gset
update public.transactions set amount = 124 where id = 'd3000000-0000-4000-8000-000000000005';
delete from public.categories where id = 'd3000000-0000-4000-8000-000000000001';
delete from public.boxes where id = 'd3000000-0000-4000-8000-000000000003';
delete from public.goals where id = 'd3000000-0000-4000-8000-000000000002' and holdings = '[]'::jsonb;
do $$
begin
  if (select count(*) from public.transactions) <> 1 or not exists (
    select 1 from public.transactions where user_id = auth.uid() and id = 'd3000000-0000-4000-8000-000000000005'
      and amount = 124 and category_id is null and description = 'Account A'
  ) then raise exception 'Log isolation, edits, or cascading behavior failed'; end if;
  if exists (select 1 from public.box_entries) or exists (select 1 from public.goals) then
    raise exception 'Box or goal cleanup failed';
  end if;
end;
$$;

reset role;
-- Constraints also protect privileged writes, regardless of RLS.
do $$
begin
  begin
    insert into public.transactions (user_id, category_id, kind, amount)
    values (current_setting('cashlog.test_a')::uuid, 'd3000000-0000-4000-8000-000000000011', 'income', 1);
    raise exception 'Privileged cross-account category link accepted';
  exception when foreign_key_violation then null;
  end;
end;
$$;

-- Check actual grants as well as row policies. Anonymous clients cannot open financial tables.
do $$
declare relation text;
begin
  foreach relation in array array['categories','transactions','goals','boxes','box_entries','profiles','reminder_settings','push_subscriptions','logs'] loop
    if to_regclass('public.' || relation) is null then continue; end if;
    if has_table_privilege('anon', 'public.' || relation, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
      raise exception 'Anonymous has access to %', relation;
    end if;
    if has_table_privilege('authenticated', 'public.' || relation, 'TRUNCATE') then
      raise exception 'Authenticated can truncate %', relation;
    end if;
    if relation in ('logs','push_subscriptions') and has_table_privilege('authenticated', 'public.' || relation, 'SELECT,INSERT,UPDATE,DELETE') then
      raise exception 'Authenticated has access to server-only table %', relation;
    end if;
  end loop;
end;
$$;

rollback;
