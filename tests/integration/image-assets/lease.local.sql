-- Fault injection is restricted to the isolated restoration and rolls back.
begin;
do $test$
declare actor uuid;shop uuid;prepared jsonb;command jsonb;claimed jsonb;reclaimed jsonb;revision text;
begin
 select o.owner_user_id,o.barbershop_id into actor,shop from private.barbershop_ownership o join auth.users u on u.id=o.owner_user_id where u.email like '%@example.invalid' limit 1;
 revision:=private.image_configuration(shop)->>'revision';
 prepared:=public.image_command(actor,jsonb_build_object('action','prepare-upload','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'proposedSettings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 LEASE SYNTHETIC'),'declaredFile',jsonb_build_object('mime','image/png','bytes',1)));
 command:=jsonb_build_object('action','save-yape-configuration','barbershopId',shop,'requestId',gen_random_uuid(),'expectedRevision',revision,'settings',jsonb_build_object('noShowToleranceMin',10,'yapeInstructions','019 LEASE SYNTHETIC'),'qrChange',jsonb_build_object('kind','replace','uploadId',prepared->>'uploadId'));
 claimed:=public.image_command(actor,command)->'claim';
 update private.image_uploads set lease_until=clock_timestamp()-interval '1 second' where id=(prepared->>'uploadId')::uuid;
 reclaimed:=public.image_command(actor,command)->'claim';
 if reclaimed->>'fence' is null or reclaimed->>'fence'=claimed->>'fence' or reclaimed->>'candidate'=claimed->>'candidate' then raise exception 'RECLAIM_NOT_FENCED';end if;
 begin perform public.image_publish(actor,command,jsonb_build_object('fence',claimed->>'fence'));raise exception 'EXPIRED_VALIDATOR_PUBLISHED';exception when unique_violation then null;end;
 perform public.image_command(actor,jsonb_build_object('action','cancel-upload','uploadId',prepared->>'uploadId','requestId',gen_random_uuid()));
 if not exists(select 1 from private.image_uploads where id=(prepared->>'uploadId')::uuid and state='cancelled' and lease_until>clock_timestamp()) then raise exception 'CANCEL_RELEASED_LIVE_DECODER';end if;
end $test$;
rollback;
