-- 1. Column to remember which pose was asked for
alter table public.profiles add column if not exists selfie_pose text;

-- 2. Server picks a random pose and saves it (user can't choose)
create or replace function public.assign_selfie_pose()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  gestures jsonb := '[
    {"emoji":"👍","text":"Thumbs up"},
    {"emoji":"✌️","text":"Peace sign"},
    {"emoji":"👌","text":"OK sign"},
    {"emoji":"🤙","text":"Call-me sign (thumb and little finger out)"},
    {"emoji":"✋","text":"Open palm facing the camera"},
    {"emoji":"☝️","text":"One finger pointing up"},
    {"emoji":"🤞","text":"Fingers crossed"},
    {"emoji":"🤘","text":"Rock-on sign (first and little finger up)"},
    {"emoji":"✊","text":"Closed fist"},
    {"emoji":"🫰","text":"Finger heart (thumb and index crossed)"}
  ]';
  places text[] := array['next to your cheek', 'above your head', 'under your chin'];
  g jsonb;
  p text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  g := gestures -> floor(random() * jsonb_array_length(gestures))::int;
  p := places[1 + floor(random() * array_length(places, 1))::int];

  update public.profiles
     set selfie_pose = (g->>'emoji') || ' ' || (g->>'text') || ', ' || p
   where id = auth.uid();

  return jsonb_build_object('emoji', g->>'emoji', 'gesture', g->>'text', 'place', p);
end;
$$;

revoke all on function public.assign_selfie_pose() from public, anon;
grant execute on function public.assign_selfie_pose() to authenticated;

-- 3. Let the app read the pose (harmless text)
grant select (selfie_pose) on public.profiles to authenticated;

notify pgrst, 'reload schema';