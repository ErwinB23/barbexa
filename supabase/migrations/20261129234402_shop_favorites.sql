-- 023: own account favorites; shop details always read from the current catalog.
begin;
create table public.shop_favorites(
 user_id uuid not null references public.profiles(id) on delete restrict,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 saved_at timestamptz not null default clock_timestamp(),
 primary key(user_id,barbershop_id)
);
alter table public.shop_favorites enable row level security;
revoke all on public.shop_favorites from public,anon,authenticated,service_role;
grant select on public.shop_favorites to authenticated;
create policy own_shop_favorites on public.shop_favorites for select to authenticated using(user_id=(select auth.uid()));
create index shop_favorites_shop on public.shop_favorites(barbershop_id);
create table private.favorite_operations(
 user_id uuid not null references public.profiles(id) on delete restrict,
 request_id uuid not null,barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 saved boolean not null,occurred_at timestamptz not null default clock_timestamp(),primary key(user_id,request_id)
);
alter table private.favorite_operations enable row level security;
revoke all on private.favorite_operations from public,anon,authenticated,service_role;
create index favorite_operations_shop on private.favorite_operations(barbershop_id);
create function public.list_own_shop_favorites() returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();result jsonb;
begin
 perform private.booking_actor(actor);
 select coalesce(jsonb_agg(jsonb_build_object('barbershopId',b.id,'name',b.name,'address',s.address,'publicContact',s.public_contact,'publicationState',s.publication_state) order by f.saved_at desc,b.id),'[]'::jsonb) into result
 from public.shop_favorites f join public.barbershops b on b.id=f.barbershop_id join public.barbershop_booking_settings s on s.barbershop_id=b.id
 where f.user_id=actor and s.publication_state in('published','paused');
 return result;
end $fn$;
create function public.set_own_shop_favorite(p_barbershop_id uuid,p_saved boolean,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();op private.favorite_operations;publication text;
begin
 perform private.booking_actor(actor);
 if p_barbershop_id is null or p_saved is null or p_request_id is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 -- Serialize requests by account; a lost response can replay exactly once even
 -- after another operation changes the same favorite. No client identity argument.
 perform pg_advisory_xact_lock(hashtextextended('023-favorites:'||actor::text,0));
 select * into op from private.favorite_operations where user_id=actor and request_id=p_request_id;
 if found then
  if op.barbershop_id<>p_barbershop_id or op.saved<>p_saved then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('saved',op.saved);
 end if;
 if p_saved then
  select publication_state into publication from public.barbershop_booking_settings where barbershop_id=p_barbershop_id for share;
  if not found or publication<>'published' then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  insert into public.shop_favorites(user_id,barbershop_id) values(actor,p_barbershop_id) on conflict do nothing;
 else delete from public.shop_favorites where user_id=actor and barbershop_id=p_barbershop_id;end if;
 insert into private.favorite_operations(user_id,request_id,barbershop_id,saved) values(actor,p_request_id,p_barbershop_id,p_saved);
 return jsonb_build_object('saved',p_saved);
end $fn$;
create function public.get_own_favorite_operation(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();op private.favorite_operations;
begin
 perform private.booking_actor(actor);
 if p_request_id is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 select * into op from private.favorite_operations where user_id=actor and request_id=p_request_id;
 if not found then return jsonb_build_object('state','not-found');end if;
 return jsonb_build_object('state','committed','saved',op.saved);
end $fn$;
alter table public.shop_favorites owner to postgres;
alter table private.favorite_operations owner to postgres;
alter function public.list_own_shop_favorites() owner to postgres;
alter function public.set_own_shop_favorite(uuid,boolean,uuid) owner to postgres;
alter function public.get_own_favorite_operation(uuid) owner to postgres;
revoke all on function public.list_own_shop_favorites(),public.set_own_shop_favorite(uuid,boolean,uuid),public.get_own_favorite_operation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.list_own_shop_favorites(),public.set_own_shop_favorite(uuid,boolean,uuid),public.get_own_favorite_operation(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
