-- =========================================
-- VIBELY: CHAT RULES, PHOTO UNLOCK, MATCHES LIST
-- =========================================

-- 1. RULES CHECKED BEFORE EVERY NEW MESSAGE
create or replace function public.check_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches%rowtype;
  other_id uuid;
  sender_gender text;
  other_gender text;
  open_count int;
begin
  select * into m from public.matches where id = new.match_id;

  -- Only check these rules for the FIRST message of a conversation
  if not exists (select 1 from public.messages where match_id = new.match_id) then
    other_id := case when m.user_a = new.sender_id then m.user_b else m.user_a end;
    select gender into sender_gender from public.profiles where id = new.sender_id;
    select gender into other_gender  from public.profiles where id = other_id;

    -- Rule 1: Women-first. In a man-woman match, she sends the first message
    if sender_gender = 'man' and other_gender = 'woman' then
      raise exception 'On Vibely, she makes the first move 💗';
    end if;

    -- Rule 2: Max 3 open conversations (anti-ghosting)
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

create trigger before_message_insert
  before insert on public.messages
  for each row execute function public.check_new_message();


-- 2. CAN I SEE THIS PERSON'S REAL PHOTOS? (active match + both have sent a message)
create or replace function public.can_view_photos(owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    where m.status = 'active'
      and m.user_a = least(auth.uid(), owner_id)
      and m.user_b = greatest(auth.uid(), owner_id)
      and exists (select 1 from public.messages x where x.match_id = m.id and x.sender_id = m.user_a)
      and exists (select 1 from public.messages x where x.match_id = m.id and x.sender_id = m.user_b)
  );
$$;

-- Update the photos bucket rule: owner, admin, OR an unlocked match can view
drop policy "photos bucket: read own or admin" on storage.objects;

create policy "photos bucket: read own, admin or unlocked match" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or public.can_view_photos(((storage.foldername(name))[1])::uuid)
    )
  );


-- 3. CLOSE A CONVERSATION POLITELY
create or replace function public.close_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches%rowtype;
begin
  select * into m from public.matches
  where id = p_match_id and auth.uid() in (user_a, user_b) and status = 'active';

  if m.id is null then
    raise exception 'Conversation not found';
  end if;

  -- If they had talked, send a kind goodbye so nobody is left ghosted
  if exists (select 1 from public.messages where match_id = m.id) then
    insert into public.messages (match_id, sender_id, content)
    values (m.id, auth.uid(),
      'Thanks for chatting! I don''t think we''re the right match, but I wish you all the best 💗');
  end if;

  update public.matches
  set status = 'closed', closed_by = auth.uid(), closed_at = now()
  where id = m.id;
end;
$$;


-- 4. MY MATCHES LIST (everything the Matches page needs, in one call)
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
    case
      when me.gender = 'woman' and o.gender = 'man' then 'me'
      when me.gender = 'man' and o.gender = 'woman' then 'them'
      else 'anyone'
    end
  from public.matches m
  join public.profiles me on me.id = auth.uid()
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