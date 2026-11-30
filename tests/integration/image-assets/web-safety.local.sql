-- Isolated restored PostgreSQL only. No writes to habitual data or Storage.
-- A SQL publication fixture tests authority/commit boundaries, not image decoding.
begin read write;
set local statement_timeout='15s';
do $test$
declare actor uuid; other uuid; shop uuid; booking public.reservations;
 prep jsonb; command jsonb; claim jsonb; metadata jsonb; cfg jsonb; before jsonb;
 ready_asset uuid; candidate uuid; jobs jsonb; revision text;
begin
 select r.* into booking from public.reservations r
 join private.booking_care c on c.reservation_id=r.id
 join private.barbershop_ownership o on o.barbershop_id=r.barbershop_id
 join auth.users u on u.id=o.owner_user_id
 join public.barber_profiles p on p.id=r.barber_id and p.active
 join public.barbershop_memberships m on m.user_id=r.barber_user_id and m.barbershop_id=r.barbershop_id and m.status='active'
 where u.email like '%@example.invalid' and r.state='confirmed' order by r.id limit 1;
 shop:=booking.barbershop_id;
 select owner_user_id into actor from private.barbershop_ownership where barbershop_id=shop;
 select p.id into other from public.profiles p join auth.users u on u.id=p.id
 where u.email like '%@example.invalid' and p.id not in(actor,booking.client_user_id,booking.barber_user_id)
 and not exists(select 1 from public.barbershop_memberships m where m.user_id=p.id and m.barbershop_id=shop) limit 1;
 if actor is null or other is null then raise exception 'SYNTHETIC_ACTORS_REQUIRED';end if;
 revision:=private.image_configuration(shop)->>'revision';
 prep:=public.image_command(actor,jsonb_build_object('action','prepare-upload','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'proposedSettings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 WEB SAFETY'),'declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 command:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 WEB SAFETY'),'qrChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claim:=public.image_command(actor,command)->'claim';
 metadata:=jsonb_build_object('fence',claim->>'fence','inputMime','image/png','inputSha256',repeat('a',64),'outputSha256',repeat('b',64),'byteLength',100,'width',128,'height',128);
 perform public.image_publish(actor,command,metadata);
 update private.booking_care set attendance='confirmed',method='yape',payment_status='pending',yape_instructions_snapshot='019 WEB SAFETY' where reservation_id=booking.id;
 cfg:=public.image_command(actor,jsonb_build_object('action','read-yape-qr','context','administration','barbershopId',shop));
 if cfg->>'state'<>'ready' then raise exception 'OWNER_CANNOT_READ';end if;
 cfg:=public.image_command(booking.barber_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if cfg->>'state'<>'ready' then raise exception 'ASSIGNED_PROFESSIONAL_CANNOT_READ';end if;
 insert into public.barbershop_memberships(user_id,barbershop_id,role,status) values(other,shop,'barber','active');
 begin perform public.image_command(other,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));raise exception 'UNASSIGNED_PROFESSIONAL_ACCEPTED';exception when no_data_found then null;end;
 begin perform public.image_command(other,jsonb_build_object('action','get-yape-configuration','barbershopId',shop));raise exception 'BARBER_CAN_MANAGE_PAYMENTS';exception when insufficient_privilege then null;end;
 update public.barbershop_memberships set role='administrator' where user_id=other and barbershop_id=shop;
 cfg:=public.image_command(other,jsonb_build_object('action','get-yape-configuration','barbershopId',shop));
 before:=cfg; revision:=cfg->>'revision';
 prep:=public.image_command(other,jsonb_build_object('action','prepare-upload','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'proposedSettings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 WEB SAFETY'),'declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 command:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 WEB SAFETY'),'qrChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claim:=public.image_command(other,command)->'claim';
 metadata:=jsonb_set(metadata,'{fence}',claim->'fence');
 select asset_id into ready_asset from private.shop_yape_qr where barbershop_id=shop;
 select id into candidate from private.image_assets where object_key=claim->>'candidate';
 -- Force only these clone jobs due: GC must skip both a live validator and the current QR.
 update private.image_cleanup_jobs set not_before=clock_timestamp()-interval '2 days' where asset_id in(ready_asset,candidate) or upload_id=(prep->>'uploadId')::uuid;
 jobs:=public.image_cleanup(jsonb_build_object('action','claim'));
 if exists(select 1 from jsonb_array_elements(jobs) j where j->>'objectKey'=claim->>'candidate') then raise exception 'GC_CLAIMED_LIVE_CANDIDATE';end if;
 if exists(select 1 from jsonb_array_elements(jobs) j join private.image_assets a on a.object_key=j->>'objectKey' where a.id=ready_asset) then raise exception 'GC_CLAIMED_CURRENT_QR';end if;
 update public.barbershop_memberships set status='inactive' where user_id=other and barbershop_id=shop;
 begin perform public.image_publish(other,command,metadata);raise exception 'REVOKED_ADMIN_PUBLISHED';exception when insufficient_privilege then null;end;
 if private.image_configuration(shop)<>before then raise exception 'REVOCATION_CHANGED_CURRENT_QR';end if;
 -- Removal wins before finalize: a delayed replacement cannot resurrect the old revision.
 perform public.image_command(actor,jsonb_build_object('action','save-yape-configuration','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 WEB SAFETY'),'qrChange',jsonb_build_object('kind','remove','confirmed',true)));
 update public.barbershop_memberships set status='active' where user_id=other and barbershop_id=shop;
 begin perform public.image_publish(other,command,metadata);raise exception 'STALE_REPLACEMENT_RESURRECTED_QR';exception when unique_violation then null;end;
 if private.image_configuration(shop)->>'qr'<>'absent' then raise exception 'REMOVAL_LOST';end if;
 raise notice '019 Web safety passed: owner/assigned/unassigned/admin, revocation at publish, GC live/current guards, removal-before-finalize; rollback';
end $test$;
rollback;
