-- =========================================================================
-- The demo accounts of the development database.
-- -------------------------------------------------------------------------
-- One account of each role, so the whole cycle of the application can be
-- walked without registering anything:
--
--   super             the platform team: the catalog, the schools and
--                       the support desk.
--   ana.restrepo      the administrator of the demo school: the courses,
--                       the people, the assignments and the periods.
--   docente01         a teacher of the demo school: the subjects, the
--                       grades and the ICFES bank.
--   estudiante001     a student of the demo school: the classes, the
--                       materials, the tasks and the grades.
--
-- All of them use the PIN `LUMEN2`, and they sign in with the code of
-- the demo school: `485213`.
--
-- The script only guarantees that these accounts are usable: it resets
-- the password, and it makes sure the role and the membership are there.
-- It does not create the school, its courses or its content: that is the
-- work of the seeds (`backend/seeds/20261119120000_school_demo_seed.sql`).
--
-- It is idempotent: it can be applied again as many times as needed.
--
-- Rollback:
--   delete from public.school_memberships where user_id in (...);
--   delete from public.platform_roles where user_id = ...;
--   delete from public.users where username in (...);
-- =========================================================================

\set ON_ERROR_STOP on

-- The hash of `LUMEN2`, the same one the seeds use. It is the argon2
-- hash of that PIN: the accounts are for the local development only.
\set demo_pin_hash '$argon2id$v=19$m=65536,t=3,p=4$1GavBBL2PhlbosD2rwIhzw$bIYj9N5vLLf/ekr5MotVtkS2mFp3oTI8v5KbKhACV8I'


-- ---------------------------------------------------------------------------
-- The school of the demo
--
-- The school comes from the seeds. Without it there is nothing to walk:
-- the script says so instead of failing in the middle.
-- ---------------------------------------------------------------------------
do $$
declare
  school_id_ uuid;
begin
  select id into school_id_ from public.schools where short_code = 'SAGCOR';

  if school_id_ is null then
    raise exception
      'El colegio de la demo no existe. Aplica primero las semillas: ./scripts/dev-db.sh up';
  end if;
end $$;


-- ---------------------------------------------------------------------------
-- The platform team
-- ---------------------------------------------------------------------------
update public.users
set pin_hash = :'demo_pin_hash'
where username = 'super';

insert into public.platform_roles (user_id, role, granted_at)
select id, 'platform_admin', now()
from public.users
where username = 'super'
on conflict (user_id) do nothing;


-- ---------------------------------------------------------------------------
-- The demo school: its administrator, a teacher and a student
-- ---------------------------------------------------------------------------
update public.users
set pin_hash = :'demo_pin_hash'
where username in (
  'ana.restrepo',
  'docente01',
  'estudiante001'
);

insert into public.school_memberships (
  id, school_id, user_id, role, admin_role, is_primary, joined_at
)
select
  gen_random_uuid(),
  s.id,
  u.id,
  m.role::public.school_role,
  m.admin_role::public.school_admin_role,
  m.is_primary,
  now()
from public.schools s
join (values
  ('ana.restrepo', 'school_admin', 'principal', true),
  ('docente01', 'teacher', null, false),
  ('estudiante001', 'student', null, false)
) as m(username, role, admin_role, is_primary) on true
join public.users u on u.username = m.username
where s.short_code = 'SAGCOR'
on conflict (school_id, user_id, role) do nothing;


-- ---------------------------------------------------------------------------
-- The profile of the administrator
--
-- The panel shows the name of the person, and it reads it from the
-- profile. Without it the account enters with an empty name.
-- ---------------------------------------------------------------------------
insert into public.profiles (id, full_name, given_name, family_name, created_at)
select u.id, u.full_name, 'Ana', 'Restrepo', now()
from public.users u
where u.username = 'ana.restrepo'
on conflict (id) do update set full_name = excluded.full_name;
