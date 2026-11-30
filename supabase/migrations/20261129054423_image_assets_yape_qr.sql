-- 019: private, context-authorized image lifecycle. Local implementation only.
begin;
create table private.image_uploads (
 id uuid primary key default gen_random_uuid(),
 actor_user_id uuid not null references public.profiles(id) on delete restrict,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 purpose text not null default 'yape-qr' check(purpose='yape-qr'),
 request_id uuid not null, fingerprint jsonb not null,
 expected_revision bigint not null check(expected_revision>=0),
 instructions_text text not null check(length(instructions_text) between 1 and 2000),
 declared_mime text not null check(declared_mime in('image/png','image/jpeg','image/webp')),
 declared_bytes integer not null check(declared_bytes between 1 and 5242880),
 source_key text not null unique,
 state text not null default 'prepared' check(state in('prepared','validating','committed','rejected','expired','cancelled')),
 expires_at timestamptz not null default clock_timestamp()+interval '10 minutes',
 claim_token uuid, lease_until timestamptz,
 result jsonb, created_at timestamptz not null default clock_timestamp(),
 unique(actor_user_id,barbershop_id,request_id), unique(id,barbershop_id)
);
-- A global validation lease bounds simultaneous WASM expansion in this local
-- backend. Expired leases are fenced and retired before another claim is issued.
create unique index image_one_decoder on private.image_uploads((true)) where state='validating';
create index image_upload_expiry on private.image_uploads(expires_at) where state in('prepared','validating');
create index image_upload_tenant on private.image_uploads(barbershop_id,actor_user_id);
create table private.image_assets (
 id uuid primary key default gen_random_uuid(),
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 upload_id uuid not null, claim_token uuid not null,
 created_by uuid not null references public.profiles(id) on delete restrict,
 purpose text not null default 'yape-qr' check(purpose='yape-qr'),
 object_key text not null unique,
 state text not null default 'candidate' check(state in('candidate','ready','retired','deleting','deleted')),
 input_sha256 text, output_sha256 text, input_mime text,
 byte_length integer, width integer, height integer,
 created_at timestamptz not null default clock_timestamp(),
 foreign key(upload_id,barbershop_id) references private.image_uploads(id,barbershop_id),
 unique(id,barbershop_id), unique(upload_id,claim_token),
 check(input_sha256 is null or input_sha256 ~ '^[a-f0-9]{64}$'),
 check(output_sha256 is null or output_sha256 ~ '^[a-f0-9]{64}$'),
 check(input_mime is null or input_mime in('image/png','image/jpeg','image/webp')),
 check(byte_length is null or byte_length between 1 and 5242880),
 check(width is null or width between 128 and 4096),
 check(height is null or height between 128 and 4096),
 check(width is null or height is null or width::bigint*height<=4194304),
 check(state<>'ready' or (input_sha256 is not null and output_sha256 is not null and input_mime is not null and byte_length is not null and width is not null and height is not null))
);
create unique index image_ready_upload on private.image_assets(upload_id) where state='ready';
create index image_asset_tenant on private.image_assets(barbershop_id);
create table private.shop_yape_qr (
 barbershop_id uuid primary key references public.barbershops(id) on delete restrict,
 asset_id uuid, instructions_text text, instructions_sha256 text,
 revision bigint not null default 0 check(revision>=0),
 updated_by uuid references public.profiles(id) on delete restrict,
 updated_at timestamptz not null default clock_timestamp(),
 foreign key(asset_id,barbershop_id) references private.image_assets(id,barbershop_id) on delete restrict,
 check((asset_id is null and instructions_text is null and instructions_sha256 is null) or (asset_id is not null and length(instructions_text)>0 and instructions_sha256 ~ '^[a-f0-9]{64}$'))
);
create index shop_qr_asset on private.shop_yape_qr(asset_id) where asset_id is not null;
create table private.image_cleanup_jobs (
 id uuid primary key default gen_random_uuid(),
 upload_id uuid references private.image_uploads(id) on delete restrict,
 asset_id uuid references private.image_assets(id) on delete restrict,
 bucket text not null check(bucket in('image-staging','image-assets')),
 object_key text not null, reason text not null,
 not_before timestamptz not null,
 attempts integer not null default 0 check(attempts>=0),
 state text not null default 'pending' check(state in('pending','processing','tombstone','failed')),
 lease_token uuid, lease_until timestamptz, error_code text,
 unique(bucket,object_key)
);
create index image_cleanup_due on private.image_cleanup_jobs(not_before) where state in('pending','tombstone','processing');
create index image_cleanup_asset on private.image_cleanup_jobs(asset_id);
create index image_cleanup_upload on private.image_cleanup_jobs(upload_id);
create table private.image_operations (
 id uuid primary key default gen_random_uuid(),
 actor_user_id uuid not null references public.profiles(id) on delete restrict,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 action text not null check(action='save-yape-configuration'),
 request_id uuid not null, fingerprint jsonb not null,
 state text not null default 'pending' check(state in('pending','committed')),
 result jsonb, created_at timestamptz not null default clock_timestamp(),
 unique(actor_user_id,barbershop_id,action,request_id),
 check(state<>'committed' or result is not null)
);
alter table private.image_uploads enable row level security;
alter table private.image_assets enable row level security;
alter table private.shop_yape_qr enable row level security;
alter table private.image_cleanup_jobs enable row level security;
alter table private.image_operations enable row level security;
revoke all on private.image_uploads,private.image_assets,private.shop_yape_qr,private.image_cleanup_jobs,private.image_operations from public,anon,authenticated,service_role;

create function private.image_retire(target uuid, delay interval default interval '5 minutes') returns void
language plpgsql security definer set search_path='' as $fn$
declare a private.image_assets;
begin
 update private.image_assets set state='retired' where id=target and state in('candidate','ready') returning * into a;
 if found then
  insert into private.image_cleanup_jobs(upload_id,asset_id,bucket,object_key,reason,not_before)
  values(a.upload_id,a.id,'image-assets',a.object_key,'retired',clock_timestamp()+delay)
  on conflict(bucket,object_key) do update set not_before=excluded.not_before,state='pending',reason='retired';
 end if;
end $fn$;
create function private.image_care_changed() returns trigger
language plpgsql security definer set search_path='' as $fn$
declare previous uuid;
begin
 if TG_OP='UPDATE' and new.no_show_tolerance_min is not distinct from old.no_show_tolerance_min and new.yape_instructions is not distinct from old.yape_instructions then return null;end if;
 insert into private.shop_yape_qr(barbershop_id) values(new.barbershop_id) on conflict do nothing;
 select asset_id into previous from private.shop_yape_qr where barbershop_id=new.barbershop_id for update;
 update private.shop_yape_qr set revision=revision+1,updated_at=clock_timestamp() where barbershop_id=new.barbershop_id;
 if previous is not null and exists(select 1 from private.shop_yape_qr where barbershop_id=new.barbershop_id and instructions_text is distinct from new.yape_instructions) then
  update private.shop_yape_qr set asset_id=null,instructions_text=null,instructions_sha256=null where barbershop_id=new.barbershop_id;
  perform private.image_retire(previous);
 end if;
 return null;
end $fn$;
create trigger image_care_revision after insert or update on private.care_settings for each row execute function private.image_care_changed();

create function private.image_configuration(shop uuid) returns jsonb
language sql stable security definer set search_path='' as $fn$
 select jsonb_build_object('barbershopId',shop,'revision',coalesce(q.revision,0)::text,
 'noShowToleranceMin',coalesce(c.no_show_tolerance_min,10),'yapeInstructions',c.yape_instructions,
 'qr',case when a.state='ready' and q.instructions_text=c.yape_instructions then 'ready' else 'absent' end,'capability',true)
 from (select 1) seed left join private.care_settings c on c.barbershop_id=shop
 left join private.shop_yape_qr q on q.barbershop_id=shop left join private.image_assets a on a.id=q.asset_id;
$fn$;
create function private.image_staging_insert(object_name text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from private.image_uploads u join public.profiles p on p.id=u.actor_user_id
 where u.source_key=object_name and u.actor_user_id=(select auth.uid()) and u.state='prepared'
 and u.expires_at>statement_timestamp() and private.authority_current_operator(u.barbershop_id)
 and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
$fn$;
revoke all on function private.image_staging_insert(text) from public,anon,authenticated,service_role;
grant execute on function private.image_staging_insert(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('image-staging','image-staging',false,5242880,array['image/png','image/jpeg','image/webp']),
 ('image-assets','image-assets',false,5242880,array['image/png']);
create policy image_staging_insert on storage.objects for insert to authenticated
 with check(bucket_id='image-staging' and private.image_staging_insert(name));

create function private.image_read(actor uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid; r public.reservations; c private.booking_care; q private.shop_yape_qr; a private.image_assets; instructions text;
begin
 perform private.booking_actor(actor);
 if d->>'context'='administration' then
  perform private.booking_keys(d,array['action','context','barbershopId']);shop:=(d->>'barbershopId')::uuid;
  perform private.authority_assert(actor,shop,'operations',false);
 elsif d->>'context'='reservation' then
  perform private.booking_keys(d,array['action','context','reservationId']);
  select * into r from public.reservations where id=(d->>'reservationId')::uuid;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  perform private.care_command(actor,jsonb_build_object('command','read','reservationId',r.id));
  shop:=r.barbershop_id;
  select * into c from private.booking_care where reservation_id=r.id;
  if not found or r.state<>'confirmed' or c.method<>'yape' or c.payment_status<>'pending' or c.attendance in('cancelled','no-show') then return jsonb_build_object('state','not-payable');end if;
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
 select yape_instructions into instructions from private.care_settings where barbershop_id=shop;
 if d->>'context'='reservation' and instructions is distinct from c.yape_instructions_snapshot then return jsonb_build_object('state','instructions-changed');end if;
 select * into q from private.shop_yape_qr where barbershop_id=shop;
 select * into a from private.image_assets where id=q.asset_id and barbershop_id=shop;
 if a.id is null or a.state<>'ready' or instructions is null or q.instructions_text is distinct from instructions or q.instructions_sha256<>encode(extensions.digest(convert_to(instructions,'UTF8'),'sha256'),'hex') then return jsonb_build_object('state','absent');end if;
 return jsonb_build_object('state','ready','objectKey',a.object_key,'sha256',a.output_sha256,'bytes',a.byte_length,'revision',q.revision::text);
end $fn$;

create function private.image_control(actor uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare action text:=d->>'action'; shop uuid; request uuid; u private.image_uploads;
 q private.shop_yape_qr; op private.image_operations; old_asset uuid; asset uuid;
 v_revision bigint; instructions text;
begin
 perform private.booking_actor(actor);
 if jsonb_typeof(d) is distinct from 'object' then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if action='read-yape-qr' then return private.image_read(actor,d);end if;
 if action in('get-upload-state','cancel-upload') then
  if action='get-upload-state' then perform private.booking_keys(d,array['action','uploadId']);else perform private.booking_keys(d,array['action','uploadId','requestId']);end if;
  select * into u from private.image_uploads where id=(d->>'uploadId')::uuid and actor_user_id=actor;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;shop:=u.barbershop_id;
 else shop:=(d->>'barbershopId')::uuid;end if;
 if shop is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if action in('get-yape-configuration','get-upload-state','get-operation-state') then
  perform private.authority_assert(actor,shop,'operations',false);
 else perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');end if;
 if action='get-yape-configuration' then
  perform private.booking_keys(d,array['action','barbershopId']);return private.image_configuration(shop);
 elsif action='get-upload-state' then
  return jsonb_build_object('uploadId',u.id,'state',case when u.state='prepared' and u.expires_at<clock_timestamp() then 'expired' else u.state end,'result',u.result);
 elsif action='get-operation-state' then
  perform private.booking_keys(d,array['action','barbershopId','requestId']);
  select o.* into op from private.image_operations o where o.actor_user_id=actor and o.barbershop_id=shop and o.request_id=(d->>'requestId')::uuid and o.action='save-yape-configuration';
  return jsonb_build_object('state',case when op.id is null then 'not-found' else op.state end,'result',op.result);
 elsif action='cancel-upload' then
  update private.image_uploads set state='cancelled',lease_until=null where id=u.id and state in('prepared','validating');
  return jsonb_build_object('state',(select state from private.image_uploads where id=u.id),'result',u.result);
 elsif action='prepare-upload' then
  perform private.booking_keys(d,array['action','barbershopId','requestId','expectedRevision','proposedSettings','declaredFile']);
  perform private.booking_keys(d->'proposedSettings',array['noShowToleranceMin','yapeInstructions']);
  perform private.booking_keys(d->'declaredFile',array['mime','bytes']);
  request:=(d->>'requestId')::uuid;v_revision:=(d->>'expectedRevision')::bigint;
  instructions:=nullif(btrim(d->'proposedSettings'->>'yapeInstructions'),'');
  if request is null or v_revision<0 or instructions is null or length(instructions)>2000 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
  select * into u from private.image_uploads where actor_user_id=actor and barbershop_id=shop and request_id=request;
  if found then
   if u.fingerprint<>d then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
   if u.state<>'prepared' or u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
  end if;
  -- The revision query is separate from UUID variables; no generated storage path
  -- or identity supplied by the user is accepted.
  if u.id is null then
   if coalesce((select q1.revision from private.shop_yape_qr q1 where q1.barbershop_id=shop),0)<>v_revision then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
   u.id:=gen_random_uuid();
   insert into private.image_uploads(id,actor_user_id,barbershop_id,request_id,fingerprint,expected_revision,instructions_text,declared_mime,declared_bytes,source_key)
   values(u.id,actor,shop,request,d,v_revision,instructions,d->'declaredFile'->>'mime',(d->'declaredFile'->>'bytes')::integer,shop::text||'/'||u.id::text)
   returning * into u;
   insert into private.image_cleanup_jobs(upload_id,bucket,object_key,reason,not_before)
   values(u.id,'image-staging',u.source_key,'abandoned',u.expires_at+interval '10 minutes');
  end if;
  return jsonb_build_object('uploadId',u.id,'expiresAt',u.expires_at,'transfer',jsonb_build_object('bucket','image-staging','objectKey',u.source_key),'maxBytes',5242880);
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
exception when invalid_text_representation or numeric_value_out_of_range or not_null_violation or check_violation then raise exception using errcode='22023',message='INVALID_INPUT';
end $fn$;

-- Every save (including keep/remove without an upload) has an atomic receipt.
create function private.image_save(actor uuid,command jsonb,metadata jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare shop uuid:=(command->>'barbershopId')::uuid; request uuid:=(command->>'requestId')::uuid;
 expected bigint:=(command->>'expectedRevision')::bigint; change text:=command->'qrChange'->>'kind';
 op private.image_operations; q private.shop_yape_qr; u private.image_uploads; a private.image_assets;
 old_asset uuid; cfg jsonb; receipt jsonb; instructions text;
begin
 perform private.booking_keys(command,array['action','barbershopId','requestId','expectedRevision','settings','qrChange']);
 perform private.booking_keys(command->'settings',array['noShowToleranceMin','yapeInstructions']);
 if command->>'action'<>'save-yape-configuration' or request is null or expected<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 perform private.authority_lock(shop);perform private.authority_assert(actor,shop,'operations');
 select * into op from private.image_operations where actor_user_id=actor and barbershop_id=shop and action='save-yape-configuration' and request_id=request for update;
 if found then
  if op.fingerprint<>command then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
  if op.state='committed' then return jsonb_build_object('kind','receipt','result',op.result);end if;
 end if;
 insert into private.shop_yape_qr(barbershop_id) values(shop) on conflict do nothing;
 select * into q from private.shop_yape_qr where barbershop_id=shop for update;
 if q.revision<>expected then raise exception using errcode='23505',message='REVISION_CONFLICT';end if;
 instructions:=nullif(btrim(command->'settings'->>'yapeInstructions'),'');
 old_asset:=q.asset_id;
 if change='keep' then
  perform private.booking_keys(command->'qrChange',array['kind']);
  if q.asset_id is not null and q.instructions_text is distinct from instructions then raise exception using errcode='23505',message='PAYMENT_CONTEXT_CHANGED';end if;
 elsif change='remove' then
  perform private.booking_keys(command->'qrChange',array['kind','confirmed']);
  if command->'qrChange'->'confirmed' is distinct from 'true'::jsonb then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 elsif change='replace' then
  perform private.booking_keys(command->'qrChange',array['kind','uploadId']);
  select * into u from private.image_uploads where id=(command->'qrChange'->>'uploadId')::uuid and barbershop_id=shop and actor_user_id=actor for update;
  if not found then raise exception using errcode='P0002',message='NOT_AVAILABLE';end if;
  if u.instructions_text is distinct from instructions or instructions is null or u.expected_revision<>expected then raise exception using errcode='23505',message='PAYMENT_CONTEXT_CHANGED';end if;
  if u.expires_at<=clock_timestamp() then raise exception using errcode='P0001',message='UPLOAD_EXPIRED';end if;
 else raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if op.id is null then
  insert into private.image_operations(actor_user_id,barbershop_id,action,request_id,fingerprint)
  values(actor,shop,'save-yape-configuration',request,command) returning * into op;
 end if;
 if change='replace' and metadata is null then
  -- Serialize validation globally, without increasing worker memory budgets.
  perform pg_advisory_xact_lock(hashtextextended('019-image-decoder-lease',0));
  update private.image_uploads set state='rejected',lease_until=null where state='validating' and lease_until<=clock_timestamp();
  if exists(select 1 from private.image_uploads where state='validating') then raise exception using errcode='P0001',message='VALIDATION_UNAVAILABLE';end if;
  if u.state<>'prepared' then raise exception using errcode='23505',message='CONFLICT';end if;
  update private.image_uploads set state='validating',claim_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '120 seconds' where id=u.id returning * into u;
  a.id:=gen_random_uuid();
  insert into private.image_assets(id,barbershop_id,upload_id,claim_token,created_by,object_key)
  values(a.id,shop,u.id,u.claim_token,actor,shop::text||'/'||a.id::text||'.png') returning * into a;
  insert into private.image_cleanup_jobs(upload_id,asset_id,bucket,object_key,reason,not_before)
  values(u.id,a.id,'image-assets',a.object_key,'uncommitted',clock_timestamp()+interval '10 minutes');
  return jsonb_build_object('kind','claim','claim',jsonb_build_object('uploadId',u.id,'fence',u.claim_token,'source',u.source_key,'candidate',a.object_key,'expectedBytes',u.declared_bytes,'expectedMime',u.declared_mime));
 end if;
 if change='replace' then
  if u.state<>'validating' or u.lease_until<=clock_timestamp() or u.claim_token is distinct from (metadata->>'fence')::uuid then raise exception using errcode='23505',message='CONFLICT';end if;
  select * into a from private.image_assets where upload_id=u.id and claim_token=u.claim_token and state='candidate' for update;
  if not found or metadata->>'inputMime'<>u.declared_mime then raise exception using errcode='22023',message='INVALID_IMAGE';end if;
  update private.image_assets set input_sha256=metadata->>'inputSha256',output_sha256=metadata->>'outputSha256',
   input_mime=metadata->>'inputMime',byte_length=(metadata->>'byteLength')::integer,width=(metadata->>'width')::integer,height=(metadata->>'height')::integer,state='ready' where id=a.id;
 end if;
 cfg:=private.care_command(actor,jsonb_build_object('command','configure','barbershopId',shop,'requestId',request,
  'noShowToleranceMin',command->'settings'->'noShowToleranceMin','yapeInstructions',command->'settings'->'yapeInstructions'));
 if change='replace' then
  update private.shop_yape_qr set asset_id=a.id,instructions_text=cfg->>'yapeInstructions',instructions_sha256=encode(extensions.digest(convert_to(cfg->>'yapeInstructions','UTF8'),'sha256'),'hex'),revision=revision+1,updated_by=actor,updated_at=clock_timestamp() where barbershop_id=shop;
  if old_asset is not null and old_asset<>a.id then perform private.image_retire(old_asset);end if;
 elsif change='remove' and old_asset is not null then
  update private.shop_yape_qr set asset_id=null,instructions_text=null,instructions_sha256=null,revision=revision+1,updated_by=actor,updated_at=clock_timestamp() where barbershop_id=shop;
  perform private.image_retire(old_asset);
 end if;
 receipt:=private.image_configuration(shop);
 update private.image_operations set state='committed',result=receipt where id=op.id;
 if change='replace' then update private.image_uploads set state='committed',lease_until=null,result=receipt where id=u.id;end if;
 return jsonb_build_object('kind','receipt','result',receipt);
end $fn$;

create function public.image_command(p_actor_id uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
begin
 if p_data->>'action'='save-yape-configuration' then return private.image_save(p_actor_id,p_data);end if;
 return private.image_control(p_actor_id,p_data);
end $fn$;
create function public.image_publish(p_actor_id uuid,p_command jsonb,p_metadata jsonb) returns jsonb
language sql security definer set search_path='' as $fn$
 select private.image_save(p_actor_id,p_command,p_metadata);$fn$;
create function public.image_fail(p_actor_id uuid,p_upload_id uuid,p_fence uuid) returns void
language plpgsql security definer set search_path='' as $fn$
begin
 update private.image_uploads set state='rejected',lease_until=null where id=p_upload_id and actor_user_id=p_actor_id and claim_token=p_fence and state='validating';
 -- Candidate/staging jobs already exist even if this request never arrives.
end $fn$;
create function public.image_cleanup(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare j private.image_cleanup_jobs; a private.image_assets; items jsonb:='[]'::jsonb; token uuid; failures integer;
begin
 if p_data->>'action'='claim' then
  perform private.booking_keys(p_data,array['action']);
  for j in select * from private.image_cleanup_jobs where state in('pending','tombstone','processing') and not_before<=clock_timestamp()
   and (lease_until is null or lease_until<=clock_timestamp()) order by not_before,id for update skip locked limit 20 loop
   if j.asset_id is not null then
    select * into a from private.image_assets where id=j.asset_id for update;
    if exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id) then
     update private.image_cleanup_jobs set not_before=clock_timestamp()+interval '5 minutes' where id=j.id;continue;
    end if;
   end if;
   if exists(select 1 from private.image_uploads where id=j.upload_id and state='validating' and lease_until>clock_timestamp()) then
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
    update private.image_assets set state='deleted' where id=j.asset_id and state='deleting' and not exists(select 1 from private.shop_yape_qr where asset_id=j.asset_id);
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
revoke all on function private.image_retire(uuid,interval),private.image_care_changed(),private.image_configuration(uuid),private.image_read(uuid,jsonb),private.image_control(uuid,jsonb),private.image_save(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.image_command(uuid,jsonb),public.image_publish(uuid,jsonb,jsonb),public.image_fail(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.image_command(uuid,jsonb),public.image_publish(uuid,jsonb,jsonb),public.image_fail(uuid,uuid,uuid) to service_role;
revoke all on function public.image_cleanup(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.image_cleanup(jsonb) to service_role;
notify pgrst,'reload schema';
commit;
