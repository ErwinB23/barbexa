-- Explicit operator-only local integration contract; no test fixtures are created.
begin read only;
do $test$
declare n integer; t text;
begin
 foreach t in array array['image_uploads','image_assets','shop_yape_qr','image_cleanup_jobs','image_operations'] loop
  if to_regclass('private.'||t) is null then raise exception 'MISSING_IMAGE_TABLE: %',t;end if;
  if not(select relrowsecurity from pg_class where oid=to_regclass('private.'||t)) then raise exception 'MISSING_RLS';end if;
  if has_table_privilege('authenticated','private.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'METADATA_EXPOSED';end if;
 end loop;
 select count(*) into n from storage.buckets where id in('image-staging','image-assets') and not public and file_size_limit=5242880;
 if n<>2 then raise exception 'MISSING_PRIVATE_BUCKETS';end if;
 if has_function_privilege('authenticated','public.image_command(uuid,jsonb)','EXECUTE') or has_function_privilege('anon','public.image_command(uuid,jsonb)','EXECUTE') then raise exception 'PRIVILEGED_RPC_EXPOSED';end if;
 if not has_function_privilege('service_role','public.image_command(uuid,jsonb)','EXECUTE') then raise exception 'SERVICE_BRIDGE_MISSING';end if;
end $test$;
rollback;
