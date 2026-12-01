-- The weather forecast for planning (feature 12): MET Norway's
-- Locationforecast for the park, fetched by the weather-forecast Edge
-- Function and kept here. Phones never call MET Norway themselves, and
-- the forecast is asked for again only once it has expired: at least
-- three hours, MET Norway's rule outside the Nordics. Planning only:
-- whether an activity runs is decided on the gust measured at the tower.

create table public.weather_forecast (
  id smallint primary key default 1 check (id = 1), -- one row: the park
  points jsonb not null default '[]' check (jsonb_typeof(points) = 'array'),
  updated_at timestamptz, -- when MET Norway made the forecast
  fetched_at timestamptz, -- when the function last got it (or heard "not modified")
  expires_at timestamptz not null default '-infinity', -- not asked for again before
  last_modified text check (last_modified is null or length(last_modified) <= 100),
  claimed_at timestamptz -- a refresh in progress
);
insert into public.weather_forecast (id) values (1);

revoke all on public.weather_forecast from anon, authenticated;
grant select on public.weather_forecast to authenticated;
grant select, update on public.weather_forecast to service_role;
alter table public.weather_forecast enable row level security;

create policy weather_forecast_read on public.weather_forecast
  for select to authenticated
  using ((select private.is_active_staff()));

-- One refresh at a time: the function claims the row before it calls
-- MET Norway. True only when the kept forecast has expired and nobody
-- claimed it in the last minute (a refresh that died lets go by itself).
create function public.claim_weather_refresh()
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with claimed as (
    update public.weather_forecast
    set claimed_at = now()
    where id = 1
      and expires_at <= now()
      and (claimed_at is null or claimed_at < now() - interval '1 minute')
    returning 1
  )
  select exists (select 1 from claimed);
$$;

revoke all on function public.claim_weather_refresh() from public, anon, authenticated;
grant execute on function public.claim_weather_refresh() to service_role;
