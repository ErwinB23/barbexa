-- 022: private ordered gallery, independent from the main shop/account/QR images.
begin;
alter table private.image_uploads drop constraint image_upload_scope;
alter table private.image_uploads add constraint image_upload_scope check((purpose in('yape-qr','shop-cover','shop-gallery') and barbershop_id is not null) or(purpose='personal-avatar' and barbershop_id is null));
alter table private.image_assets drop constraint image_asset_scope;
alter table private.image_assets add constraint image_asset_scope check((purpose='yape-qr' and barbershop_id is not null and(width is null or width between 128 and 4096) and(height is null or height between 128 and 4096)) or(purpose='personal-avatar' and barbershop_id is null and(width is null or width between 1 and 512) and(height is null or height between 1 and 512) and(byte_length is null or byte_length<=524288)) or(purpose='shop-cover' and barbershop_id is not null and(width is null or width between 16 and 1280) and(height is null or height between 9 and 720) and(width is null or height is null or width*9=height*16) and(byte_length is null or byte_length<=1048576)) or(purpose='shop-gallery' and barbershop_id is not null and(width is null or width between 1 and 1280) and(height is null or height between 1 and 1280) and(byte_length is null or byte_length<=1048576)));
alter table private.image_operations drop constraint image_operation_scope;
alter table private.image_operations add constraint image_operation_scope check((purpose='yape-qr' and barbershop_id is not null and action='save-yape-configuration') or(purpose='personal-avatar' and barbershop_id is null and action='save-personal-photo') or(purpose='shop-cover' and barbershop_id is not null and action='save-shop-photo') or(purpose='shop-gallery' and barbershop_id is not null and action in('save-gallery-photo','update-shop-gallery')));
create unique index gallery_operation_request on private.image_operations(actor_user_id,barbershop_id,request_id) where purpose='shop-gallery';
create table private.shop_gallery(
 barbershop_id uuid primary key references public.barbershops(id) on delete restrict,
 revision bigint not null default 0 check(revision>=0)
);
create table private.shop_gallery_image(
 id uuid primary key default gen_random_uuid(),
 barbershop_id uuid not null references private.shop_gallery(barbershop_id) on delete restrict,
 asset_id uuid not null unique,purpose text not null default 'shop-gallery' check(purpose='shop-gallery'),
 position integer not null check(position between 1 and 12),
 unique(barbershop_id,position) deferrable initially deferred,
 foreign key(asset_id,barbershop_id,purpose) references private.image_assets(id,barbershop_id,purpose) on delete restrict
);
alter table private.shop_gallery enable row level security;
alter table private.shop_gallery_image enable row level security;
revoke all on private.shop_gallery,private.shop_gallery_image from public,anon,authenticated,service_role;
create or replace function private.image_staging_insert(object_name text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from private.image_uploads u join public.profiles p on p.id=u.actor_user_id
 where u.source_key=object_name and u.actor_user_id=(select auth.uid()) and u.state='prepared' and u.expires_at>statement_timestamp()
 and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and ((u.purpose in('yape-qr','shop-cover','shop-gallery') and private.authority_current_operator(u.barbershop_id)) or(u.purpose='personal-avatar' and u.barbershop_id is null)));
$fn$;
create function private.gallery_configuration(shop uuid) returns jsonb
language sql stable security definer set search_path='' as $fn$
 select jsonb_build_object('revision',coalesce((select revision from private.shop_gallery where barbershop_id=shop),0)::text,
 'photo',case when exists(select 1 from private.shop_gallery_image where barbershop_id=shop) then 'ready' else 'absent' end,
 'images',coalesce((select jsonb_agg(jsonb_build_object('imageId',g.id,'width',a.width,'height',a.height) order by g.position)
 from private.shop_gallery_image g join private.image_assets a on a.id=g.asset_id and a.barbershop_id=g.barbershop_id and a.purpose=g.purpose and a.state='ready' where g.barbershop_id=shop),'[]'::jsonb));
$fn$;
create function private.gallery_save(actor uuid,d jsonb,metadata jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid:=(d->>'barbershopId')::uuid;request uuid:=(d->>'requestId')::uuid;expected bigint:=(d->>'expectedRevision')::bigint;
 action text:=d->>'action';q private.shop_gallery;op private.image_operations;u private.image_uploads;a private.image_assets;
 old_asset uuid;receipt jsonb;ids uuid[];actual uuid[];total integer;
begin
 perform private.booking_actor(actor);
 if shop is null or request is null or expected is null or expected<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');
 if action='save-gallery-photo' then
  perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','photoChange']);
  perform private.booking_keys(d->'photoChange',array['kind','uploadId']);
  if d->'photoChange'->>'kind'<>'replace' then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 elsif action='update-shop-gallery' then perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','change']);
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
 select * into op from private.image_operations where actor_user_id=actor and barbershop_id=shop and purpose='shop-gallery' and request_id=request for update;
 if found then
  if op.fingerprint<>d then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
  if op.state='committed' then return jsonb_build_object('kind','receipt','result',op.result);end if;
 end if;
 insert into private.shop_gallery(barbershop_id) values(shop) on conflict do nothing;
 select * into q from private.shop_gallery where barbershop_id=shop for update;
 if q.revision<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
 if action='save-gallery-photo' then
  select count(*) into total from private.shop_gallery_image where barbershop_id=shop;
  if total>=12 then raise exception using errcode='23505',message='GALLERY_LIMIT_REACHED';end if;
  select * into u from private.image_uploads where id=(d->'photoChange'->>'uploadId')::uuid and actor_user_id=actor and barbershop_id=shop and purpose='shop-gallery' for update;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  if u.expected_revision<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
  if u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
  if op.id is null then insert into private.image_operations(actor_user_id,barbershop_id,action,purpose,request_id,fingerprint) values(actor,shop,action,'shop-gallery',request,d) returning * into op;end if;
  if metadata is null then
   perform pg_advisory_xact_lock(hashtextextended('019-image-decoder-lease',0));
   update private.image_uploads set state='rejected',lease_until=null where state='validating' and lease_until<=clock_timestamp();
   if exists(select 1 from private.image_uploads where lease_until>clock_timestamp()) then raise exception using errcode='P0001',message='VALIDATION_UNAVAILABLE';end if;
   if u.state<>'prepared' and not(u.state='validating' and u.lease_until<=clock_timestamp()) then raise exception using errcode='23505',message='CONFLICT';end if;
   update private.image_uploads set state='validating',claim_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '120 seconds' where id=u.id returning * into u;
   insert into private.image_assets(barbershop_id,upload_id,claim_token,created_by,purpose,object_key) values(shop,u.id,u.claim_token,actor,'shop-gallery',shop::text||'/'||gen_random_uuid()::text||'.webp') returning * into a;
   insert into private.image_cleanup_jobs(upload_id,asset_id,bucket,object_key,reason,not_before) values(u.id,a.id,'image-assets',a.object_key,'uncommitted',clock_timestamp()+interval '10 minutes');
   return jsonb_build_object('kind','claim','claim',jsonb_build_object('uploadId',u.id,'fence',u.claim_token,'source',u.source_key,'candidate',a.object_key,'expectedBytes',u.declared_bytes,'expectedMime',u.declared_mime));
  end if;
  if u.state<>'validating' or u.lease_until<=clock_timestamp() or u.claim_token is distinct from(metadata->>'fence')::uuid then raise exception using errcode='23505',message='CONFLICT';end if;
  select * into a from private.image_assets where upload_id=u.id and claim_token=u.claim_token and state='candidate' and barbershop_id=shop and created_by=actor and purpose='shop-gallery' for update;
  if not found or metadata->>'inputMime'<>u.declared_mime then raise exception using errcode='22023',message='INVALID_IMAGE';end if;
  update private.image_assets set input_sha256=metadata->>'inputSha256',output_sha256=metadata->>'outputSha256',input_mime=metadata->>'inputMime',byte_length=(metadata->>'byteLength')::integer,width=(metadata->>'width')::integer,height=(metadata->>'height')::integer,state='ready' where id=a.id;
  insert into private.shop_gallery_image(barbershop_id,asset_id,position) values(shop,a.id,total+1);
  update private.image_uploads set state='committed',lease_until=null where id=u.id;
 elsif d->'change'->>'kind'='remove' then
  perform private.booking_keys(d->'change',array['kind','imageId']);
  delete from private.shop_gallery_image where barbershop_id=shop and id=(d->'change'->>'imageId')::uuid returning asset_id into old_asset;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  with positions as(select id,row_number() over(order by position)::integer n from private.shop_gallery_image where barbershop_id=shop)
  update private.shop_gallery_image g set position=p.n from positions p where g.id=p.id;
  perform private.image_retire(old_asset);
 elsif d->'change'->>'kind'='reorder' then
  perform private.booking_keys(d->'change',array['kind','imageIds']);
  if jsonb_typeof(d->'change'->'imageIds')<>'array' or jsonb_array_length(d->'change'->'imageIds')>12 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
  select coalesce(array_agg(value::uuid order by ordinality),array[]::uuid[]),count(distinct value) into ids,total from jsonb_array_elements_text(d->'change'->'imageIds') with ordinality;
  select coalesce(array_agg(id order by position),array[]::uuid[]) into actual from private.shop_gallery_image where barbershop_id=shop;
  if cardinality(ids)<>total or cardinality(ids)<>cardinality(actual) or not(ids<@actual and actual<@ids) then raise exception using errcode='22023',message='INVALID_INPUT';end if;
  update private.shop_gallery_image g set position=p.n from(select value,ordinality::integer n from unnest(ids) with ordinality t(value,ordinality)) p where g.id=p.value and g.barbershop_id=shop;
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
 update private.shop_gallery set revision=revision+1 where barbershop_id=shop;
 receipt:=private.gallery_configuration(shop);
 if op.id is null then insert into private.image_operations(actor_user_id,barbershop_id,action,purpose,request_id,fingerprint,state,result) values(actor,shop,action,'shop-gallery',request,d,'committed',receipt);
 else update private.image_operations set state='committed',result=receipt where id=op.id;end if;
 if action='save-gallery-photo' then update private.image_uploads set result=receipt where id=u.id;end if;
 return jsonb_build_object('kind','receipt','result',receipt);
end $fn$;
create function private.gallery_control(actor uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid:=(d->>'barbershopId')::uuid;action text:=d->>'action';u private.image_uploads;a private.image_assets;op private.image_operations;request uuid;expected bigint;
begin
 perform private.booking_actor(actor);
 if shop is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if action in('list-shop-gallery','read-gallery-photo') then
  if action='list-shop-gallery' then perform private.booking_keys(d,array['action','barbershopId','context']);else perform private.booking_keys(d,array['action','barbershopId','context','imageId']);end if;
  if d->>'context'='catalog' then
   if not exists(select 1 from public.barbershops b join public.barbershop_booking_settings s on s.barbershop_id=b.id where b.id=shop and s.publication_state in('published','paused')) then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  elsif d->>'context'='administration' then perform private.authority_assert(actor,shop,'operations',false);
  else raise exception using errcode='22023',message='INVALID_INPUT';end if;
  if action='list-shop-gallery' then return private.gallery_configuration(shop);end if;
  select x.* into a from private.shop_gallery_image g join private.image_assets x on x.id=g.asset_id and x.barbershop_id=g.barbershop_id and x.purpose=g.purpose where g.barbershop_id=shop and g.id=(d->>'imageId')::uuid and x.state='ready';
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  return jsonb_build_object('state','ready','objectKey',a.object_key,'sha256',a.output_sha256,'bytes',a.byte_length,'revision',(select revision::text from private.shop_gallery where barbershop_id=shop));
 end if;
 perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');
 if action in('save-gallery-photo','update-shop-gallery') then return private.gallery_save(actor,d);end if;
 if action='get-gallery-operation' then
  perform private.booking_keys(d,array['action','barbershopId','requestId']);
  select * into op from private.image_operations where barbershop_id=shop and actor_user_id=actor and purpose='shop-gallery' and request_id=(d->>'requestId')::uuid;
  return jsonb_build_object('state',case when op.id is null then 'not-found' else op.state end,'result',op.result);
 elsif action='prepare-gallery-upload' then
  perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','declaredFile']);perform private.booking_keys(d->'declaredFile',array['mime','bytes']);
  request:=(d->>'requestId')::uuid;expected:=(d->>'expectedRevision')::bigint;
  if request is null or expected is null or expected<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
  select * into u from private.image_uploads where barbershop_id=shop and actor_user_id=actor and purpose='shop-gallery' and request_id=request;
  if found then
   if u.fingerprint<>d then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
   if u.state<>'prepared' or u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
  else
   if(private.gallery_configuration(shop)->>'revision')::bigint<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
   if(select count(*) from private.shop_gallery_image where barbershop_id=shop)>=12 then raise exception using errcode='23505',message='GALLERY_LIMIT_REACHED';end if;
   u.id:=gen_random_uuid();
   insert into private.image_uploads(id,actor_user_id,barbershop_id,purpose,request_id,fingerprint,expected_revision,instructions_text,declared_mime,declared_bytes,source_key) values(u.id,actor,shop,'shop-gallery',request,d,expected,'shop-gallery',d->'declaredFile'->>'mime',(d->'declaredFile'->>'bytes')::integer,shop::text||'/'||u.id::text) returning * into u;
   insert into private.image_cleanup_jobs(upload_id,bucket,object_key,reason,not_before) values(u.id,'image-staging',u.source_key,'abandoned',u.expires_at+interval '10 minutes');
  end if;
  return jsonb_build_object('uploadId',u.id,'expiresAt',u.expires_at,'transfer',jsonb_build_object('bucket','image-staging','objectKey',u.source_key));
 end if;
 raise exception using errcode='22023',message='INVALID_INPUT';
exception when invalid_text_representation or numeric_value_out_of_range or not_null_violation or check_violation then raise exception using errcode='22023',message='INVALID_INPUT';
end $fn$;
create function public.gallery_command(p_actor_id uuid,p_data jsonb) returns jsonb language sql security definer set search_path='' as $fn$ select private.gallery_control(p_actor_id,p_data); $fn$;
create function public.gallery_publish(p_actor_id uuid,p_command jsonb,p_metadata jsonb) returns jsonb language sql security definer set search_path='' as $fn$ select private.gallery_save(p_actor_id,p_command,p_metadata); $fn$;
revoke all on function public.gallery_command(uuid,jsonb),public.gallery_publish(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.gallery_command(uuid,jsonb),public.gallery_publish(uuid,jsonb,jsonb) to service_role;
revoke all on function private.gallery_configuration(uuid),private.gallery_control(uuid,jsonb),private.gallery_save(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
alter table private.shop_gallery owner to postgres;
alter table private.shop_gallery_image owner to postgres;
alter function private.gallery_configuration(uuid) owner to postgres;
alter function private.gallery_control(uuid,jsonb) owner to postgres;
alter function private.gallery_save(uuid,jsonb,jsonb) owner to postgres;
alter function public.gallery_command(uuid,jsonb) owner to postgres;
alter function public.gallery_publish(uuid,jsonb,jsonb) owner to postgres;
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
    if exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id) or exists(select 1 from private.personal_profile_image where asset_id=j.asset_id) or exists(select 1 from private.shop_main_image where asset_id=j.asset_id) or exists(select 1 from private.shop_gallery_image where asset_id=j.asset_id) then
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
    update private.image_assets set state='deleted' where id=j.asset_id and state='deleting' and not exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id) and not exists(select 1 from private.personal_profile_image where asset_id=j.asset_id) and not exists(select 1 from private.shop_main_image where asset_id=j.asset_id) and not exists(select 1 from private.shop_gallery_image where asset_id=j.asset_id);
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
