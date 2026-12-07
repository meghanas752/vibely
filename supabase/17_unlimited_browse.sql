-- =========================================
-- VIBELY: UNLIMITED BROWSING, LIMITED LIKES
-- Free: 10 likes per day. Premium: unlimited. Browsing and passing: always unlimited.
-- =========================================

-- 0. The free daily like limit, in one place
create or replace function public.free_daily_likes()
returns int language sql immutable as $$ select 10 $$;

-- Start of the current "like day" (midnight UTC = 5:30 AM India)
create or replace function public.like_day_start()
returns timestamptz language sql stable as $$
  select date_trunc('day', now() at time zone 'utc') at time zone 'utc'
$$;


-- 1. Is this person a valid candidate for me? (same rules as before: both preferences, verified, not blocked)
create or replace function public.is_candidate(me_id uuid, other_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles me
    join public.profiles c on c.id = other_id
    where me.id = me_id
      and c.id <> me.id
      and c.onboarding_complete
      and c.account_status = 'active'
      and c.verification_status = 'verified'
      and c.city = me.city
      and c.gender = any(me.interested_in)
      and me.gender = any(c.interested_in)
      and extract(year from age(c.dob)) between me.pref_age_min and me.pref_age_max
      and extract(year from age(me.dob)) between c.pref_age_min and c.pref_age_max
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = me.id and b.blocked_id = c.id)
           or (b.blocker_id = c.id and b.blocked_id = me.id))
  );
$$;

revoke execute on function public.is_candidate(uuid, uuid) from public, anon, authenticated;


-- 2. THE FEED: best matches first, people I haven't liked/passed yet, in batches
create or replace function public.get_feed(p_limit int default 20)
returns table (pick_user_id uuid, score int)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me public.profiles%rowtype;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or not me.onboarding_complete then
    return;
  end if;

  return query
    select s.id, s.score
    from (
      select c.id, public.compatibility_score(me.id, c.id) as score
      from public.profiles c
      where public.is_candidate(me.id, c.id)
        and not exists (
          select 1 from public.matches m
          where m.user_a = least(me.id, c.id) and m.user_b = greatest(me.id, c.id))
        and not exists (
          select 1 from public.actions a
          where a.from_user = me.id and a.to_user = c.id
            and (a.action = 'like' or a.created_at > now() - interval '30 days'))
    ) s
    order by s.score desc, s.id
    limit least(greatest(p_limit, 1), 50);
end;
$$;

revoke all on function public.get_feed(int) from public, anon;
grant execute on function public.get_feed(int) to authenticated;


-- 3. "WHY YOU VIBE" now works for anyone in my feed, my matches, or who liked me
create or replace function public.get_match_reasons(other_id uuid)
returns table (question text, shared_answer text)
language sql
stable
security definer
set search_path = ''
as $$
  select q.text, q.options ->> a1.answer
  from public.answers a1
  join public.answers a2
    on a2.question_id = a1.question_id and a2.user_id = other_id and a2.answer = a1.answer
  join public.questions q on q.id = a1.question_id
  where a1.user_id = auth.uid()
    and (
      public.is_candidate(auth.uid(), other_id)
      or exists (select 1 from public.matches m
                 where m.user_a = least(auth.uid(), other_id)
                   and m.user_b = greatest(auth.uid(), other_id))
      or exists (select 1 from public.actions x
                 where x.from_user = other_id and x.to_user = auth.uid() and x.action = 'like')
    )
  order by (a1.importance + a2.importance) desc, q.id
  limit 3;
$$;


-- 4. LIKE LIMIT: checked on the server before every like
create or replace function public.enforce_like_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  used int;
  premium boolean;
begin
  new.created_at := now();   -- always server time, so the app can't backdate likes

  if new.action <> 'like' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.action = 'like' then
    return new;              -- already a like, nothing new
  end if;

  select is_premium into premium from public.profiles where id = new.from_user;
  if coalesce(premium, false) then
    return new;              -- Premium: unlimited
  end if;

  select count(*) into used
  from public.actions a
  where a.from_user = new.from_user
    and a.action = 'like'
    and a.to_user <> new.to_user
    and a.created_at >= public.like_day_start();

  if used >= public.free_daily_likes() then
    raise exception 'You''ve used all % likes for today. You can keep browsing and passing. Likes reset at 5:30 AM, or go Premium for unlimited likes.', public.free_daily_likes();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_like_limit on public.actions;
create trigger trg_like_limit
before insert or update on public.actions
for each row
execute function public.enforce_like_limit();


-- 5. HOW MANY LIKES DO I HAVE LEFT TODAY? (null = unlimited / Premium)
create or replace function public.get_likes_left()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.is_premium then null
    else greatest(0, public.free_daily_likes() - (
      select count(*)::int from public.actions a
      where a.from_user = p.id and a.action = 'like'
        and a.created_at >= public.like_day_start()))
  end
  from public.profiles p
  where p.id = auth.uid();
$$;

revoke all on function public.get_likes_left() from public, anon;
grant execute on function public.get_likes_left() to authenticated;

notify pgrst, 'reload schema';