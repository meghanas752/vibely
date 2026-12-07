-- 1. Each person's "I'm comfortable" flag on the match
alter table public.matches add column if not exists comfort_a boolean not null default false;
alter table public.matches add column if not exists comfort_b boolean not null default false;

-- 2. Read my flag and theirs
create or replace function public.get_safe_start(p_match_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'me',   case when m.user_a = auth.uid() then m.comfort_a else m.comfort_b end,
    'them', case when m.user_a = auth.uid() then m.comfort_b else m.comfort_a end
  )
  from public.matches m
  where m.id = p_match_id and auth.uid() in (m.user_a, m.user_b);
$$;

-- 3. Press "I'm comfortable" (p_on = true) or turn Safe Start back on (p_on = false)
create or replace function public.set_comfort(p_match_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = p_match_id;
  if m.id is null or auth.uid() not in (m.user_a, m.user_b) then
    raise exception 'This is not your conversation.';
  end if;
  if m.status <> 'active' then
    raise exception 'This conversation is closed.';
  end if;

  if p_on then
    if not exists (select 1 from public.messages where match_id = p_match_id and sender_id = m.user_a)
       or not exists (select 1 from public.messages where match_id = p_match_id and sender_id = m.user_b) then
      raise exception 'You can do this once you have both replied.';
    end if;
    if m.user_a = auth.uid() then
      update public.matches set comfort_a = true where id = p_match_id;
    else
      update public.matches set comfort_b = true where id = p_match_id;
    end if;
    insert into public.messages (match_id, sender_id, content)
    values (p_match_id, auth.uid(), '🤝 I''m comfortable chatting freely now.');
  else
    update public.matches set comfort_a = false, comfort_b = false where id = p_match_id;
    insert into public.messages (match_id, sender_id, content)
    values (p_match_id, auth.uid(), '🛡️ I turned Safe Start back on.');
  end if;
end;
$$;

revoke all on function public.get_safe_start(uuid) from public, anon;
revoke all on function public.set_comfort(uuid, boolean) from public, anon;
grant execute on function public.get_safe_start(uuid) to authenticated;
grant execute on function public.set_comfort(uuid, boolean) to authenticated;

-- 4. The filter: runs before every message is saved
create or replace function public.enforce_safe_start()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches;
  -- lowercase and collapse repeated spaces
  t text := regexp_replace(lower(new.content), '[[:space:]]+', ' ', 'g');
begin
  select * into m from public.matches where id = new.match_id;
  if m.comfort_a and m.comfort_b then
    return new;   -- both agreed: no filter
  end if;

  -- Contact details: Indian mobile numbers (spaces/dashes ignored), handles, "my number"
  if regexp_replace(t, '[[:space:]().+-]', '', 'g') ~ '[6-9][0-9]{9}'
     or t ~ '@[a-z0-9_.]{3,}'
     or t ~ '\m(insta|instagram|snapchat|snap id|whatsapp|telegram|ig id|my number|ur number|your number|phone number|call me on|text me on|dm me)\M' then
    raise exception 'Safe Start is on: phone numbers, social handles and other contact details can''t be shared yet. You can share them once you''re both comfortable.';
  end if;

  -- Money requests
  if t ~ '\m(upi|gpay|google pay|phonepe|paytm|send money|send me money|transfer money|lend me|need money|bank account|bitcoin|crypto)\M' then
    raise exception 'Safe Start is on: money and payment requests can''t be sent. Never send money to someone you met online.';
  end if;

  -- Explicit content and photo requests
  if t ~ '\m(nudes?|naked|sexy|sext|sexting|horny|hook ?up|boobs?|dick|your body|ur body)\M'
     or t ~ '\m(send|share|show)( me)?( a| an| your| ur| u r| some| more)?( (private|bold|hot|full body|body))? (pics?|photos?|pictures?|selfies?|snaps?)\M'
     or t ~ '\m(your|ur) (pics?|photos?|pictures?|selfies?) (please|pls|plz)\M' then
    raise exception 'Safe Start is on: asking for photos or sending explicit messages isn''t allowed yet. Keep it respectful.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_safe_start on public.messages;
create trigger trg_enforce_safe_start
before insert on public.messages
for each row
execute function public.enforce_safe_start();

notify pgrst, 'reload schema';