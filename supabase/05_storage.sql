-- =========================================
-- VIBELY: STORAGE (photos, previews, selfies)
-- =========================================

-- 1. Create 3 storage buckets (folders for files)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos',   'photos',   false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('previews', 'previews', true,  1048576, array['image/jpeg']),
  ('selfies',  'selfies',  false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- 2. PHOTOS bucket (private, full-size photos)
create policy "photos bucket: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos bucket: read own or admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy "photos bucket: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. PREVIEWS bucket (public, tiny 16px blurred versions)
create policy "previews bucket: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'previews' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "previews bucket: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'previews');

create policy "previews bucket: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'previews' and (storage.foldername(name))[1] = auth.uid()::text);

-- 4. SELFIES bucket (private, verification selfies: only owner + admins)
create policy "selfies bucket: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'selfies' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "selfies bucket: read own or admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'selfies'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));