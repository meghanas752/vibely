-- =========================================
-- VIBELY: anyone can send the first message
-- (removes the women-first rule, keeps the 3-open-chats limit)
-- =========================================

-- 1. Message rules: only the 3-open-conversations limit remains
create or replace function public.check_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  open_count int;
begin
  -- Only check for the FIRST message of a conversation
  if not exists (select 1 from public.messages where match_id = new.match_id) then
    -- Max 3 open conversations (anti-ghosting)
    select count(*) into open_count
    from public.matches m2
    where m2.status = 'active'
      and new.sender_id in (m2.user_a, m2.user_b)
      and exists (select 1 from public.messages x where x.match_id = m2.id);

    if open_count >= 3 then
      raise exception 'You already have 3 open conversations. Close one to start a new chat.';
    end if;
  end if;

  return new;
end;
$$;

-- 2. Matches list: first_move is now always 'anyone'
create or replace function public.get_my_matches()
returns table (
  match_id uuid, other_id uuid, other_name text, other_dob date,
  status text, matched_at timestamptz,
  last_message text, last_message_at timestamptz, last_sender_id uuid,
  unread_count int, message_count int, photos_unlocked boolean, first_move text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    o.id,
    o.full_name,
    o.dob,
    m.status,
    m.created_at,
    lm.content,
    lm.created_at,
    lm.sender_id,
    (select count(*)::int from public.messages x
       where x.match_id = m.id and x.sender_id <> auth.uid() and x.read_at is null),
    (select count(*)::int from public.messages x where x.match_id = m.id),
    public.can_view_photos(o.id),
    'anyone'::text
  from public.matches m
  join public.profiles o
    on o.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select x.content, x.created_at, x.sender_id
    from public.messages x
    where x.match_id = m.id
    order by x.created_at desc
    limit 1
  ) lm on true
  where auth.uid() in (m.user_a, m.user_b)
  order by coalesce(lm.created_at, m.created_at) desc;
$$;

notify pgrst, 'reload schema';