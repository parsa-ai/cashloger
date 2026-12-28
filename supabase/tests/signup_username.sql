-- Run against the migrated database with psql -v ON_ERROR_STOP=1 -f supabase/tests/signup_username.sql.
begin;

do $$
declare
  first_user uuid := gen_random_uuid();
  second_user uuid := gen_random_uuid();
  google_user uuid := gen_random_uuid();
  username text := 't_' || left(replace(gen_random_uuid()::text, '-', ''), 18);
  details jsonb := jsonb_build_object('username', username);
begin
  insert into auth.users (id, raw_app_meta_data, raw_user_meta_data)
  values (first_user, '{"provider":"email"}', details);

  begin
    insert into auth.users (id, raw_app_meta_data, raw_user_meta_data)
    values (second_user, '{"provider":"email"}', details);
    raise exception 'Sign-up succeeded with an occupied username';
  exception when unique_violation then null;
  end;

  if exists (select 1 from auth.users where id = second_user) then
    raise exception 'Failed sign-up was not rolled back';
  end if;
  if not exists (select 1 from public.profiles p where p.id = first_user and p.username = details ->> 'username') then
    raise exception 'The first account did not keep its username';
  end if;

  insert into auth.users (id, raw_app_meta_data, raw_user_meta_data)
  values (google_user, '{"provider":"google"}', details);
  if exists (select 1 from public.profiles where id = google_user) then
    raise exception 'Google account received an occupied username';
  end if;
end;
$$;

rollback;
