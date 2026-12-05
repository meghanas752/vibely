-- =========================================
-- VIBELY: SAFETY + ADMIN
-- =========================================

-- 1. Reason shown to flagged/banned users + appeals table
alter table public.profiles add column status_reason text;

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 10 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.appeals enable row level security;
grant select, insert on public.appeals to authenticated;

create policy "appeals: create own" on public.appeals
  for insert to authenticated with check (user_id = auth.uid());
create policy "appeals: read own or admin" on public.appeals
  for select to authenticated using (user_id = auth.uid() or public.is_admin());


-- 2. BLOCK: never see each other again + close any chat
create or replace function public.block_user(target_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if target_id = auth.uid() then raise exception 'You cannot block yourself'; end if;

  insert into public.blocks (blocker_id, blocked_id)
  values (auth.uid(), target_id)
  on conflict do nothing;

  update public.matches
  set status = 'closed', closed_by = auth.uid(), closed_at = now()
  where status = 'active'
    and user_a = least(auth.uid(), target_id)
    and user_b = greatest(auth.uid(), target_id);
end;
$$;


-- 3. REPORT: save report + auto-block + auto-flag after 3 reports (or any "underage" report)
create or replace function public.report_user(target_id uuid, p_reason text, p_details text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  reporter_count int;
begin
  if target_id = auth.uid() then raise exception 'You cannot report yourself'; end if;

  insert into public.reports (reporter_id, reported_id, reason, details)
  values (auth.uid(), target_id, p_reason, nullif(trim(p_details), ''));

  perform public.block_user(target_id);

  select count(distinct reporter_id) into reporter_count
  from public.reports
  where reported_id = target_id and status = 'pending';

  if reporter_count >= 3 or p_reason = 'underage' then
    update public.profiles
    set account_status = 'flagged',
        status_reason = 'Your profile was reported and is being reviewed by our safety team.'
    where id = target_id and account_status = 'active';
  end if;
end;
$$;


-- 4. If a REJECTED user uploads a new selfie, put them back in the review queue
create or replace function public.handle_selfie_change()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.selfie_path is distinct from old.selfie_path and old.verification_status = 'rejected' then
    new.verification_status := 'unverified';
  end if;
  return new;
end;
$$;

create trigger on_selfie_change
  before update on public.profiles
  for each row execute function public.handle_selfie_change();


-- 5. ADMIN ACTIONS (each checks is_admin first)
create or replace function public.admin_set_verification(target_id uuid, new_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if new_status not in ('verified', 'rejected') then raise exception 'Invalid status'; end if;
  update public.profiles set verification_status = new_status where id = target_id;
end;
$$;

create or replace function public.admin_set_account_status(target_id uuid, new_status text, reason text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if new_status not in ('active', 'flagged', 'banned') then raise exception 'Invalid status'; end if;

  update public.profiles
  set account_status = new_status,
      status_reason = case when new_status = 'active' then null else reason end
  where id = target_id;

  -- Banned users: close all their chats
  if new_status = 'banned' then
    update public.matches set status = 'closed', closed_at = now()
    where status = 'active' and target_id in (user_a, user_b);
  end if;

  -- Action taken: mark their pending reports as handled
  if new_status <> 'active' then
    update public.reports set status = 'action_taken'
    where reported_id = target_id and status = 'pending';
  end if;
end;
$$;

create or replace function public.admin_resolve_report(report_id uuid, new_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if new_status not in ('action_taken', 'dismissed') then raise exception 'Invalid status'; end if;
  update public.reports set status = new_status where id = report_id;
end;
$$;

create or replace function public.admin_resolve_appeal(appeal_id uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.appeals%rowtype;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into a from public.appeals where id = appeal_id;

  update public.appeals
  set status = case when approve then 'approved' else 'rejected' end
  where id = appeal_id;

  if approve then
    update public.profiles set account_status = 'active', status_reason = null where id = a.user_id;
  end if;
end;
$$;