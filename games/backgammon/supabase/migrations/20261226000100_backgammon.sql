create table public.bg_profiles(
 id uuid primary key references auth.users on delete cascade,
 nickname text not null check(char_length(nickname) between 1 and 24),
 rating integer not null default 1200, wins integer not null default 0, losses integer not null default 0
);
create table public.bg_saves(
 id uuid primary key references auth.users on delete cascade,
 rev integer not null, data jsonb not null check(octet_length(data::text)<=8000000),
 changed timestamptz not null default now()
);
create table public.bg_games(
 id uuid primary key default gen_random_uuid(),
 host uuid not null references public.bg_profiles, guest uuid references public.bg_profiles,
 ranked boolean not null, turn_id uuid, winner uuid, rev integer not null default 0,
 state jsonb, changed timestamptz not null default now(),
 check(host<>guest)
);
create index on public.bg_games(host,changed desc);
create index on public.bg_games(guest,changed desc);
create unique index bg_one_queue on public.bg_games(host) where guest is null and ranked;
create table public.bg_events(
 game uuid references public.bg_games on delete cascade, rev int, actor uuid, event jsonb,
 primary key(game,rev)
);
create table public.bg_rewards(
 player uuid references public.bg_profiles, game uuid references public.bg_games, amount int not null,
 primary key(player,game)
);
alter table public.bg_profiles enable row level security;
alter table public.bg_saves enable row level security;
alter table public.bg_games enable row level security;
alter table public.bg_events enable row level security;
alter table public.bg_rewards enable row level security;
revoke all on public.bg_profiles,public.bg_saves,public.bg_games,public.bg_events,public.bg_rewards from public,anon,authenticated;
grant select on public.bg_profiles,public.bg_saves,public.bg_games,public.bg_events,public.bg_rewards to authenticated;
grant all on public.bg_profiles,public.bg_saves,public.bg_games,public.bg_events,public.bg_rewards to service_role;
create policy players on public.bg_profiles for select to authenticated using(true);
create policy saves on public.bg_saves for select to authenticated using(id=(select auth.uid()));
create policy games on public.bg_games for select to authenticated using((select auth.uid()) in(host,guest));
create policy history on public.bg_events for select to authenticated using(exists(select 1 from public.bg_games where id=game));
create policy rewards on public.bg_rewards for select to authenticated using(player=(select auth.uid()));
alter publication supabase_realtime add table public.bg_games;

create table public.bg_catalog(sku text primary key, price int not null check(price>0));
insert into public.bg_catalog values
 ('lagoon',100),('saffron',150),('aurora',200),('porcelain',75),('citrus',100),('obsidian',125),
 ('reef',50),('mint',75),('plum',100),('sun',50),('tide',75),('sapphire',100);
create table public.bg_inventory(
 player uuid references auth.users on delete cascade, item text references public.bg_catalog,
 price int not null, acquired timestamptz default now(),primary key(player,item)
);
alter table public.bg_catalog enable row level security;
alter table public.bg_inventory enable row level security;
revoke all on public.bg_inventory,public.bg_catalog from public,anon,authenticated;
grant select on public.bg_inventory,public.bg_catalog to authenticated;
create policy catalog on public.bg_catalog for select to authenticated using(true);
create policy inventory on public.bg_inventory for select to authenticated using(player=(select auth.uid()));

create function public.bg_save(expected int, payload jsonb, nickname text) returns int
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n int; credits int; spent int;
begin
 if u is null or payload->>'tabula' is distinct from '2' then raise exception 'Invalid profile'; end if;
 if expected=0 then
  insert into public.bg_saves(id,rev,data) values(u,1,payload) on conflict do nothing returning rev into n;
 else
  update public.bg_saves set data=payload,rev=rev+1,changed=now() where id=u and rev=expected returning rev into n;
 end if;
 if n is null then raise exception 'Cloud save changed'; end if;
 insert into public.bg_profiles(id,nickname) values(u,nickname)
 on conflict(id) do update set nickname=excluded.nickname;
 -- Guest and offline CPU results are noncompetitive. Only rated match payouts originate from bg_play.
 select 50+25*(select count(distinct m->>'id') from jsonb_array_elements(payload->'matches') m
   where m->>'mode'='cpu' and m->>'win'='0')+
   25*least(28,(select count(distinct badge) from jsonb_array_elements_text(payload#>'{locker,awards}') badge))+
   (select coalesce(sum(amount),0) from public.bg_rewards where player=u) into credits;
 insert into public.bg_inventory(player,item,price)
 select u,sku,price from public.bg_catalog where sku in (select jsonb_array_elements_text(payload#>'{locker,owned}'))
 on conflict do nothing;
 select coalesce(sum(price),0) into spent from public.bg_inventory where player=u;
 if spent>credits or (select count(*) from public.bg_inventory where player=u)<>jsonb_array_length(payload#>'{locker,owned}')
 or exists(select 1 from public.bg_inventory where player=u and not (payload#>'{locker,owned}' ? item))
 then raise exception 'Inventory or balance changed. Load your cloud save.'; end if;
 return n;
end $$;
revoke all on function public.bg_save from public,anon;
grant execute on function public.bg_save to authenticated;

-- Only the authenticated Edge handler can supply initial positions and verified moves.
create function public.bg_play(actor_id uuid, action text, room uuid, expected int, payload jsonb)
returns public.bg_games language plpgsql set search_path='' as $$
declare g public.bg_games; opponent uuid; delta int; r1 int; r2 int;
begin
 if action in ('invite','rank') then
  perform pg_advisory_xact_lock(824102);
  if action='rank' then
   select * into g from public.bg_games where ranked and guest is null order by (host=actor_id) desc,changed limit 1 for update;
   if g.host=actor_id then return g; end if;
  end if;
  if g.id is null then
   if (select count(*) from public.bg_games where host=actor_id and winner is null)>=12 then raise exception 'Too many open games'; end if;
   insert into public.bg_games(host,ranked) values(actor_id,action='rank') returning * into g;
   return g;
  end if;
 else
  select * into strict g from public.bg_games where id=room for update;
 end if;
 if action='cancel' and g.host=actor_id and g.guest is null then
  delete from public.bg_games where id=g.id;
  return g;
 elsif action in ('join','rank') and (action='rank')=g.ranked and g.guest is null and actor_id<>g.host then
  g.guest:=actor_id;
  g.turn_id:=case when (payload->>'first')::int=0 then g.host else g.guest end;
 elsif action in ('move','resign') and g.rev=expected and g.winner is null and g.guest is not null
       and actor_id in(g.host,g.guest) and (g.turn_id=actor_id or action='resign') then
  opponent:=case when actor_id=g.host then g.guest else g.host end;
  if action='resign' or payload->>'won'='true' then
   g.winner:=case when action='resign' then opponent else actor_id end;
   g.turn_id:=null;
   if g.ranked then
    perform 1 from public.bg_profiles where id in(g.host,g.guest) order by id for update;
    select rating into r1 from public.bg_profiles where id=g.winner;
    select rating into r2 from public.bg_profiles where id in(g.host,g.guest) and id<>g.winner;
    delta:=greatest(1,round(32/(1+power(10::numeric,least(10,(r1-r2)/400.0))))::int);
    update public.bg_profiles set rating=rating+delta,wins=wins+1 where id=g.winner;
    update public.bg_profiles set rating=rating-delta,losses=losses+1 where id in(g.host,g.guest) and id<>g.winner;
    if action='move' or g.rev>=10 then
     insert into public.bg_rewards values(g.winner,g.id,25);
    end if;
   end if;
  else g.turn_id:=opponent;
  end if;
 else raise exception 'Game unavailable or turn changed';
 end if;
 update public.bg_games set guest=g.guest,turn_id=g.turn_id,winner=g.winner,rev=rev+1,state=payload,changed=now()
 where id=g.id returning * into g;
 insert into public.bg_events values(g.id,g.rev,actor_id,payload);
 return g;
end $$;
revoke all on function public.bg_play from public,anon,authenticated;
grant execute on function public.bg_play to service_role;
