-- =========================================
-- VIBELY: ADMIN CREATES AND MANAGES MEETUPS
-- =========================================

-- 1. List all events with how many people joined (admins only)
create or replace function public.admin_list_events()
returns table (
  id uuid, title text, description text, category text, area text, city text,
  starts_at timestamptz, capacity int, price int, going int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
    select e.id, e.title, e.description, e.category, e.area, e.city,
           e.starts_at, e.capacity, e.price,
           (select count(*)::int from public.event_rsvps r where r.event_id = e.id)
    from public.events e
    order by e.starts_at;
end;
$$;

-- 2. Create an event (admins only, with basic checks)
create or replace function public.admin_create_event(
  p_title text, p_description text, p_category text, p_area text,
  p_starts_at timestamptz, p_capacity int, p_price int, p_city text default 'Bengaluru'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_description), '') = '' or coalesce(trim(p_area), '') = '' then
    raise exception 'Title, description and area are required.';
  end if;
  if p_starts_at <= now() then
    raise exception 'The event must be in the future.';
  end if;
  if p_capacity < 2 or p_capacity > 100 then
    raise exception 'Capacity must be between 2 and 100.';
  end if;
  if p_price < 0 then
    raise exception 'Price can''t be negative.';
  end if;

  insert into public.events (title, description, category, area, city, starts_at, capacity, price)
  values (trim(p_title), trim(p_description), p_category, trim(p_area), p_city, p_starts_at, p_capacity, p_price)
  returning events.id into new_id;

  return new_id;
end;
$$;

-- 3. Cancel (delete) an event and its RSVPs (admins only)
create or replace function public.admin_delete_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  delete from public.event_rsvps where event_id = p_event_id;
  delete from public.events where id = p_event_id;
end;
$$;

revoke all on function public.admin_list_events() from public, anon;
revoke all on function public.admin_create_event(text, text, text, text, timestamptz, int, int, text) from public, anon;
revoke all on function public.admin_delete_event(uuid) from public, anon;
grant execute on function public.admin_list_events() to authenticated;
grant execute on function public.admin_create_event(text, text, text, text, timestamptz, int, int, text) to authenticated;
grant execute on function public.admin_delete_event(uuid) to authenticated;

-- 4. Who joined this event? (admins only)
create or replace function public.admin_event_attendees(p_event_id uuid)
returns table (user_id uuid, full_name text, dob date, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
    select p.id, p.full_name, p.dob, r.created_at
    from public.event_rsvps r
    join public.profiles p on p.id = r.user_id
    where r.event_id = p_event_id
    order by r.created_at;
end;
$$;

revoke all on function public.admin_event_attendees(uuid) from public, anon;
grant execute on function public.admin_event_attendees(uuid) to authenticated;

notify pgrst, 'reload schema';
notify pgrst, 'reload schema';
