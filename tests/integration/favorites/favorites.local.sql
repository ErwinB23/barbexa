-- Restored isolated PostgreSQL only. Every change rolls back.
begin read write;
do $test$
declare a uuid;b uuid;shop uuid;req uuid:=gen_random_uuid();result jsonb;
begin
 select o.owner_user_id,o.barbershop_id into a,shop from private.barbershop_ownership o join auth.users u on u.id=o.owner_user_id join public.barbershop_booking_settings s on s.barbershop_id=o.barbershop_id where u.email like '%@example.invalid' and s.publication_state in('published','paused') order by o.barbershop_id limit 1;
 select id into b from auth.users where email like '%@example.invalid' and id<>a order by id limit 1;
 if a is null or b is null then raise exception 'FIXTURES_REQUIRED';end if;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=shop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 perform public.set_own_shop_favorite(shop,true,req);
 perform public.set_own_shop_favorite(shop,true,req);
 perform public.set_own_shop_favorite(shop,true,gen_random_uuid());
 if(select count(*) from public.shop_favorites where user_id=a and barbershop_id=shop)<>1 then raise exception 'DUPLICATE_FAVORITE';end if;
 if not exists(select 1 from jsonb_array_elements(public.list_own_shop_favorites()) x where x->>'barbershopId'=shop::text)then raise exception 'PERSISTENCE';end if;
 if public.get_own_favorite_operation(req)->'saved'<>'true' then raise exception 'LOST_RESPONSE_RECEIPT';end if;
 begin perform public.set_own_shop_favorite(shop,false,req);raise exception 'REQUEST_REUSE';exception when unique_violation then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 if public.list_own_shop_favorites()<>'[]'::jsonb or public.get_own_favorite_operation(req)->>'state'<>'not-found' then raise exception 'CROSS_ACCOUNT';end if;
 perform public.set_own_shop_favorite(shop,false,gen_random_uuid());
 if not exists(select 1 from public.shop_favorites where user_id=a and barbershop_id=shop) then raise exception 'CROSS_REMOVE';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 update public.barbershop_booking_settings set publication_state='paused' where barbershop_id=shop;
 begin perform public.set_own_shop_favorite(shop,true,gen_random_uuid());raise exception 'PAUSED_ADDED';exception when no_data_found then null;end;
 if jsonb_array_length(public.list_own_shop_favorites())<>1 then raise exception 'PAUSED_EXISTING_HIDDEN';end if;
 update public.barbershop_booking_settings set publication_state='draft' where barbershop_id=shop;
 if public.list_own_shop_favorites()<>'[]'::jsonb then raise exception 'UNPUBLISHED_LEAK';end if;
 begin perform public.set_own_shop_favorite(shop,true,gen_random_uuid());raise exception 'DRAFT_ADDED';exception when no_data_found then null;end;
 perform public.set_own_shop_favorite(shop,false,gen_random_uuid());
 if exists(select 1 from public.shop_favorites where user_id=a and barbershop_id=shop)then raise exception 'REMOVE_FAILED';end if;
 perform public.set_own_shop_favorite(shop,true,req);
 if exists(select 1 from public.shop_favorites where user_id=a and barbershop_id=shop)then raise exception 'STALE_REPLAY_RECREATED_FAVORITE';end if;
 perform set_config('request.jwt.claims','{}',true);
 begin perform public.list_own_shop_favorites();raise exception 'ANONYMOUS_READ';exception when invalid_authorization_specification then null;end;
 if has_table_privilege('authenticated','public.shop_favorites','insert') or has_table_privilege('authenticated','private.favorite_operations','select') or has_function_privilege('anon','public.set_own_shop_favorite(uuid,boolean,uuid)','execute') then raise exception 'EXCESSIVE_PERMISSIONS';end if;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=shop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 perform public.set_own_shop_favorite(shop,true,gen_random_uuid());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 raise notice '023 favorites: persistence, receipts, uniqueness, visibility and authorization passed';
end $test$;
set local role authenticated;
do $rls$
begin
 if exists(select 1 from public.shop_favorites)then raise exception 'RLS_ACCOUNT_LEAK';end if;
 begin insert into public.shop_favorites(user_id,barbershop_id)values(auth.uid(),gen_random_uuid());raise exception 'DIRECT_WRITE_ALLOWED';exception when insufficient_privilege then null;end;
end $rls$;
rollback;
