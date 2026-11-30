-- Contextual reading only: same personal asset, no new storage or write authority.
begin;
set local lock_timeout='5s';
create function public.read_professional_personal_photo(p_actor_id uuid,p_barbershop_id uuid,p_barber_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare owner_id uuid;a private.image_assets;revision text;
begin
 perform private.booking_actor(p_actor_id);
 -- Same visibility conditions as booking_catalog: published/paused shop, active
 -- professional and membership, schedule present, and exact shop/profile binding.
 select p.user_id into owner_id from public.barber_profiles p
 join public.barbershop_memberships m on m.user_id=p.user_id and m.barbershop_id=p.barbershop_id and m.status='active'
 join public.barbershop_booking_settings s on s.barbershop_id=p.barbershop_id and s.publication_state in('published','paused')
 where p.id=p_barber_id and p.barbershop_id=p_barbershop_id and p.active
 and exists(select 1 from public.barber_schedules h where h.barber_id=p.id and h.barbershop_id=p.barbershop_id);
 if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
 select x.* into a from private.personal_profile_image q
 join private.image_assets x on x.id=q.asset_id and x.created_by=q.user_id and x.purpose=q.purpose
 where q.user_id=owner_id and x.state='ready';
 if not found then return jsonb_build_object('state','absent');end if;
 select q.revision::text into revision from private.personal_profile_image q where q.user_id=owner_id;
 return jsonb_build_object('state','ready','objectKey',a.object_key,'sha256',a.output_sha256,'bytes',a.byte_length,'revision',revision);
end $fn$;
alter function public.read_professional_personal_photo(uuid,uuid,uuid) owner to postgres;
revoke all on function public.read_professional_personal_photo(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_professional_personal_photo(uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
