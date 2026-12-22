-- Protection on the website's public forms (feature 35, ADR-0048).
--
-- Visitors write through three functions: book_seats, request_reservation
-- and sign_up_open_day. Each already limits a phone number, but a bot can
-- make up numbers. Now each also needs:
--
--   a proof of work   form_challenge() hands out a signed puzzle that runs
--                     out in 20 minutes; the visitor's browser solves it
--                     (about a second, while the form is filled in) and
--                     sends the answer. An answer works once.
--   room left for     each connection (its IP address, kept only as a
--   the connection    keyed hash for a day) may send so many per 10
--                     minutes and per day. The limits are generous: a
--                     mobile network can put many phones behind one
--                     address.
--
-- The three functions move to the private schema unchanged; the public
-- ones of the same name check the proof and the connection, then call
-- them. A later change to what they do edits private.book_seats etc.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------- settings --

-- One row: the key that signs the puzzles and hashes addresses (made here,
-- never leaves the database) and how hard a puzzle is (the answer is a
-- number below `hardness`; the browser tries them in turn).
create table private.form_guard (
  id boolean primary key default true check (id),
  key bytea not null default extensions.gen_random_bytes(32),
  hardness integer not null default 100000 check (hardness between 1 and 5000000)
);
insert into private.form_guard default values;
revoke all on private.form_guard from public, anon, authenticated;

-- How many sends a connection may make, per form. `per_scope`: per
-- screening, for seats.
create table private.form_limit (
  action text primary key check (action in ('book', 'request', 'open-day')),
  per_10_min integer not null check (per_10_min > 0),
  per_day integer not null check (per_day > 0),
  per_scope integer check (per_scope > 0)
);
insert into private.form_limit (action, per_10_min, per_day, per_scope) values
  ('book', 10, 40, 4),
  ('request', 10, 40, null),
  ('open-day', 10, 40, null);
revoke all on private.form_limit from public, anon, authenticated;

-- Answers already used, until their puzzle runs out.
create table private.form_proof_used (
  signature text primary key,
  expires_at timestamptz not null
);
create index form_proof_used_expires_idx on private.form_proof_used (expires_at);
revoke all on private.form_proof_used from public, anon, authenticated;

-- Each send that went through: which connection (hashed), which form,
-- which screening. Kept a day.
create table private.form_hit (
  client text not null,
  action text not null,
  scope text,
  at timestamptz not null default now()
);
create index form_hit_client_idx on private.form_hit (client, action, at);
create index form_hit_at_idx on private.form_hit (at);
revoke all on private.form_hit from public, anon, authenticated;

-- ------------------------------------------------------------ puzzles --

-- A puzzle: find the number n below `max` with sha256(salt || n) =
-- challenge. The salt carries when it runs out; the signature binds the
-- two, so neither can be changed.
create function public.form_challenge()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  guard private.form_guard%rowtype;
  noise bytea := extensions.gen_random_bytes(4);
  salt text;
  answer bigint;
  challenge text;
begin
  select * into guard from private.form_guard;
  salt := encode(extensions.gen_random_bytes(12), 'hex') || '.'
    || floor(extract(epoch from now() + interval '20 minutes'))::bigint;
  answer := (get_byte(noise, 0) * 16777216::bigint + get_byte(noise, 1) * 65536
    + get_byte(noise, 2) * 256 + get_byte(noise, 3)) % guard.hardness;
  challenge := encode(extensions.digest(salt || answer::text, 'sha256'), 'hex');
  return jsonb_build_object(
    'salt', salt,
    'challenge', challenge,
    'max', guard.hardness,
    'signature', encode(
      extensions.hmac(convert_to(salt || ':' || challenge, 'UTF8'), guard.key, 'sha256'), 'hex'));
end;
$$;

-- The visitor's answer: well formed, signed by us, not run out, solved,
-- and not used before. Refused with `check-failed` otherwise.
create function private.check_form_proof(proof jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  salt text := coalesce(proof ->> 'salt', '');
  challenge text := coalesce(proof ->> 'challenge', '');
  signature text := coalesce(proof ->> 'signature', '');
  answer text := coalesce(proof ->> 'number', '');
  runs_out timestamptz;
  the_key bytea := (select g.key from private.form_guard g);
begin
  if jsonb_typeof(proof) is distinct from 'object'
     or salt !~ '^[0-9a-f]{24}\.[0-9]{10}$'
     or challenge !~ '^[0-9a-f]{64}$'
     or signature !~ '^[0-9a-f]{64}$'
     or answer !~ '^[0-9]{1,9}$' then
    raise exception 'check-failed' using errcode = 'P0001';
  end if;
  runs_out := to_timestamp(split_part(salt, '.', 2)::bigint);
  if runs_out < now()
     or encode(extensions.hmac(convert_to(salt || ':' || challenge, 'UTF8'), the_key, 'sha256'), 'hex')
        <> signature
     or encode(extensions.digest(salt || answer, 'sha256'), 'hex') <> challenge then
    raise exception 'check-failed' using errcode = 'P0001';
  end if;
  delete from private.form_proof_used u where u.expires_at < now();
  insert into private.form_proof_used (signature, expires_at)
  values (signature, runs_out)
  on conflict do nothing;
  if not found then
    raise exception 'check-failed' using errcode = 'P0001';
  end if;
end;
$$;

-- ------------------------------------------------------- connections --

-- The caller's address, as a keyed hash (never the address itself), or
-- null when the request carries none (a call from inside the database).
-- Cloudflare's own header first: a browser can't set it. Supabase's
-- documented `x-forwarded-for` otherwise, which a client can add to, so
-- the proof of work, not this, is what stops a bot.
create function private.client_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select left(encode(extensions.hmac(convert_to(a.ip, 'UTF8'), g.key, 'sha256'), 'hex'), 32)
  from (
    select nullif(trim(coalesce(
      h ->> 'cf-connecting-ip',
      split_part(h ->> 'x-forwarded-for', ',', 1),
      h ->> 'x-real-ip')), '') as ip
    from (
      select nullif(current_setting('request.headers', true), '')::json as h
    ) r
  ) a, private.form_guard g
  where a.ip is not null;
$$;

-- Counts this send against the connection's limits for the form, or
-- refuses it with `too-many-tries`.
create function private.limit_client(action text, scope text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text := private.client_key();
  lim private.form_limit%rowtype;
begin
  if who is null then
    return;
  end if;
  select * into lim from private.form_limit l where l.action = limit_client.action;
  delete from private.form_hit h where h.at < now() - interval '1 day';
  if (select count(*) from private.form_hit h
      where h.client = who and h.action = limit_client.action
        and h.at > now() - interval '10 minutes') >= lim.per_10_min
     or (select count(*) from private.form_hit h
         where h.client = who and h.action = limit_client.action)
        >= lim.per_day
     or (lim.per_scope is not null and (select count(*) from private.form_hit h
         where h.client = who and h.action = limit_client.action
           and h.scope = limit_client.scope) >= lim.per_scope) then
    raise exception 'too-many-tries' using errcode = 'P0001';
  end if;
  insert into private.form_hit (client, action, scope)
  values (who, limit_client.action, limit_client.scope);
end;
$$;

-- What every public form does first.
create function private.guard_form(action text, proof jsonb, scope text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_form_proof(proof);
  perform private.limit_client(action, scope);
end;
$$;

revoke all on function private.check_form_proof(jsonb), private.client_key(),
  private.limit_client(text, text), private.guard_form(text, jsonb, text)
  from public, anon, authenticated;

-- ------------------------------------------------------------- forms --

-- The three forms move behind the guard, as they are.
alter function public.book_seats(uuid, text[], text, text, text)
  set schema private;
alter function public.request_reservation(jsonb) set schema private;
alter function public.sign_up_open_day(text, text, integer, text)
  set schema private;
revoke all on function private.book_seats(uuid, text[], text, text, text),
  private.request_reservation(jsonb),
  private.sign_up_open_day(text, text, integer, text)
  from public, anon, authenticated;

create function public.book_seats(
  screening uuid,
  seats text[],
  name text,
  phone text,
  lang text,
  proof jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.guard_form('book', proof, screening::text);
  return private.book_seats(screening, seats, name, phone, lang);
end;
$$;

create function public.request_reservation(
  payload jsonb,
  proof jsonb default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.guard_form('request', proof, null);
  return private.request_reservation(payload);
end;
$$;

create function public.sign_up_open_day(
  name text,
  phone text,
  people integer,
  lang text,
  proof jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.guard_form('open-day', proof, null);
  return private.sign_up_open_day(name, phone, people, lang);
end;
$$;

revoke all on function public.form_challenge(),
  public.book_seats(uuid, text[], text, text, text, jsonb),
  public.request_reservation(jsonb, jsonb),
  public.sign_up_open_day(text, text, integer, text, jsonb)
  from public;
grant execute on function public.form_challenge(),
  public.book_seats(uuid, text[], text, text, text, jsonb),
  public.request_reservation(jsonb, jsonb),
  public.sign_up_open_day(text, text, integer, text, jsonb)
  to anon, authenticated;
