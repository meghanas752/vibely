-- =========================================
-- VIBELY: SAFE DATE PLANNER + MEETUPS
-- =========================================

-- ---------- 1. DATE PLANS ----------
create table public.date_plans (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  proposed_by uuid not null references public.profiles(id) on delete cascade,
  place text not null check (char_length(place) between 2 and 120),
  area text,
  plan_time timestamptz not null,
  status text not null default 'proposed'
    check (status in ('proposed', 'accepted', 'declined', 'cancelled', 'completed')),
  created_at timestamptz not null default now()
);
-- Only one open plan per chat
create unique index date_plans_one_open on public.date_plans (match_id)
  where status in ('proposed', 'accepted');

create table public.date_checkins (
  date_plan_id uuid references public.date_plans(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  rating text not null check (rating in ('great', 'okay', 'unsafe')),
  created_at timestamptz not null default now(),
  primary key (date_plan_id, user_id)
);

alter table public.date_plans enable row level security;
alter table public.date_checkins enable row level security;
grant select on public.date_plans, public.date_checkins to authenticated;

create policy "date_plans: participants read" on public.date_plans
  for select to authenticated
  using (exists (select 1 from public.matches m
                 where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));

create policy "date_checkins: read own" on public.date_checkins
  for select to authenticated using (user_id = auth.uid());


-- Suggest a date (only after both have replied)
create or replace function public.propose_date(p_match_id uuid, p_place text, p_area text, p_time timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches%rowtype;
begin
  select * into m from public.matches
  where id = p_match_id and status = 'active' and auth.uid() in (user_a, user_b);
  if m.id is null then raise exception 'Conversation not found.'; end if;

  if not exists (select 1 from public.messages where match_id = m.id and sender_id = m.user_a)
     or not exists (select 1 from public.messages where match_id = m.id and sender_id = m.user_b) then
    raise exception 'You can plan a date once you have both replied in the chat.';
  end if;

  if p_time < now() + interval '1 hour' then raise exception 'Choose a time at least an hour from now.'; end if;
  if p_time > now() + interval '60 days' then raise exception 'Choose a time within the next 60 days.'; end if;

  -- Confirmed dates in the past count as done
  update public.date_plans set status = 'completed'
  where match_id = m.id and status = 'accepted' and plan_time < now();

  if exists (select 1 from public.date_plans where match_id = m.id and status in ('proposed', 'accepted')) then
    raise exception 'There is already a date plan in this chat. Cancel it to suggest a new one.';
  end if;

  insert into public.date_plans (match_id, proposed_by, place, area, plan_time)
  values (m.id, auth.uid(), trim(p_place), nullif(trim(p_area), ''), p_time);

  insert into public.messages (match_id, sender_id, content)
  values (m.id, auth.uid(),
    '📅 Date idea: ' || trim(p_place) || coalesce(', ' || nullif(trim(p_area), ''), '')
    || ' on ' || to_char(p_time at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM'));
end;
$$;


-- Accept or decline (only the other person)
create or replace function public.respond_date_plan(p_plan_id uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p public.date_plans%rowtype;
  m public.matches%rowtype;
begin
  select * into p from public.date_plans where id = p_plan_id and status = 'proposed';
  if p.id is null then raise exception 'This date plan is no longer open.'; end if;

  select * into m from public.matches
  where id = p.match_id and status = 'active' and auth.uid() in (user_a, user_b);
  if m.id is null then raise exception 'Conversation not found.'; end if;
  if p.proposed_by = auth.uid() then raise exception 'Waiting for the other person to respond.'; end if;

  update public.date_plans set status = case when p_accept then 'accepted' else 'declined' end
  where id = p.id;

  insert into public.messages (match_id, sender_id, content)
  values (m.id, auth.uid(),
    case when p_accept
      then '✅ Date confirmed: ' || p.place || ' on ' || to_char(p.plan_time at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM')
      else 'Not this time, but let''s keep talking 🙂'
    end);
end;
$$;


-- Cancel (either person)
create or replace function public.cancel_date_plan(p_plan_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p public.date_plans%rowtype;
  m public.matches%rowtype;
begin
  select * into p from public.date_plans where id = p_plan_id and status in ('proposed', 'accepted');
  if p.id is null then raise exception 'This date plan is no longer open.'; end if;

  select * into m from public.matches
  where id = p.match_id and status = 'active' and auth.uid() in (user_a, user_b);
  if m.id is null then raise exception 'Conversation not found.'; end if;

  update public.date_plans set status = 'cancelled' where id = p.id;
  insert into public.messages (match_id, sender_id, content)
  values (m.id, auth.uid(), '📅 Date plan cancelled.');
end;
$$;


-- Check in after the date. "unsafe" = report + block automatically
create or replace function public.date_checkin(p_plan_id uuid, p_rating text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p public.date_plans%rowtype;
  m public.matches%rowtype;
  other_id uuid;
begin
  if p_rating not in ('great', 'okay', 'unsafe') then raise exception 'Invalid rating.'; end if;

  select * into p from public.date_plans where id = p_plan_id and status = 'accepted';
  if p.id is null then raise exception 'Date plan not found.'; end if;

  select * into m from public.matches where id = p.match_id and auth.uid() in (user_a, user_b);
  if m.id is null then raise exception 'Date plan not found.'; end if;
  if p.plan_time > now() then raise exception 'You can check in after the date.'; end if;

  insert into public.date_checkins (date_plan_id, user_id, rating)
  values (p.id, auth.uid(), p_rating)
  on conflict (date_plan_id, user_id) do update set rating = excluded.rating;

  if p_rating = 'unsafe' then
    other_id := case when m.user_a = auth.uid() then m.user_b else m.user_a end;
    perform public.report_user(other_id, 'other', 'Safety check-in after a planned date: the user felt unsafe.');
  end if;
end;
$$;


-- ---------- 2. MEETUPS ----------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null check (category in ('Outdoors', 'Food', 'Games', 'Culture')),
  area text not null,
  city text not null default 'Bengaluru',
  starts_at timestamptz not null,
  capacity int not null check (capacity > 0),
  price int not null default 0 check (price >= 0),          -- in rupees
  host text not null default 'Vibely Community',
  created_at timestamptz not null default now()
);

create table public.event_rsvps (
  event_id uuid references public.events(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
grant select on public.events to authenticated;
grant select, insert, delete on public.event_rsvps to authenticated;

create policy "events: read" on public.events for select to authenticated using (true);
create policy "rsvps: read" on public.event_rsvps for select to authenticated using (true);
create policy "rsvps: join myself" on public.event_rsvps
  for insert to authenticated with check (user_id = auth.uid());
create policy "rsvps: leave myself" on public.event_rsvps
  for delete to authenticated using (user_id = auth.uid());

-- Rules checked before every RSVP: verified only, not past, not full
create or replace function public.check_event_rsvp()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  e public.events%rowtype;
  taken int;
begin
  if not exists (select 1 from public.profiles
                 where id = new.user_id and verification_status = 'verified' and account_status = 'active') then
    raise exception 'Only verified members can join meetups.';
  end if;

  select * into e from public.events where id = new.event_id;
  if e.starts_at < now() then raise exception 'This meetup has already happened.'; end if;

  select count(*) into taken from public.event_rsvps where event_id = new.event_id;
  if taken >= e.capacity then raise exception 'This meetup is full.'; end if;

  return new;
end;
$$;

create trigger before_event_rsvp
  before insert on public.event_rsvps
  for each row execute function public.check_event_rsvp();

-- Sample meetups (times are in UTC; IST = UTC + 5:30)
insert into public.events (title, description, category, area, starts_at, capacity, price) values
('Sunrise walk at Cubbon Park',
 'An easy 5 km walk, then filter coffee together. Come solo or bring a friend.',
 'Outdoors', 'Cubbon Park', date_trunc('day', now()) + interval '3 days 1 hour 30 minutes', 20, 0),
('Board-game night',
 'Catan, Codenames and plenty of laughs. Includes one drink and snacks.',
 'Games', 'Koramangala', date_trunc('day', now()) + interval '4 days 13 hours 30 minutes', 16, 299),
('VV Puram food street walk',
 'Taste your way down Bengaluru''s most famous food street with a small group.',
 'Food', 'Basavanagudi', date_trunc('day', now()) + interval '5 days 12 hours 30 minutes', 14, 399),
('Guided evening at the Museum of Art & Photography',
 'A guided walk through the galleries, followed by chai and conversation.',
 'Culture', 'Kasturba Road', date_trunc('day', now()) + interval '6 days 11 hours 30 minutes', 15, 249),
('Group sunrise trek to Nandi Hills',
 'A shared bus from MG Road, a guided sunrise trek, and breakfast on the way back.',
 'Outdoors', 'MG Road pickup', date_trunc('day', now()) + interval '7 days 23 hours', 24, 699),
('Pottery and chai workshop',
 'Make your own mug with a local potter. No experience needed.',
 'Culture', 'Indiranagar', date_trunc('day', now()) + interval '9 days 9 hours 30 minutes', 12, 599),
('Open mic and acoustic night',
 'Poetry, stand-up and acoustic sets. Perform or just enjoy.',
 'Culture', 'Church Street', date_trunc('day', now()) + interval '10 days 14 hours', 30, 199);