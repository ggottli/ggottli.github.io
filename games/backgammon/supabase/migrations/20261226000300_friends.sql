create table public.bg_friends(
 sender uuid not null references public.bg_profiles on delete cascade,
 recipient uuid not null references public.bg_profiles on delete cascade,
 accepted boolean not null default false,
 invitation uuid unique references public.bg_games on delete set null,
 primary key(sender,recipient),check(sender<>recipient)
);
create unique index bg_friend_pair on public.bg_friends(least(sender,recipient),greatest(sender,recipient));
create index bg_friend_recipient on public.bg_friends(recipient);
alter table public.bg_friends enable row level security;
revoke all on public.bg_friends from public,anon,authenticated;
grant select on public.bg_friends to authenticated;
create policy participants on public.bg_friends for select to authenticated
 using((select auth.uid()) in (sender,recipient));
alter publication supabase_realtime add table public.bg_friends;

create function public.bg_friend(peer uuid, operation text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); f public.bg_friends; room uuid;
begin
 if u is null or u=peer or peer is null then raise exception 'Invalid player'; end if;
 perform pg_advisory_xact_lock(hashtext(least(u,peer)::text),hashtext(greatest(u,peer)::text));
 select * into f from public.bg_friends where (sender=u and recipient=peer) or (sender=peer and recipient=u) for update;
 if operation='request' and f.sender is null then
   if (select count(*) from public.bg_friends where sender=u and not accepted)>=30 then raise exception 'Too many open requests';end if;
   insert into public.bg_friends(sender,recipient) values(u,peer);
 elsif f.sender is null then raise exception 'Connection unavailable';
 elsif operation='accept' and f.recipient=u and not f.accepted then
   update public.bg_friends set accepted=true where sender=f.sender and recipient=f.recipient;
 elsif operation='remove' then
   delete from public.bg_games where id=f.invitation and guest is null;
   delete from public.bg_friends where sender=f.sender and recipient=f.recipient;
 elsif operation='invite' and f.accepted then
   if f.invitation is not null then return f.invitation; end if;
   if (select count(*) from public.bg_games where host=u and winner is null)>=12 then raise exception 'Too many open games';end if;
   insert into public.bg_games(host,ranked) values(u,false) returning id into room;
   update public.bg_friends set invitation=room where sender=f.sender and recipient=f.recipient;
 elsif operation='decline' and f.accepted then
   delete from public.bg_games where id=f.invitation and guest is null;
 else raise exception 'Action unavailable';
 end if;
 return room;
end $$;

-- Keep using the existing authenticated Edge join handler and server dice.
create function public.bg_friend_join() returns trigger
language plpgsql security definer set search_path='' as $$
declare f public.bg_friends;
begin
 select * into f from public.bg_friends where invitation=new.id;
 if found then
   if not f.accepted or new.guest not in (f.sender,f.recipient) then raise exception 'Reserved for a friend';end if;
   update public.bg_friends set invitation=null where invitation=new.id;
 end if;
 return new;
end $$;
create trigger bg_reserved before update of guest on public.bg_games
for each row when(old.guest is null and new.guest is not null) execute function public.bg_friend_join();

-- Only share the currently selected photo with accepted friends after explicit opt-in.
create function public.bg_shared_photo(peer uuid) returns text
language sql stable security definer set search_path='' as $$
 select s.data->>'portraitKey' from public.bg_saves s
 where s.id=peer and s.data#>>'{locker,mode}'='photo' and s.data#>'{locker,sharePhoto}'='true'::jsonb
 and split_part(s.data->>'portraitKey','/',1)=peer::text
 and exists(select 1 from public.bg_friends f where f.accepted and
 ((f.sender=auth.uid() and f.recipient=peer) or (f.recipient=auth.uid() and f.sender=peer)))
$$;
create policy bg_friend_photo on storage.objects for select to authenticated using(
 bucket_id='bg-portraits' and case when split_part(name,'/',1) ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
 then name=public.bg_shared_photo(split_part(name,'/',1)::uuid) else false end
);

create function public.bg_friend_card(peer uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('face',s.data#>'{locker,face}','frame',s.data#>'{locker,frame}',
 'badges',jsonb_array_length(coalesce(s.data#>'{locker,awards}','[]'::jsonb)),
 'picture',public.bg_shared_photo(peer))
 from public.bg_saves s where s.id=peer and exists(
 select 1 from public.bg_friends f where f.accepted and
 ((f.sender=auth.uid() and f.recipient=peer) or (f.recipient=auth.uid() and f.sender=peer)))
$$;
revoke all on function public.bg_friend,public.bg_friend_join,public.bg_shared_photo,public.bg_friend_card from public,anon,authenticated;
grant execute on function public.bg_friend,public.bg_shared_photo,public.bg_friend_card to authenticated;
