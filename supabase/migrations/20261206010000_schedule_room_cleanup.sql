-- Server-side cleanup runs even when no Galaxy user opens the app.
-- Supabase Cron executes this database function every 15 minutes.

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'galaxy-expired-room-purge',
  '*/15 * * * *',
  $$ select public.galaxy_purge_expired_rooms(); $$
);

-- Keep Cron run history bounded so monitoring data cannot grow forever.
select cron.schedule(
  'galaxy-cron-history-purge',
  '15 4 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '14 days'; $$
);
