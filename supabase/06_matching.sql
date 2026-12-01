-- =========================================
-- VIBELY: MATCHING ALGORITHM + MATCH CREATION
-- =========================================

-- 1. COMPATIBILITY SCORE between two users (0-100)
create or replace function public.compatibility_score(user1 uuid, user2 uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p1 public.profiles%rowtype;
  p2 public.profiles%rowtype;
  q_score numeric;
  intent_score numeric;
  interest_score numeric;
  shared_count int;
begin
  select * into p1 from public.profiles where id = user1;
  select * into p2 from public.profiles where id = user2;

  -- (a) Questionnaire: weighted by how important each question is to BOTH people
  select coalesce(
           sum(case when a1.answer = a2.answer then a1.importance + a2.importance else 0 end)::numeric
           / nullif(sum(a1.importance + a2.importance), 0),
           0.5)
    into q_score
  from public.answers a1
  join public.answers a2 on a2.question_id = a1.question_id and a2.user_id = user2
  where a1.user_id = user1;

  -- (b) Intent
  intent_score := case
    when p1.intent = p2.intent then 1
    when (p1.intent, p2.intent) in (
      ('serious', 'marriage'), ('marriage', 'serious'),
      ('serious', 'open'),     ('open', 'serious'),
      ('open', 'new_in_city'), ('new_in_city', 'open')
    ) then 0.5
    else 0
  end;

  -- (c) Shared interests
  select count(*) into shared_count
  from unnest(p1.interests) as i
  where i = any(p2.interests);

  interest_score := least(
    shared_count::numeric / greatest(least(cardinality(p1.interests), cardinality(p2.interests)), 1),
    1);

  return round(60 * q_score + 25 * intent_score + 15 * interest_score);
end;
$$;

-- Nobody can call the score function directly from the app (it reads private answers)
revoke execute on function public.compatibility_score(uuid, uuid) from public, anon, authenticated;


-- 2. GET TODAY'S PICKS (creates them the first time each day)
create or replace function public.get_daily_picks()
returns table (pick_user_id uuid, score int)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me public.profiles%rowtype;
  pick_limit int;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or not me.onboarding_complete then
    return;
  end if;

  -- Generate today's picks only if they don't exist yet
  if not exists (
    select 1 from public.daily_picks d where d.user_id = me.id and d.pick_date = current_date
  ) then
    pick_limit := case when me.is_premium then 10 else 5 end;

    insert into public.daily_picks (user_id, pick_user_id, pick_date, score)
    select me.id, s.id, current_date, s.score
    from (
      select c.id, public.compatibility_score(me.id, c.id) as score
      from public.profiles c
      where c.id <> me.id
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
        and not exists (
          select 1 from public.matches m
          where m.user_a = least(me.id, c.id) and m.user_b = greatest(me.id, c.id))
        and not exists (
          select 1 from public.actions a
          where a.from_user = me.id and a.to_user = c.id
            and (a.action = 'like' or a.created_at > now() - interval '30 days'))
    ) s
    order by s.score desc
    limit pick_limit;
  end if;

  -- Return today's picks I haven't acted on yet, best first
  return query
    select d.pick_user_id, d.score
    from public.daily_picks d
    where d.user_id = me.id
      and d.pick_date = current_date
      and not exists (
        select 1 from public.actions a
        where a.from_user = me.id and a.to_user = d.pick_user_id
          and a.created_at >= d.pick_date)
    order by d.score desc;
end;
$$;


-- 3. "WHY YOU VIBE": top 3 answers we share (only for people in my picks or matches)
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
      exists (select 1 from public.daily_picks d
              where d.user_id = auth.uid() and d.pick_user_id = other_id)
      or exists (select 1 from public.matches m
                 where m.user_a = least(auth.uid(), other_id)
                   and m.user_b = greatest(auth.uid(), other_id))
    )
  order by (a1.importance + a2.importance) desc, q.id
  limit 3;
$$;


-- 4. AUTO-CREATE A MATCH when two people like each other
create or replace function public.handle_new_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.action = 'like' and exists (
    select 1 from public.actions a
    where a.from_user = new.to_user and a.to_user = new.from_user and a.action = 'like'
  ) then
    insert into public.matches (user_a, user_b)
    values (least(new.from_user, new.to_user), greatest(new.from_user, new.to_user))
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_action_like
  after insert or update on public.actions
  for each row execute function public.handle_new_like();