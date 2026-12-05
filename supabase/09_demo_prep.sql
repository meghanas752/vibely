update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png']
where id = 'previews';