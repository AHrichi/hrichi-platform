-- One nudge to the whole team (ADR-0068): "Emergency meeting", said once.
--
-- It is one nudge a person, as before, so each answers their own; `round`
-- ties together those that were sent at once.
--
-- The `notices` function from before still sends these: its title then says
-- "nudged you" instead of "to the whole team".

alter table private.nudge add column round uuid;

-- How many times this person nudged in the last hour. The whole team at
-- once counts as one.
create function private.nudges_this_hour(person uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct coalesce(n.round, n.id)) from private.nudge n
  where n.sender = person and n.at > now() - interval '1 hour';
$$;

-- As before, but for how the forty are counted.
create or replace function private.send_nudge(
  target uuid, kind text, words text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made private.nudge%rowtype;
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if send_nudge.target = me
    or not private.active_staff(send_nudge.target) then
    raise exception 'no-such-teammate' using errcode = 'P0002';
  end if;
  -- Two taps at once count as two, not as one each.
  perform pg_advisory_xact_lock(hashtextextended('nudge:' || me::text, 0));
  if exists (
    select 1 from private.nudge n
    where n.sender = me and n.target = send_nudge.target
      and n.at > now() - interval '30 seconds'
  ) then
    raise exception 'too-soon' using errcode = 'P0001';
  end if;
  if private.nudges_this_hour(me) >= 40 then
    raise exception 'too-many' using errcode = 'P0001';
  end if;
  delete from private.nudge n where n.at < now() - interval '7 days';
  insert into private.nudge (sender, target, kind, words)
  values (me, send_nudge.target, send_nudge.kind, send_nudge.words)
  returning * into made;
  perform private.tell_person(made.target, jsonb_strip_nulls(
    jsonb_build_object(
      'kind', made.kind, 'words', made.words, 'nudge', made.id, 'who', me,
      'from',
      (select s.full_name from public.staff s where s.user_id = me))));
  return jsonb_build_object(
    'id', made.id, 'at', made.at,
    'hears', private.hears_nudges(made.target));
end;
$$;

-- To everyone else whose role opens the app (`opens` in teammates()): one of
-- the five, or words from the lists, never both. Once a minute. It reaches
-- someone nudged a moment ago too: what is for everyone leaves nobody out.
create function public.nudge_team(kind text, words uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  said text;
  this_round uuid := gen_random_uuid();
  told integer;
  rings integer;
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if num_nonnulls(nudge_team.kind, nudge_team.words) <> 1 then
    raise exception 'bad-nudge' using errcode = '22023';
  end if;
  if nudge_team.words is not null then
    select w.words into said from private.nudge_words w
    where w.id = nudge_team.words and (w.everyone or w.writer = me);
    if said is null then
      raise exception 'no-such-words' using errcode = 'P0002';
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('nudge:' || me::text, 0));
  if exists (
    select 1 from private.nudge n
    where n.sender = me and n.round is not null
      and n.at > now() - interval '1 minute'
  ) then
    raise exception 'too-soon' using errcode = 'P0001';
  end if;
  if private.nudges_this_hour(me) >= 40 then
    raise exception 'too-many' using errcode = 'P0001';
  end if;
  delete from private.nudge n where n.at < now() - interval '7 days';
  insert into private.nudge (sender, target, kind, words, round)
  select me, s.user_id, coalesce(nudge_team.kind, 'own'), said, this_round
  from public.staff s
  where s.active and s.user_id <> me
    and (private.staff_may(s.user_id, 'build.record')
      or private.staff_may(s.user_id, 'build.manage'));
  get diagnostics told = row_count;
  if told = 0 then
    raise exception 'no-such-teammate' using errcode = 'P0002';
  end if;
  -- As tell_person does, but asking for one delivery, not one a person.
  begin
    insert into private.push_notice (topic, facts, person)
    select 'nudges',
      jsonb_strip_nulls(jsonb_build_object(
        'kind', n.kind, 'words', n.words, 'nudge', n.id, 'who', me,
        'from', f.full_name, 'everyone', true)),
      n.target
    from private.nudge n
    join public.staff f on f.user_id = n.sender
    where n.round = this_round and private.hears_nudges(n.target);
    get diagnostics rings = row_count;
    -- claim_notices() hands out twenty at a time.
    perform private.nudge_notices()
    from generate_series(1, ceil(rings / 20.0)::integer);
  exception when others then
    raise warning 'nudge_team: %', sqlerrm;
  end;
  return jsonb_build_object('round', this_round, 'at', now(), 'told', told);
end;
$$;

-- As before, with the round, and the last fifty times someone nudged
-- instead of fifty rows: a team's worth of them would hide the others.
drop function public.my_nudges();
create function public.my_nudges()
returns table (
  id uuid,
  kind text,
  sender uuid,
  sender_name text,
  target uuid,
  target_name text,
  at timestamptz,
  answer text,
  answered_at timestamptz,
  words text,
  round uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.kind, l.sender, f.full_name, l.target, t.full_name, l.at,
    l.answer, l.answered_at, l.words, l.round
  from (
    select n.*,
      dense_rank() over (order by n.at desc, coalesce(n.round, n.id)) as nth
    from private.nudge n
    where (select private.is_active_staff())
      and (n.target = (select auth.uid()) or n.sender = (select auth.uid()))
      and n.at > now() - interval '24 hours'
  ) l
  join public.staff f on f.user_id = l.sender
  join public.staff t on t.user_id = l.target
  where l.nth <= 50
  order by l.nth, t.full_name;
$$;

revoke all on function private.nudges_this_hour(uuid)
  from public, anon, authenticated;
revoke all on function public.nudge_team(text, uuid), public.my_nudges()
  from public, anon;
grant execute on function public.nudge_team(text, uuid), public.my_nudges()
  to authenticated;
