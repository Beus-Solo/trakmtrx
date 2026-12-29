-- Usernames for email accounts, so people can log in with a username and receive it by email.
-- Only the `account` function (service role) can read or write this; the app never touches it directly.
create table public.usernames (
  username text primary key check (username ~ '^[a-z0-9._-]{3,30}$'),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  welcome_sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.usernames enable row level security;
revoke all on public.usernames from anon, authenticated;

-- Taken by an email account, or by an older username-only account.
create function public.username_taken(name text, except_user uuid default null)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.usernames u where u.username = lower(name) and u.user_id is distinct from except_user)
      or exists (select 1 from auth.users a where a.email = lower(name) || '@household.local' and a.id is distinct from except_user);
$$;

-- Counts a log-in attempt before the PIN is checked: five wrong ones lock the username for 15 minutes.
create function public.claim_login_attempt(name text)
returns table (account_id uuid, allowed boolean) language plpgsql security definer set search_path = '' as $$
declare
  r public.usernames%rowtype;
  tries int;
begin
  select * into r from public.usernames u where u.username = lower(name) for update;
  if not found then return; end if;
  if r.locked_until > now() then
    return query select r.user_id, false;
    return;
  end if;
  tries := case when r.locked_until is null then r.failed_attempts else 0 end + 1;
  update public.usernames u
     set failed_attempts = tries,
         locked_until = case when tries >= 5 then now() + interval '15 minutes' end
   where u.username = r.username;
  return query select r.user_id, true;
end;
$$;

revoke execute on function public.username_taken(text, uuid) from public, anon, authenticated;
revoke execute on function public.claim_login_attempt(text) from public, anon, authenticated;
grant execute on function public.username_taken(text, uuid) to service_role;
grant execute on function public.claim_login_attempt(text) to service_role;
