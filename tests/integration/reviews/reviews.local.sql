begin read write;
do $test$
declare a uuid;b uuid;shop uuid;booking uuid;request uuid:=gen_random_uuid();x jsonb;
begin
 select r.id,r.client_user_id,r.barbershop_id into booking,a,shop from public.reservations r join auth.users u on u.id=r.client_user_id join private.booking_care c on c.reservation_id=r.id where u.email like '%@example.invalid' order by r.id limit 1;
 if booking is null then raise exception 'SYNTHETIC_RESERVATION_REQUIRED';end if;
 select id into b from auth.users where email like '%@example.invalid' and id<>a order by id limit 1;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=shop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 -- The first call also proves RED before the migration exists.
 x:=public.get_shop_reviews(shop,null);
 if x->>'count'<>'0' or x->'average'<>'null'::jsonb then raise exception 'FALSE_EMPTY';end if;
 update private.booking_care set attendance='confirmed' where barbershop_id=shop;
 begin perform public.save_own_shop_review(shop,5,'Bien',0,request);raise exception 'UNATTENDED_ALLOWED';exception when insufficient_privilege then null;end;
 update private.booking_care set attendance='completed' where reservation_id=booking;
 update public.reservations set state='confirmed',cancelled_at=null where id=booking;
 foreach x in array array['0'::jsonb,'6'::jsonb] loop
  begin perform public.save_own_shop_review(shop,(x::text)::integer,'Bien',0,gen_random_uuid());raise exception 'INVALID_STARS';exception when invalid_parameter_value then null;end;
 end loop;
 begin perform public.save_own_shop_review(shop,5,' ',0,request);raise exception 'EMPTY_COMMENT';exception when invalid_parameter_value then null;end;
 begin perform public.save_own_shop_review(shop,5,E'\n\t ',0,request);raise exception 'BLANK_COMMENT';exception when invalid_parameter_value then null;end;
 begin perform public.save_own_shop_review(shop,5,repeat('a',1001),0,request);raise exception 'LONG_COMMENT';exception when invalid_parameter_value then null;end;
 perform public.save_own_shop_review(shop,5,' Buen servicio ',0,request);
 perform public.save_own_shop_review(shop,5,' Buen servicio ',0,request);
 x:=public.get_shop_reviews(shop,null);
 if x->>'count'<>'1' or (x->>'average')::numeric<>5 or x->'own'->>'comment'<>'Buen servicio' then raise exception 'BAD_SUMMARY';end if;
 if (x->'items'->0) ?| array['userId','email','reservationId','phone'] then raise exception 'PRIVATE_LEAK';end if;
 if jsonb_array_length(x->'items')<>1 or x->'items'->0->>'mine'<>'true' then raise exception 'BAD_PROJECTION';end if;
 begin perform public.save_own_shop_review(shop,4,'Otra',0,request);raise exception 'REUSE_ALLOWED';exception when unique_violation then null;end;
 begin perform public.save_own_shop_review(shop,4,'Otra',0,gen_random_uuid());raise exception 'STALE_ALLOWED';exception when sqlstate 'PT409' then null;end;
 perform public.save_own_shop_review(shop,3,'Actualizada',1,gen_random_uuid());
 x:=public.get_shop_reviews(shop,null);
 if x->>'count'<>'1' or (x->>'average')::numeric<>3 or x->'own'->>'revision'<>'2' then raise exception 'DUPLICATED_UPDATE';end if;
 perform public.save_own_shop_review(shop,5,' Buen servicio ',0,request);
 if public.get_shop_reviews(shop,null)->'own'->>'revision'<>'2' then raise exception 'OLD_REPLAY_ROLLBACK';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 x:=public.get_shop_reviews(shop,null);
 if x->'own'<>'null'::jsonb or x->'items'->0->>'mine'<>'false' or public.get_own_shop_review_operation(request)->>'state'<>'not-found' then raise exception 'CROSS_ACCOUNT';end if;
 begin perform public.save_own_shop_review(shop,1,'Ajena',2,gen_random_uuid());raise exception 'CROSS_WRITE';exception when insufficient_privilege then null;end;
 update public.barbershop_booking_settings set publication_state='draft' where barbershop_id=shop;
 begin perform public.get_shop_reviews(shop,null);raise exception 'DRAFT_LEAK';exception when sqlstate 'PT404' then null;end;
 perform set_config('request.jwt.claims','{}',true);
 begin perform public.get_shop_reviews(shop,null);raise exception 'ANON_READ';exception when invalid_authorization_specification then null;end;
 if has_table_privilege('authenticated','private.shop_reviews','select') or has_table_privilege('authenticated','private.shop_reviews','update') or has_function_privilege('anon','public.save_own_shop_review(uuid,integer,text,bigint,uuid)','execute') then raise exception 'EXCESSIVE_ACL';end if;
end $test$;
rollback;
