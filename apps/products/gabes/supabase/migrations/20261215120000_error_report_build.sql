-- Error reports say which build of the app they came from: the commit and
-- the day the build was stamped with (tools/scripts/stamp-build.mjs), or
-- "dev". Reports from before have none.

alter table public.error_report
  add column build text
    check (build is null or build ~ '^[A-Za-z0-9_.+ -]{1,40}$');
