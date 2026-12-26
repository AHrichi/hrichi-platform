-- Nudges in the team's own words (ADR-0067): beside the five everyone has,
-- each person keeps a list of what they often say ("Come to the park"), and
-- whoever manages the staff can add some for the whole team.
--
-- They are read as they were written, in one language. Like the nudges
-- themselves they are in the private schema: not in the API, the audit log
-- or the backups.
--
-- Deploy the `notices` function before this: the one from before says
-- "hello" for a nudge in one's own words.

create table private.nudge_words (
  id uuid primary key default gen_random_uuid(),
  writer uuid not null references public.staff (user_id) on delete cascade,
  words text not null
    check (char_length(words) between 1 and 80 and words !~ '[[:cntrl:]]'),
  -- For the whole team, or only for who wrote it.
  everyone boolean not null default false,
  at timestamptz not null default now()
);
create unique index nudge_words_writer_idx
  on private.nudge_words (writer, lower(words));
revoke all on private.nudge_words from public, anon, authenticated;

-- What was said stays with the nudge: deleting it from a list, or writing
-- another, changes nothing that was sent.
alter table private.nudge
  add column words text,
  drop constraint nudge_kind_check;
alter table private.nudge
  add constraint nudge_kind_check
    check (kind in ('hello', 'call', 'come', 'where', 'ok', 'own')),
  add constraint nudge_words_check
    check ((kind = 'own') = (words is not null));

-- ------------------------------------------------------- the lists --

-- What this person can say beyond the five: theirs, and the team's.
create function public.my_nudge_words()
returns table (id uuid, words text, everyone boolean, removable boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.words, w.everyone,
    w.writer = (select auth.uid())
      or (select private.has_permission('staff.manage'))
  from private.nudge_words w
  where (select private.is_active_staff())
    and (w.everyone or w.writer = (select auth.uid()))
  order by w.everyone desc, w.at, w.id;
$$;

-- Adds one, twenty a person at most. The same words again change only who
-- they are for.
create function public.add_nudge_words(words text, everyone boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  tidy text := btrim(regexp_replace(
    coalesce(add_nudge_words.words, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
  for_all boolean := coalesce(add_nudge_words.everyone, false);
  kept uuid;
begin
  if me is null or not private.active_staff(me)
    or (for_all and not private.has_permission('staff.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if char_length(tidy) not between 1 and 80 then
    raise exception 'bad-words' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('nudge:' || me::text, 0));
  update private.nudge_words w
  set words = tidy, everyone = for_all
  where w.writer = me and lower(w.words) = lower(tidy)
  returning w.id into kept;
  if found then
    return kept;
  end if;
  if (select count(*) from private.nudge_words w where w.writer = me) >= 20
  then
    raise exception 'too-many' using errcode = 'P0001';
  end if;
  insert into private.nudge_words (writer, words, everyone)
  values (me, tidy, for_all)
  returning id into kept;
  return kept;
end;
$$;

-- One's own, or, for who manages the staff, one of the team's. False when
-- it was gone already.
create function public.remove_nudge_words(id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  delete from private.nudge_words w
  where w.id = remove_nudge_words.id
    and (w.writer = me
      or (w.everyone and private.has_permission('staff.manage')));
  return found;
end;
$$;

-- --------------------------------------------------------- sending --

-- As nudge_teammate did, for both ways of saying it.
create function private.send_nudge(target uuid, kind text, words text)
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
  if (select count(*) from private.nudge n
      where n.sender = me and n.at > now() - interval '1 hour') >= 40 then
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

-- One of the five.
create or replace function public.nudge_teammate(target uuid, kind text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.send_nudge(
    nudge_teammate.target, nudge_teammate.kind, null);
$$;

-- One from the lists: the person's own, or the team's.
create function public.nudge_with_words(target uuid, words uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  said text;
begin
  select w.words into said from private.nudge_words w
  where w.id = nudge_with_words.words
    and (w.everyone or w.writer = (select auth.uid()));
  if said is null then
    raise exception 'no-such-words' using errcode = 'P0002';
  end if;
  return private.send_nudge(nudge_with_words.target, 'own', said);
end;
$$;

-- As before, with the words of those in one's own words.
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
  words text
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.sender, f.full_name, n.target, t.full_name, n.at,
    n.answer, n.answered_at, n.words
  from private.nudge n
  join public.staff f on f.user_id = n.sender
  join public.staff t on t.user_id = n.target
  where (select private.is_active_staff())
    and (n.target = (select auth.uid()) or n.sender = (select auth.uid()))
    and n.at > now() - interval '24 hours'
  order by n.at desc
  limit 50;
$$;

revoke all on function private.send_nudge(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.my_nudge_words(),
  public.add_nudge_words(text, boolean), public.remove_nudge_words(uuid),
  public.nudge_with_words(uuid, uuid), public.my_nudges()
  from public, anon;
grant execute on function public.my_nudge_words(),
  public.add_nudge_words(text, boolean), public.remove_nudge_words(uuid),
  public.nudge_with_words(uuid, uuid), public.my_nudges()
  to authenticated;
