begin;
create table private.shop_locations(
 barbershop_id uuid primary key references public.barbershops(id) on delete restrict,
 latitude double precision,longitude double precision,revision bigint not null check(revision>0),
 check((latitude is null and longitude is null) or(latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180))
);
create table private.location_operations(
 user_id uuid not null references public.profiles(id) on delete restrict,request_id uuid not null,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,fingerprint text not null,
 revision bigint not null,primary key(user_id,request_id)
);
create index location_operations_shop on private.location_operations(barbershop_id);
alter table private.shop_locations enable row level security;
alter table private.location_operations enable row level security;
revoke all on private.shop_locations,private.location_operations from public,anon,authenticated,service_role;
create function public.get_shop_location(p_barbershop_id uuid,p_manage boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();p private.shop_locations;address text;
begin
 perform private.booking_actor(actor);
 if p_barbershop_id is null or p_manage is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if p_manage then perform private.authority_assert(actor,p_barbershop_id,'operations');
 elsif not exists(select 1 from public.barbershop_booking_settings where barbershop_id=p_barbershop_id and publication_state in('published','paused')) then raise exception using errcode='PT404',message='NOT_AVAILABLE';end if;
 select s.address into address from public.barbershop_booking_settings s where s.barbershop_id=p_barbershop_id;
 select * into p from private.shop_locations where barbershop_id=p_barbershop_id;
 return jsonb_build_object('address',coalesce(address,''),'revision',coalesce(p.revision,0),'point',case when p.latitude is null then null else jsonb_build_object('latitude',p.latitude,'longitude',p.longitude)end);
end $fn$;
create function public.save_shop_location(p_barbershop_id uuid,p_latitude double precision,p_longitude double precision,p_expected_revision bigint,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();op private.location_operations;fingerprint_value text;version bigint;
begin
 perform private.booking_actor(actor);
 if p_request_id is null or p_barbershop_id is null or p_expected_revision is null or p_expected_revision<0 or(p_latitude is null)<>(p_longitude is null) or(p_latitude is not null and not(p_latitude between -90 and 90 and p_longitude between -180 and 180))then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 perform private.authority_lock(p_barbershop_id);perform private.authority_assert(actor,p_barbershop_id,'operations');
 fingerprint_value:=encode(extensions.digest(convert_to(jsonb_build_array(p_barbershop_id,p_latitude,p_longitude,p_expected_revision)::text,'UTF8'),'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended('025-location:'||actor::text,0));
 select * into op from private.location_operations where user_id=actor and request_id=p_request_id;
 if found then if op.fingerprint<>fingerprint_value then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;return jsonb_build_object('revision',op.revision);end if;
 select revision into version from private.shop_locations where barbershop_id=p_barbershop_id;
 if coalesce(version,0)<>p_expected_revision then raise exception using errcode='PT409',message='LOCATION_CHANGED';end if;
 version:=p_expected_revision+1;
 insert into private.shop_locations values(p_barbershop_id,p_latitude,p_longitude,version)on conflict(barbershop_id)do update set latitude=excluded.latitude,longitude=excluded.longitude,revision=excluded.revision;
 insert into private.location_operations values(actor,p_request_id,p_barbershop_id,fingerprint_value,version);
 return jsonb_build_object('revision',version);
end $fn$;
create function public.get_own_location_operation(p_request_id uuid)returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();version bigint;
begin
 perform private.booking_actor(actor);
 select revision into version from private.location_operations where user_id=actor and request_id=p_request_id;
 if not found then return jsonb_build_object('state','not-found');end if;
 return jsonb_build_object('state','committed','revision',version);
end $fn$;
alter table private.shop_locations owner to postgres;
alter table private.location_operations owner to postgres;
alter function public.get_shop_location(uuid,boolean) owner to postgres;
alter function public.save_shop_location(uuid,double precision,double precision,bigint,uuid) owner to postgres;
alter function public.get_own_location_operation(uuid) owner to postgres;
revoke all on function public.get_shop_location(uuid,boolean),public.save_shop_location(uuid,double precision,double precision,bigint,uuid),public.get_own_location_operation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_shop_location(uuid,boolean),public.save_shop_location(uuid,double precision,double precision,bigint,uuid),public.get_own_location_operation(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
