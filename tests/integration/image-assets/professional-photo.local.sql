-- Clone only; fixtures and visibility changes roll back.
begin read write;
set local statement_timeout='15s';
do $test$
declare p public.barber_profiles; reader uuid; shop uuid;cfg jsonb;prep jsonb;cmd jsonb;claim jsonb;image jsonb;link_before uuid;
begin
 select bp.* into p from public.barber_profiles bp
 join public.barbershop_memberships m on m.barbershop_id=bp.barbershop_id and m.user_id=bp.user_id and m.status='active'
 join public.barbershop_booking_settings s on s.barbershop_id=bp.barbershop_id and s.publication_state in('published','paused')
 join auth.users u on u.id=bp.user_id
 where bp.active and u.email like '%@example.invalid' and exists(select 1 from public.barber_schedules h where h.barber_id=bp.id and h.barbershop_id=bp.barbershop_id) limit 1;
 shop:=p.barbershop_id;
 select pr.id into reader from public.profiles pr join auth.users u on u.id=pr.id where pr.id<>p.user_id and u.email like '%@example.invalid' limit 1;
 if shop is null or reader is null then raise exception 'SYNTHETIC_VISIBLE_PROFILE_REQUIRED';end if;
 cfg:=public.image_command(p.user_id,'{"action":"get-personal-configuration"}');
 prep:=public.image_command(p.user_id,jsonb_build_object('action','prepare-personal-upload','requestId',gen_random_uuid(),'expectedRevision',cfg->>'revision','declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 cmd:=jsonb_build_object('action','save-personal-photo','requestId',gen_random_uuid(),'expectedRevision',cfg->>'revision','photoChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claim:=public.image_command(p.user_id,cmd)->'claim';
 perform public.image_publish(p.user_id,cmd,jsonb_build_object('fence',claim->>'fence','inputMime','image/png','inputSha256',repeat('a',64),'outputSha256',repeat('b',64),'byteLength',100,'width',128,'height',128));
 image:=public.read_professional_personal_photo(reader,shop,p.id);
 if image->>'state'<>'ready' or image->>'objectKey'<>claim->>'candidate' then raise exception 'SHARED_PHOTO_NOT_READ';end if;
 select asset_id into link_before from private.personal_profile_image where user_id=p.user_id;
 if public.image_command(p.user_id,'{"action":"read-personal-photo"}')->>'objectKey'<>image->>'objectKey' then raise exception 'DIFFERENT_IMAGE';end if;
 -- A second save changes the single link; both authorized views resolve it again.
 cfg:=public.image_command(p.user_id,'{"action":"get-personal-configuration"}');
 prep:=public.image_command(p.user_id,jsonb_build_object('action','prepare-personal-upload','requestId',gen_random_uuid(),'expectedRevision',cfg->>'revision','declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 cmd:=jsonb_build_object('action','save-personal-photo','requestId',gen_random_uuid(),'expectedRevision',cfg->>'revision','photoChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claim:=public.image_command(p.user_id,cmd)->'claim';
 perform public.image_publish(p.user_id,cmd,jsonb_build_object('fence',claim->>'fence','inputMime','image/png','inputSha256',repeat('c',64),'outputSha256',repeat('d',64),'byteLength',100,'width',128,'height',128));
 image:=public.read_professional_personal_photo(reader,shop,p.id);
 if image->>'objectKey'<>claim->>'candidate' or image->>'sha256'<>repeat('d',64) or public.image_command(p.user_id,'{"action":"read-personal-photo"}')->>'objectKey'<>image->>'objectKey' then raise exception 'UPDATE_NOT_SHARED';end if;
 select asset_id into link_before from private.personal_profile_image where user_id=p.user_id;
 begin perform public.read_professional_personal_photo(reader,gen_random_uuid(),p.id);raise exception 'CROSS_SHOP_ACCEPTED';exception when no_data_found then null;end;
 begin perform public.read_professional_personal_photo(reader,shop,p.user_id);raise exception 'USER_ID_LOOKUP_ACCEPTED';exception when no_data_found then null;end;
 update public.barbershop_memberships set status='inactive' where user_id=p.user_id and barbershop_id=shop;
 begin perform public.read_professional_personal_photo(reader,shop,p.id);raise exception 'INACTIVE_MEMBER_EXPOSED';exception when no_data_found then null;end;
 update public.barbershop_memberships set status='active' where user_id=p.user_id and barbershop_id=shop;
 update public.barber_profiles set active=false where id=p.id;
 begin perform public.read_professional_personal_photo(reader,shop,p.id);raise exception 'HIDDEN_PROFILE_EXPOSED';exception when no_data_found then null;end;
 update public.barber_profiles set active=true where id=p.id;
 update public.barbershop_booking_settings set publication_state='draft' where barbershop_id=shop;
 begin perform public.read_professional_personal_photo(reader,shop,p.id);raise exception 'DRAFT_SHOP_EXPOSED';exception when no_data_found then null;end;
 update public.barbershop_booking_settings set publication_state='published' where barbershop_id=shop;
 -- Roles grant contextual reading, never management of the professional's photo.
 if public.image_command(reader,'{"action":"read-personal-photo"}')->>'state'<>'absent' then raise exception 'SELF_SCOPE_LEAK';end if;
 if (select asset_id from private.personal_profile_image where user_id=p.user_id) is distinct from link_before then raise exception 'REFERENCE_CHANGED';end if;
 cfg:=public.image_command(p.user_id,'{"action":"get-personal-configuration"}');
 perform public.image_command(p.user_id,jsonb_build_object('action','save-personal-photo','requestId',gen_random_uuid(),'expectedRevision',cfg->>'revision','photoChange',jsonb_build_object('kind','remove','confirmed',true)));
 if public.read_professional_personal_photo(reader,shop,p.id)->>'state'<>'absent' then raise exception 'REMOVAL_NOT_SHARED';end if;
 if has_function_privilege('authenticated','public.read_professional_personal_photo(uuid,uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.read_professional_personal_photo(uuid,uuid,uuid)','EXECUTE') then raise exception 'DIRECT_RPC_EXPOSED';end if;
 raise notice 'Shared professional photo: same asset, context visibility and user-id/cross-shop denials passed';
end $test$;
rollback;
