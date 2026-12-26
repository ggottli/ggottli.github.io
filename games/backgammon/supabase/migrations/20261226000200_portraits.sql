insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bg-portraits','bg-portraits',false,120000,array['image/jpeg']);
create policy bg_read_portrait on storage.objects for select to authenticated
 using(bucket_id='bg-portraits' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy bg_add_portrait on storage.objects for insert to authenticated
 with check(bucket_id='bg-portraits' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy bg_remove_portrait on storage.objects for delete to authenticated
 using(bucket_id='bg-portraits' and (storage.foldername(name))[1]=(select auth.uid())::text);
