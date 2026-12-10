-- =========================================================================
-- The access credentials of a person: username, PIN and school code.
-- -------------------------------------------------------------------------
-- The platform does not handle email anymore. A person signs in with
-- three things:
--
--   username  the text that identifies them in the platform
--   code      the six digits that identify their school
--   pin       the personal secret they type
--
-- The username is unique in the whole platform. The code is unique per
-- school and lives in schools.access_code. The PIN is stored hashed,
-- with Argon2id, in users.pin_hash.
--
-- The password column goes away with this migration: there is no
-- password in the product anymore.
-- =========================================================================

-- 1. The user: the text that identifies the person.
alter table public.users add column if not exists username text;
alter table public.users add column if not exists pin_hash text;

-- Backfill: the username comes from the local part of the email. Two
-- accounts that share it are numbered by creation order.
with base as (
  select id, created_at, lower(split_part(email, '@', 1)) as candidate
  from public.users
  where email is not null
),
ranked as (
  select id, candidate,
         row_number() over (partition by candidate order by created_at, id) as n
  from base
)
update public.users u
set username = case when r.n = 1 then r.candidate else r.candidate || r.n::text end
from ranked r
where r.id = u.id and u.username is null;

-- The accounts without email get a username derived from their id. The
-- whole id goes in, so two accounts never share the name.
update public.users
set username = 'usuario' || replace(id::text, '-', '')
where username is null;

-- The existing accounts stay without a PIN: the school issues one.
update public.users set pin_hash = '' where pin_hash is null;

alter table public.users alter column username set not null;
alter table public.users alter column pin_hash set not null;

-- The email is optional now. The unique index stays: Postgres does not
-- consider two nulls to be the same value.
alter table public.users alter column email drop not null;

-- The password disappears (decision D2).
alter table public.users drop column if exists password_hash;

create unique index if not exists users_username_lower_key on public.users (lower(username));

-- 2. The school: the six digits that identify it when signing in.
alter table public.schools add column if not exists access_code text;

-- The schools that already exist get a starting code, numbered by
-- creation order. New schools get a random one from the backend.
with ranked as (
  select id, row_number() over (order by created_at, id) as n
  from public.schools
)
update public.schools s
set access_code = lpad((100000 + ((r.n - 1) % 900000))::text, 6, '0')
from ranked r
where r.id = s.id and s.access_code is null;

alter table public.schools alter column access_code set not null;
create unique index if not exists schools_access_code_key on public.schools (access_code);

-- 3. The support membership of the platform team expires on its own
-- (decision D7).
alter type public.school_role add value if not exists 'support';
alter table public.school_memberships add column if not exists support_until timestamptz;

comment on column public.users.username is
  'The text that identifies the person in the platform. It is what they type to sign in.';
comment on column public.users.pin_hash is
  'Argon2id hash of the personal PIN. Empty means the account has no PIN yet.';
comment on column public.schools.access_code is
  'The six digits that identify the school when somebody signs in. It is random and unique.';
comment on column public.school_memberships.support_until is
  'When a support membership of the platform team stops counting. Null for every other role.';
