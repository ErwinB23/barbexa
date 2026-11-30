-- Synthetic read-pagination fixture, entirely rolled back in the isolated restore.
begin read write;
do $test$
declare template public.reservations;actor uuid;u uuid;r uuid;first_page jsonb;last_page jsonb;i integer;stamp timestamptz;other_shop uuid;
begin
 select x.* into template from public.reservations x join auth.users a on a.id=x.client_user_id where a.email like '%@example.invalid' order by x.id limit 1;
 if template.id is null then raise exception 'SYNTHETIC_TEMPLATE_REQUIRED';end if;
 actor:=template.client_user_id;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=template.barbershop_id;
 for i in 1..21 loop
  u:=gen_random_uuid();r:=gen_random_uuid();stamp:=timestamptz '1990-01-01 10:00:00Z'+make_interval(days=>i);
  insert into auth.users(id,email,email_confirmed_at,is_anonymous)values(u,'reviews-024-'||u||'@example.invalid',now(),false);
  insert into public.profiles(id,display_name)values(u,'Prueba sintética');
  insert into public.reservations(id,barbershop_id,client_user_id,barber_id,barber_user_id,request_id,fingerprint,state,starts_at,ends_at,occupied_until,duration_min,buffer_min,total_amount,shop_name_snapshot,barber_name_snapshot,client_display_name_snapshot,policy_snapshot)
  values(r,template.barbershop_id,u,template.barber_id,template.barber_user_id,gen_random_uuid(),repeat('b',64),'confirmed',stamp,stamp+make_interval(mins=>template.duration_min),stamp+make_interval(mins=>template.duration_min+template.buffer_min),template.duration_min,template.buffer_min,template.total_amount,template.shop_name_snapshot,template.barber_name_snapshot,'Prueba sintética',template.policy_snapshot);
  insert into public.reservation_items(reservation_id,barbershop_id,service_id,name_snapshot,description_snapshot,price_snapshot,duration_min)select r,barbershop_id,service_id,name_snapshot,description_snapshot,price_snapshot,duration_min from public.reservation_items where reservation_id=template.id;
  insert into private.booking_care(reservation_id,barbershop_id,attendance,no_show_tolerance_min,method,payment_status,amount_minor)values(r,template.barbershop_id,'completed',10,'cash','pending',(template.total_amount*100)::bigint);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  perform public.save_own_shop_review(template.barbershop_id,4,'Paginación sintética',0,gen_random_uuid());
 end loop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 first_page:=public.get_shop_reviews(template.barbershop_id,null);
 if first_page->>'count'<>'21' or (first_page->>'average')::numeric<>4 or jsonb_array_length(first_page->'items')<>20 or first_page->>'nextCursor' is null then raise exception 'FIRST_PAGE';end if;
 last_page:=public.get_shop_reviews(template.barbershop_id,(first_page->>'nextCursor')::uuid);
 if last_page->>'count'<>'21' or jsonb_array_length(last_page->'items')<>1 or last_page->>'nextCursor' is not null then raise exception 'LAST_PAGE';end if;
 if exists(select 1 from jsonb_array_elements(first_page->'items')x where x->>'id'=last_page->'items'->0->>'id')then raise exception 'DUPLICATE_PAGE';end if;
 begin perform public.get_shop_reviews(template.barbershop_id,gen_random_uuid());raise exception 'BAD_CURSOR';exception when invalid_parameter_value then null;end;
 select barbershop_id into other_shop from public.barbershop_booking_settings where barbershop_id<>template.barbershop_id limit 1;
 if other_shop is null then raise exception 'SECOND_SHOP_REQUIRED';end if;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=other_shop;
 begin perform public.get_shop_reviews(other_shop,(first_page->'items'->0->>'id')::uuid);raise exception 'CROSS_SHOP_CURSOR';exception when invalid_parameter_value then null;end;
end $test$;
set local role authenticated;
do $acl$
begin
 begin perform 1 from private.shop_reviews;raise exception 'DIRECT_PRIVATE_READ';exception when insufficient_privilege then null;end;
 begin update private.shop_reviews set rating=1;raise exception 'DIRECT_PRIVATE_WRITE';exception when insufficient_privilege then null;end;
end $acl$;
rollback;
