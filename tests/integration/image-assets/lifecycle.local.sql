-- Run only against the isolated restored database. All changes roll back.
begin;
do $test$
declare actor uuid; other uuid; shop uuid; revision text; d jsonb; prep jsonb; saved jsonb; claim jsonb; out jsonb; before jsonb; id uuid:=gen_random_uuid(); booking public.reservations;
begin
 select o.owner_user_id,o.barbershop_id into actor,shop from private.barbershop_ownership o
 join auth.users u on u.id=o.owner_user_id where u.email like '%@example.invalid' and exists(select 1 from public.reservations r join private.booking_care c on c.reservation_id=r.id where r.barbershop_id=o.barbershop_id and r.state='confirmed') order by o.barbershop_id limit 1;
 if actor is null then raise exception 'SYNTHETIC_ADMIN_REQUIRED';end if;
 select u.id into other from auth.users u where u.id<>actor and u.email like '%@example.invalid' and not exists(select 1 from public.barbershop_memberships where user_id=u.id and barbershop_id=shop and role='administrator' and status='active') limit 1;
 if other is null then raise exception 'SYNTHETIC_OTHER_REQUIRED';end if;
 before:=private.image_configuration(shop);revision:=before->>'revision';
 begin perform public.image_command(other,jsonb_build_object('action','get-yape-configuration','barbershopId',shop));raise exception 'FOREIGN_ADMIN_ACCEPTED';exception when insufficient_privilege then null;end;
 prep:=public.image_command(actor,jsonb_build_object('action','prepare-upload','barbershopId',shop,'requestId',id,'expectedRevision',revision,'proposedSettings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','SYNTHETIC QR TEST'),'declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 if prep->>'uploadId' is null then raise exception 'NO_UPLOAD';end if;
 d:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','SYNTHETIC QR TEST'),'qrChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claim:=public.image_command(actor,d)->'claim';
 if claim->>'fence' is null then raise exception 'NO_FENCE';end if;
 begin perform public.image_publish(actor,d,jsonb_build_object('fence',gen_random_uuid()));raise exception 'OLD_FENCE_ACCEPTED';exception when unique_violation then null;end;
 saved:=public.image_publish(actor,d,jsonb_build_object('fence',claim->>'fence','inputMime','image/png','inputSha256',repeat('a',64),'outputSha256',repeat('b',64),'byteLength',100,'width',128,'height',128));
 if saved->'result'->>'qr'<>'ready' then raise exception 'NOT_READY';end if;
 if public.image_command(actor,d)<>saved then raise exception 'REPLAY_NOT_IDENTICAL';end if;
 out:=public.image_command(actor,jsonb_build_object('action','read-yape-qr','context','administration','barbershopId',shop));
 if out->>'state'<>'ready' or out->>'objectKey'<>claim->>'candidate' then raise exception 'READ_CONTEXT';end if;
 select r.* into booking from public.reservations r join private.booking_care c on c.reservation_id=r.id where r.barbershop_id=shop and r.state='confirmed' limit 1;
 if booking.id is null then raise exception 'READ_FIXTURE_REQUIRED';end if;
 update private.booking_care set method='yape',payment_status='pending',attendance='confirmed',yape_instructions_snapshot='SYNTHETIC QR TEST' where reservation_id=booking.id;
 out:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if out->>'state'<>'ready' then raise exception 'OWNER_QR_NOT_VISIBLE';end if;
 update private.booking_care set yape_instructions_snapshot='SYNTHETIC QR TEST ' where reservation_id=booking.id;
 out:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if out->>'state'<>'instructions-changed' then raise exception 'EXACT_SNAPSHOT_NOT_ENFORCED';end if;
 update private.booking_care set method='cash' where reservation_id=booking.id;
 out:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if out->>'state'<>'not-payable' then raise exception 'CASH_QR_VISIBLE';end if;
 begin perform public.image_command(actor,jsonb_set(d,'{settings,yapeInstructions}','"changed"'));raise exception 'CONFLICT_NOT_DETECTED';exception when unique_violation then null;end;
 -- A real instructions change through the older writer must invalidate the QR.
 perform private.care_command(actor,jsonb_build_object('command','configure','barbershopId',shop,'requestId',gen_random_uuid(),'noShowToleranceMin',10,'yapeInstructions','CHANGED SYNTHETIC INSTRUCTIONS'));
 out:=public.image_command(actor,jsonb_build_object('action','read-yape-qr','context','administration','barbershopId',shop));
 if out->>'state'<>'absent' then raise exception 'STALE_QR_VISIBLE';end if;
 if not exists(select 1 from private.image_assets where upload_id=(prep->>'uploadId')::uuid and state='retired') then raise exception 'OLD_ASSET_NOT_RETIRED';end if;
end $test$;
rollback;
