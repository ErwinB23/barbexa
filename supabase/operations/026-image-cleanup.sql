-- RETIRED 30/11/2026. Not a migration. Historical proposal remains in Git.
-- Managed extension ACL cannot meet the security contract. Use workers/barbexa-maintenance.
do $guard$
begin
  raise exception 'MAINTENANCE_MOVED_TO_CLOUDFLARE_WORKERS';
end $guard$;
