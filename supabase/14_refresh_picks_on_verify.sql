-- When someone becomes verified, clear their saved picks for today
-- so a fresh list is built the next time they open Picks.
create or replace function public.clear_picks_on_verify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status = 'verified'
     and old.verification_status is distinct from 'verified' then
    delete from public.daily_picks where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_clear_picks_on_verify on public.profiles;

create trigger trg_clear_picks_on_verify
after update of verification_status on public.profiles
for each row
execute function public.clear_picks_on_verify();