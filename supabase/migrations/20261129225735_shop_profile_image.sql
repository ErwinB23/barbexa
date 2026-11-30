-- 021 extension: independent private shop profile image. Existing resources retained.
begin;
alter table private.image_uploads drop constraint image_upload_scope;
alter table private.image_uploads add constraint image_upload_scope check((purpose in('yape-qr','shop-cover','shop-gallery','shop-profile') and barbershop_id is not null) or(purpose='personal-avatar' and barbershop_id is null));
alter table private.image_assets drop constraint image_asset_scope;
alter table private.image_assets add constraint image_asset_scope check((purpose='yape-qr' and barbershop_id is not null and(width is null or width between 128 and 4096) and(height is null or height between 128 and 4096)) or(purpose='personal-avatar' and barbershop_id is null and(width is null or width between 1 and 512) and(height is null or height between 1 and 512) and(byte_length is null or byte_length<=524288)) or(purpose='shop-cover' and barbershop_id is not null and(width is null or width between 16 and 1280) and(height is null or height between 9 and 720) and(width is null or height is null or width*9=height*16) and(byte_length is null or byte_length<=1048576)) or(purpose='shop-gallery' and barbershop_id is not null and(width is null or width between 1 and 1280) and(height is null or height between 1 and 1280) and(byte_length is null or byte_length<=1048576)) or(purpose='shop-profile' and barbershop_id is not null and(width is null or width between 1 and 512) and(height is null or height between 1 and 512) and(width is null or height is null or width=height) and(byte_length is null or byte_length<=1048576)));
alter table private.image_operations drop constraint image_operation_scope;
alter table private.image_operations add constraint image_operation_scope check((purpose='yape-qr' and barbershop_id is not null and action='save-yape-configuration') or(purpose='personal-avatar' and barbershop_id is null and action='save-personal-photo') or(purpose='shop-cover' and barbershop_id is not null and action='save-shop-photo') or(purpose='shop-gallery' and barbershop_id is not null and action in('save-gallery-photo','update-shop-gallery')) or(purpose='shop-profile' and barbershop_id is not null and action='save-shop-profile-photo'));
create table private.shop_profile_image(
 barbershop_id uuid primary key references public.barbershops(id) on delete restrict,
 asset_id uuid,purpose text not null default 'shop-profile' check(purpose='shop-profile'),
 revision bigint not null default 0 check(revision>=0),
 foreign key(asset_id,barbershop_id,purpose) references private.image_assets(id,barbershop_id,purpose) on delete restrict
);
alter table private.shop_profile_image enable row level security;
revoke all on private.shop_profile_image from public,anon,authenticated,service_role;
create index shop_profile_image_asset on private.shop_profile_image(asset_id);
create or replace function private.image_staging_insert(object_name text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from private.image_uploads u join public.profiles p on p.id=u.actor_user_id
 where u.source_key=object_name and u.actor_user_id=(select auth.uid()) and u.state='prepared' and u.expires_at>statement_timestamp()
 and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and ((u.purpose in('yape-qr','shop-cover','shop-gallery','shop-profile') and private.authority_current_operator(u.barbershop_id)) or(u.purpose='personal-avatar' and u.barbershop_id is null)));
$fn$;
create function private.shop_profile_image_configuration(shop uuid) returns jsonb
language sql stable security definer set search_path='' as $fn$
 select jsonb_build_object('revision',coalesce(q.revision,0)::text,'photo',case when a.state='ready' then 'ready' else 'absent' end)
 from(select 1) seed left join private.shop_profile_image q on q.barbershop_id=shop left join private.image_assets a on a.id=q.asset_id and a.barbershop_id=shop and a.purpose='shop-profile';
$fn$;
create function private.shop_profile_image_save(actor uuid,d jsonb,metadata jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid:=(d->>'barbershopId')::uuid;q private.shop_profile_image;op private.image_operations;u private.image_uploads;a private.image_assets;
 request uuid:=(d->>'requestId')::uuid;expected bigint:=(d->>'expectedRevision')::bigint;change text:=d->'photoChange'->>'kind';old_asset uuid;receipt jsonb;
begin
 perform private.booking_actor(actor);
 if shop is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if d->>'action'='read-shop-profile-photo' and d->>'context'='catalog' then
  if not exists(select 1 from public.barbershops b join public.barbershop_booking_settings st on st.barbershop_id=b.id where b.id=shop and st.publication_state in('published','paused')) then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
 else perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');end if;
 perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','photoChange']);
 if d->>'action'<>'save-shop-profile-photo' or request is null or expected is null or expected<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 perform private.authority_lock(shop);
 select * into op from private.image_operations where barbershop_id=shop and actor_user_id=actor and purpose='shop-profile' and action='save-shop-profile-photo' and request_id=request for update;
 if found then
  if op.fingerprint<>d then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
  if op.state='committed' then return jsonb_build_object('kind','receipt','result',op.result);end if;
 end if;
 insert into private.shop_profile_image(barbershop_id) values(shop) on conflict do nothing;
 select * into q from private.shop_profile_image where barbershop_id=shop for update;
 if q.revision<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
 old_asset:=q.asset_id;
 if change='remove' then
  perform private.booking_keys(d->'photoChange',array['kind','confirmed']);
  if d->'photoChange'->'confirmed' is distinct from 'true'::jsonb then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 elsif change='replace' then
  perform private.booking_keys(d->'photoChange',array['kind','uploadId']);
  select * into u from private.image_uploads where id=(d->'photoChange'->>'uploadId')::uuid and actor_user_id=actor and purpose='shop-profile' and barbershop_id=shop for update;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  if u.expected_revision<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
  if u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if op.id is null then insert into private.image_operations(actor_user_id,barbershop_id,request_id,action,purpose,fingerprint) values(actor,shop,request,'save-shop-profile-photo','shop-profile',d) returning * into op;end if;
 if change='replace' and metadata is null then
  perform pg_advisory_xact_lock(hashtextextended('019-image-decoder-lease',0));
  update private.image_uploads set state='rejected',lease_until=null where state='validating' and lease_until<=clock_timestamp();
  if exists(select 1 from private.image_uploads where lease_until>clock_timestamp()) then raise exception using errcode='P0001',message='VALIDATION_UNAVAILABLE';end if;
  if u.state<>'prepared' and not(u.state='validating' and u.lease_until<=clock_timestamp()) then raise exception using errcode='23505',message='CONFLICT';end if;
  update private.image_uploads set state='validating',claim_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '120 seconds' where id=u.id returning * into u;
  insert into private.image_assets(barbershop_id,upload_id,claim_token,created_by,purpose,object_key) values(shop,u.id,u.claim_token,actor,'shop-profile',shop::text||'/'||gen_random_uuid()::text||'.webp') returning * into a;
  insert into private.image_cleanup_jobs(upload_id,asset_id,bucket,object_key,reason,not_before) values(u.id,a.id,'image-assets',a.object_key,'uncommitted',clock_timestamp()+interval '10 minutes');
  return jsonb_build_object('kind','claim','claim',jsonb_build_object('uploadId',u.id,'fence',u.claim_token,'source',u.source_key,'candidate',a.object_key,'expectedBytes',u.declared_bytes,'expectedMime',u.declared_mime));
 end if;
 if change='replace' then
  if u.state<>'validating' or u.lease_until<=clock_timestamp() or u.claim_token is distinct from(metadata->>'fence')::uuid then raise exception using errcode='23505',message='CONFLICT';end if;
  select * into a from private.image_assets where upload_id=u.id and claim_token=u.claim_token and state='candidate' and purpose='shop-profile' and created_by=actor for update;
  if not found or metadata->>'inputMime'<>u.declared_mime then raise exception using errcode='22023',message='INVALID_IMAGE';end if;
  update private.image_assets set input_sha256=metadata->>'inputSha256',output_sha256=metadata->>'outputSha256',input_mime=metadata->>'inputMime',byte_length=(metadata->>'byteLength')::integer,width=(metadata->>'width')::integer,height=(metadata->>'height')::integer,state='ready' where id=a.id;
  update private.shop_profile_image set asset_id=a.id,revision=revision+1 where barbershop_id=shop;
  update private.image_uploads set state='committed',lease_until=null where id=u.id;
 elsif old_asset is not null then update private.shop_profile_image set asset_id=null,revision=revision+1 where barbershop_id=shop;end if;
 if old_asset is not null then perform private.image_retire(old_asset);end if;
 receipt:=private.shop_profile_image_configuration(shop);
 update private.image_operations set state='committed',result=receipt where id=op.id;
 if change='replace' then update private.image_uploads set result=receipt where id=u.id;end if;
 return jsonb_build_object('kind','receipt','result',receipt);
end $fn$;
create function private.shop_profile_image_control(actor uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid:=(d->>'barbershopId')::uuid;action text:=d->>'action';q private.shop_profile_image;u private.image_uploads;a private.image_assets;op private.image_operations;request uuid;expected bigint;
begin
 perform private.booking_actor(actor);
 if shop is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if d->>'action'='read-shop-profile-photo' and d->>'context'='catalog' then
  if not exists(select 1 from public.barbershops b join public.barbershop_booking_settings st on st.barbershop_id=b.id where b.id=shop and st.publication_state in('published','paused')) then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
 elsif action in('get-shop-profile-configuration','read-shop-profile-photo','get-shop-profile-operation') then perform private.authority_assert(actor,shop,'operations',false);else perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');end if;
 if action='save-shop-profile-photo' then return private.shop_profile_image_save(actor,d);end if;
 if action in('get-shop-profile-configuration','read-shop-profile-photo') then
  if action='read-shop-profile-photo' then perform private.booking_keys(d,array['action','barbershopId','context']);if d->>'context' not in('administration','catalog') or d->>'context' is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;else perform private.booking_keys(d,array['action','barbershopId']);end if;
  if action='get-shop-profile-configuration' then return private.shop_profile_image_configuration(shop);end if;
  select x.* into a from private.shop_profile_image p join private.image_assets x on x.id=p.asset_id and x.barbershop_id=p.barbershop_id and x.purpose=p.purpose where p.barbershop_id=shop and x.state='ready';
  if not found then return jsonb_build_object('state','absent');end if;
  return jsonb_build_object('state','ready','objectKey',a.object_key,'sha256',a.output_sha256,'bytes',a.byte_length,'revision',(select revision::text from private.shop_profile_image where barbershop_id=shop));
 elsif action='get-shop-profile-operation' then
  perform private.booking_keys(d,array['action','barbershopId','requestId']);
  select * into op from private.image_operations where barbershop_id=shop and actor_user_id=actor and purpose='shop-profile' and request_id=(d->>'requestId')::uuid;
  return jsonb_build_object('state',case when op.id is null then 'not-found' else op.state end,'result',op.result);
 elsif action='prepare-shop-profile-upload' then
  perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','declaredFile']);
  perform private.booking_keys(d->'declaredFile',array['mime','bytes']);
  request:=(d->>'requestId')::uuid;expected:=(d->>'expectedRevision')::bigint;
  if request is null or expected is null or expected<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
  perform private.authority_lock(shop);
  select * into u from private.image_uploads where barbershop_id=shop and actor_user_id=actor and purpose='shop-profile' and request_id=request;
  if found then
   if u.fingerprint<>d then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
   if u.state<>'prepared' or u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
  else
   if(private.shop_profile_image_configuration(shop)->>'revision')::bigint<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
   u.id:=gen_random_uuid();
   insert into private.image_uploads(id,actor_user_id,barbershop_id,purpose,request_id,fingerprint,expected_revision,instructions_text,declared_mime,declared_bytes,source_key) values(u.id,actor,shop,'shop-profile',request,d,expected,'shop-profile',d->'declaredFile'->>'mime',(d->'declaredFile'->>'bytes')::integer,shop::text||'/'||u.id::text) returning * into u;
   insert into private.image_cleanup_jobs(upload_id,bucket,object_key,reason,not_before) values(u.id,'image-staging',u.source_key,'abandoned',u.expires_at+interval '10 minutes');
  end if;
  return jsonb_build_object('uploadId',u.id,'expiresAt',u.expires_at,'transfer',jsonb_build_object('bucket','image-staging','objectKey',u.source_key));
 end if;
 raise exception using errcode='22023',message='INVALID_INPUT';
exception when invalid_text_representation or numeric_value_out_of_range or not_null_violation or check_violation then raise exception using errcode='22023',message='INVALID_INPUT';
end $fn$;
create function public.shop_profile_image_command(p_actor_id uuid,p_data jsonb) returns jsonb language sql security definer set search_path='' as $fn$ select private.shop_profile_image_control(p_actor_id,p_data); $fn$;
create function public.shop_profile_image_publish(p_actor_id uuid,p_command jsonb,p_metadata jsonb) returns jsonb language sql security definer set search_path='' as $fn$ select private.shop_profile_image_save(p_actor_id,p_command,p_metadata); $fn$;
revoke all on function public.shop_profile_image_command(uuid,jsonb),public.shop_profile_image_publish(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.shop_profile_image_command(uuid,jsonb),public.shop_profile_image_publish(uuid,jsonb,jsonb) to service_role;
revoke all on function private.shop_profile_image_configuration(uuid),private.shop_profile_image_control(uuid,jsonb),private.shop_profile_image_save(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
alter table private.shop_profile_image owner to postgres;
alter function private.shop_profile_image_configuration(uuid) owner to postgres;
alter function private.shop_profile_image_control(uuid,jsonb) owner to postgres;
alter function private.shop_profile_image_save(uuid,jsonb,jsonb) owner to postgres;
alter function public.shop_profile_image_command(uuid,jsonb) owner to postgres;
alter function public.shop_profile_image_publish(uuid,jsonb,jsonb) owner to postgres;
create or replace function public.image_cleanup(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare j private.image_cleanup_jobs; a private.image_assets; items jsonb:='[]'::jsonb; token uuid; failures integer;
begin
 if p_data->>'action'='claim' then
  perform private.booking_keys(p_data,array['action']);
  for j in select * from private.image_cleanup_jobs where state in('pending','tombstone','processing') and not_before<=clock_timestamp()
   and (lease_until is null or lease_until<=clock_timestamp()) order by not_before,id for update skip locked limit 20 loop
   if j.asset_id is not null then
    select * into a from private.image_assets where id=j.asset_id for update;
    if exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id) or exists(select 1 from private.personal_profile_image where asset_id=j.asset_id) or exists(select 1 from private.shop_main_image where asset_id=j.asset_id) or exists(select 1 from private.shop_gallery_image where asset_id=j.asset_id) or exists(select 1 from private.shop_profile_image where asset_id=j.asset_id) then
     update private.image_cleanup_jobs set not_before=clock_timestamp()+interval '5 minutes' where id=j.id;continue;
    end if;
   end if;
   if exists(select 1 from private.image_uploads where id=j.upload_id and lease_until>clock_timestamp()) then
    update private.image_cleanup_jobs set not_before=clock_timestamp()+interval '5 minutes' where id=j.id;continue;
   end if;
   update private.image_uploads set state='expired',lease_until=null where id=j.upload_id and state in('prepared','validating') and expires_at<=clock_timestamp();
   if j.asset_id is not null then update private.image_assets set state='deleting' where id=j.asset_id;end if;
   token:=gen_random_uuid();
   update private.image_cleanup_jobs set state='processing',lease_token=token,lease_until=clock_timestamp()+interval '120 seconds' where id=j.id;
   items:=items||jsonb_build_array(jsonb_build_object('id',j.id,'token',token,'bucket',j.bucket,'objectKey',j.object_key));
  end loop;
  return items;
 elsif p_data->>'action'='complete' then
  perform private.booking_keys(p_data,array['action','id','token','success']);
  select * into j from private.image_cleanup_jobs where id=(p_data->>'id')::uuid and lease_token=(p_data->>'token')::uuid and state='processing' and lease_until>clock_timestamp() for update;
  if not found then raise exception using errcode='23505',message='CONFLICT';end if;
  if p_data->'success'='true'::jsonb then
   if j.asset_id is not null then
    update private.image_assets set state='deleted' where id=j.asset_id and state='deleting' and not exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id) and not exists(select 1 from private.personal_profile_image where asset_id=j.asset_id) and not exists(select 1 from private.shop_main_image where asset_id=j.asset_id) and not exists(select 1 from private.shop_gallery_image where asset_id=j.asset_id) and not exists(select 1 from private.shop_profile_image where asset_id=j.asset_id);
   end if;
   update private.image_cleanup_jobs set state='tombstone',lease_until=null,attempts=0,error_code=null,not_before=clock_timestamp()+interval '60 minutes' where id=j.id;
  elsif p_data->'success'='false'::jsonb then
   failures:=j.attempts+1;
   update private.image_cleanup_jobs set state=case when failures>=5 then 'failed' else 'pending' end,attempts=failures,lease_until=null,error_code='STORAGE_UNAVAILABLE',
    not_before=clock_timestamp()+make_interval(mins=>case failures when 1 then 1 when 2 then 5 when 3 then 15 else 60 end) where id=j.id;
  else raise exception using errcode='22023',message='INVALID_INPUT';end if;
  return jsonb_build_object('recorded',true);
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
end $fn$;
notify pgrst,'reload schema';
commit;
