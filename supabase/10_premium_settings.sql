-- =========================================
-- VIBELY: PREMIUM, LIKES RECEIVED, ACCOUNT DELETION
-- =========================================

-- 1. DEMO CHECKOUT: activate Premium (in production: called only after a verified payment webhook)
create or replace function public.activate_premium_demo()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set is_premium = true where id = auth.uid();
  -- Regenerate today's picks so the user immediately gets 10
  delete from public.daily_picks where user_id = auth.uid() and pick_date = current_date;
end;
$$;


-- 2. HOW MANY PEOPLE LIKED ME? (free users see only this number)
create or replace function public.count_likes_received()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.actions a
  join public.profiles p on p.id = a.from_user
  where a.to_user = auth.uid()
    and a.action = 'like'
    and p.account_status = 'active'
    and not exists (select 1 from public.actions mine
                    where mine.from_user = auth.uid() and mine.to_user = a.from_user)
    and not exists (select 1 from public.blocks b
                    where (b.blocker_id = auth.uid() and b.blocked_id = a.from_user)
                       or (b.blocker_id = a.from_user and b.blocked_id = auth.uid()));
$$;


-- 3. WHO LIKED ME? (Premium only)
create or replace function public.get_likes_received()
returns table (user_id uuid, score int)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_premium) then
    raise exception 'This is a Premium feature';
  end if;

  return query
    select a.from_user, public.compatibility_score(auth.uid(), a.from_user)
    from public.actions a
    join public.profiles p on p.id = a.from_user
    where a.to_user = auth.uid()
      and a.action = 'like'
      and p.account_status = 'active'
      and not exists (select 1 from public.actions mine
                      where mine.from_user = auth.uid() and mine.to_user = a.from_user)
      and not exists (select 1 from public.blocks b
                      where (b.blocker_id = auth.uid() and b.blocked_id = a.from_user)
                         or (b.blocker_id = a.from_user and b.blocked_id = auth.uid()))
    order by a.created_at desc;
end;
$$;


-- 4. DELETE MY ACCOUNT (cascades to every table: profile, photos, answers, likes, matches, messages...)
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

-- Users must be able to delete their own selfie file (missing from step 4)
create policy "selfies bucket: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'selfies' and (storage.foldername(name))[1] = auth.uid()::text);