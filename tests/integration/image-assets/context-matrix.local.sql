-- Only the isolated restored database, through context-matrix.local.mjs.
-- Publication metadata is a SQL fixture; this does not claim a real object upload.
begin read write;
set local statement_timeout = '15s';
do $test$
declare actor uuid; shop uuid; booking public.reservations; prep jsonb;
 command jsonb; claimed jsonb; saved jsonb; result jsonb; initial_revision bigint;
 text_variant text; attendance_variant text; payment_variant text; expected text;
 total integer:=0; instructions text:='019 QR MÉTODO DE PRUEBA';
begin
 select r.* into booking
 from private.barbershop_ownership o join auth.users u on u.id=o.owner_user_id
 join public.reservations r on r.barbershop_id=o.barbershop_id
 join private.booking_care c on c.reservation_id=r.id
 where u.email like '%@example.invalid' and r.state='confirmed'
 order by r.id limit 1;
 shop:=booking.barbershop_id;
 select owner_user_id into actor from private.barbershop_ownership where barbershop_id=shop;
 if actor is null or booking.id is null then raise exception 'SYNTHETIC_FIXTURE_REQUIRED';end if;
 initial_revision:=(private.image_configuration(shop)->>'revision')::bigint;
 prep:=public.image_command(actor,jsonb_build_object('action','prepare-upload','barbershopId',shop,
 'requestId',gen_random_uuid(),'expectedRevision',initial_revision::text,
 'proposedSettings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','  '||instructions||'  '),
 'declaredFile',jsonb_build_object('mime','image/png','bytes',3)));
 command:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,
 'requestId',gen_random_uuid(),'expectedRevision',initial_revision::text,
 'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','  '||instructions||'  '),
 'qrChange',jsonb_build_object('kind','replace','uploadId',prep->>'uploadId'));
 claimed:=public.image_command(actor,command)->'claim';
 saved:=public.image_publish(actor,command,jsonb_build_object('fence',claimed->>'fence',
 'inputMime','image/png','inputSha256',repeat('a',64),'outputSha256',repeat('b',64),
 'byteLength',100,'width',128,'height',128))->'result';
 if saved->>'yapeInstructions'<>instructions or saved->>'qr'<>'ready' then raise exception 'SAVE_BTRIM_REGRESSION';end if;
 total:=total+1;
 update private.booking_care set method='yape',payment_status='pending',attendance='confirmed',
 yape_instructions_snapshot=instructions where reservation_id=booking.id;
 foreach text_variant in array array[instructions,instructions||' ', ' '||instructions,
 instructions||E'\n',instructions||' · nota nueva',replace(instructions,'MÉTODO','METODO')]
 loop
  update private.booking_care set yape_instructions_snapshot=text_variant where reservation_id=booking.id;
  result:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
  expected:=case when text_variant=instructions then 'ready' else 'instructions-changed' end;
  if result->>'state'<>expected then raise exception 'EXACT_HISTORY_REGRESSION: %',expected;end if;
  total:=total+1;
 end loop;
 update private.booking_care set yape_instructions_snapshot=instructions where reservation_id=booking.id;
 foreach attendance_variant in array array['confirmed','in-service','completed','no-show','cancelled'] loop
  foreach payment_variant in array array['pending','paid','refunded'] loop
   update private.booking_care set attendance=attendance_variant,payment_status=payment_variant where reservation_id=booking.id;
   result:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
   expected:=case when payment_variant='pending' and attendance_variant not in('no-show','cancelled') then 'ready' else 'not-payable' end;
   if result->>'state'<>expected then raise exception 'PAYMENT_HISTORY_REGRESSION: %/%',attendance_variant,payment_variant;end if;
   total:=total+1;
  end loop;
 end loop;
 update private.booking_care set attendance='confirmed',payment_status='pending',method='cash' where reservation_id=booking.id;
 result:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if result->>'state'<>'not-payable' then raise exception 'CASH_REGRESSION';end if;total:=total+1;
 update private.booking_care set method='yape' where reservation_id=booking.id;
 update public.reservations set state='cancelled',cancelled_at=clock_timestamp() where id=booking.id;
 result:=public.image_command(booking.client_user_id,jsonb_build_object('action','read-yape-qr','context','reservation','reservationId',booking.id));
 if result->>'state'<>'not-payable' then raise exception 'CANCELLED_RESERVATION_REGRESSION';end if;total:=total+1;
 update public.reservations set state='confirmed',cancelled_at=null where id=booking.id;

 -- No-upload keep/remove receipts are stable; replay precedes revision checking.
 initial_revision:=(saved->>'revision')::bigint;
 command:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,
 'requestId',gen_random_uuid(),'expectedRevision',initial_revision::text,
 'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions',instructions),
 'qrChange',jsonb_build_object('kind','keep'));
 saved:=public.image_command(actor,command);
 if (saved->'result'->>'revision')::bigint<>initial_revision then raise exception 'KEEP_NOOP_REVISION';end if;
 if public.image_command(actor,command)<>saved then raise exception 'KEEP_REPLAY_CHANGED';end if;
 total:=total+2;
 command:=jsonb_set(jsonb_set(command,'{requestId}',to_jsonb(gen_random_uuid()::text)),
 '{qrChange}',jsonb_build_object('kind','remove','confirmed',true));
 saved:=public.image_command(actor,command);
 if (saved->'result'->>'revision')::bigint<>initial_revision+1 or saved->'result'->>'qr'<>'absent' then raise exception 'REMOVE_REVISION';end if;
 if public.image_command(actor,command)<>saved then raise exception 'REMOVE_REPLAY_CHANGED';end if;
 result:=public.image_command(actor,jsonb_build_object('action','get-operation-state','barbershopId',shop,'requestId',command->>'requestId'));
 if result->>'state'<>'committed' or result->'result'<>saved->'result' then raise exception 'COMMIT_RECEIPT_NOT_RECOVERABLE';end if;
 total:=total+3;
 command:=jsonb_set(jsonb_set(command,'{requestId}',to_jsonb(gen_random_uuid()::text)),
 '{expectedRevision}',to_jsonb((initial_revision+1)::text));
 saved:=public.image_command(actor,command);
 if (saved->'result'->>'revision')::bigint<>initial_revision+1 then raise exception 'REMOVE_NOOP_REVISION';end if;
 total:=total+1;
 raise notice '019 context matrix: % assertions passed; transaction will roll back',total;
end $test$;
rollback;
