-- PREPARATION ONLY. Not a migration and never executed by db push.
-- Requires separately authorized extensions, Vault entries and Edge deployment.
begin;
do $guard$
begin
  if current_setting('barbexa.production_change_authorized',true) is distinct from 'yes' then
    raise exception 'PRODUCTION_CHANGE_NOT_AUTHORIZED';
  end if;
end $guard$;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
-- The queue contains Authorization headers. Only the administrative scheduler
-- may enqueue/read requests or decrypt Vault; application roles need neither.
revoke all on schema vault,net from public,anon,authenticated,service_role;
revoke all on all tables in schema vault,net from public,anon,authenticated,service_role;
revoke all on all sequences in schema vault,net from public,anon,authenticated,service_role;
revoke execute on all functions in schema vault,net from public,anon,authenticated,service_role;
-- Create the secrets privately before running this operation. Never paste values here.
do $guard$
begin
  if (select count(*) from vault.decrypted_secrets where name in ('barbexa_service_role_jwt','barbexa_image_maintenance_secret')) <> 2 then
    raise exception 'MAINTENANCE_VAULT_ENTRIES_REQUIRED';
  end if;
  if not exists(select 1 from vault.decrypted_secrets where name='barbexa_image_maintenance_secret' and length(decrypted_secret) between 32 and 128) then
    raise exception 'MAINTENANCE_SECRET_INVALID';
  end if;
  if exists(select 1 from cron.job where jobname='barbexa-image-cleanup' and username<>current_user) then
    raise exception 'MAINTENANCE_JOB_OWNERSHIP_CONFLICT';
  end if;
end $guard$;
select cron.schedule('barbexa-image-cleanup','*/5 * * * *',$job$
  select net.http_post(
    url := 'https://vuoncrtkkkquvddunrxx.supabase.co/functions/v1/image-command',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='barbexa_service_role_jwt'),
      'apikey',(select decrypted_secret from vault.decrypted_secrets where name='barbexa_service_role_jwt'),
      'X-Image-Maintenance','scheduled-cleanup',
      'X-Image-Maintenance-Secret',(select decrypted_secret from vault.decrypted_secrets where name='barbexa_image_maintenance_secret')
    ),
    body := '{"action":"cleanup"}'::jsonb,
    timeout_milliseconds := 100000
  );
$job$);
commit;
