create or replace function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := lower(new.raw_user_meta_data ->> 'username');
begin
  if wanted ~ '^[a-z0-9_]{3,20}$' then
    insert into public.profiles (id, username) values (new.id, wanted)
    on conflict (username) do nothing;

    -- For email sign-ups, roll back account creation if the name was claimed.
    if not found and new.raw_app_meta_data ->> 'provider' = 'email' then
      raise unique_violation using
        message = 'Username is already taken',
        constraint = 'profiles_username_key';
    end if;
  end if;
  return new;
end;
$$;
