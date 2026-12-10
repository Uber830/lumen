-- =========================================================================
-- The seed of the network for the platform role.
-- -------------------------------------------------------------------------
-- DEMONSTRATION DATA. It fills the panel of the platform team with a
-- network to look at from the first boot:
--
--   24 schools              the institutions, with their plan.
--   a community             one administrator, two teachers and two
--                            students per school, so that the panel has
--                            real figures to show.
--
-- It is idempotent: it can be applied again without duplicating
-- anything.
--
-- The schools carry the code "DEMO01"..."DEMO24" so that it is obvious
-- which rows belong to this demonstration set.
-- =========================================================================

-- ---------------------------------------------------------------------------
-- The platform team that loads the catalog
--
-- The account is the one of the main seed. It is created here too, so
-- that this seed can be applied on its own.
-- ---------------------------------------------------------------------------
insert into public.users (id, username, email, pin_hash, full_name, email_verified, created_at)
values (
  '00000000-0000-0000-0000-000000000101', 'super', 'super@lumen.co', '', 'Super Lumen', true,
  '2026-10-20T04:26:28.305905+00:00'
)
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role, granted_at)
values (
  '00000000-0000-0000-0000-000000000101', 'platform_admin',
  '2026-10-20T04:26:28.305905+00:00'
)
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- The schools of the network
-- ---------------------------------------------------------------------------
insert into public.schools (id, name, short_code, access_code, status, display_name, city, created_at) values
  ('d0000001-0000-4000-8000-000000000001', 'Sagrado Corazón', 'DEMO01', '310001', 'active', 'Sagrado Corazón', 'Bogotá', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000002', 'Los Alpes', 'DEMO02', '310002', 'active', 'Los Alpes', 'Medellín', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000003', 'Santa María', 'DEMO03', '310003', 'active', 'Santa María', 'Cali', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000004', 'El Roble', 'DEMO04', '310004', 'active', 'El Roble', 'Bucaramanga', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000005', 'La Primavera', 'DEMO05', '310005', 'trial', 'La Primavera', 'Barranquilla', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000006', 'San Rafael', 'DEMO06', '310006', 'active', 'San Rafael', 'Pereira', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000007', 'Montessori Belmont', 'DEMO07', '310007', 'active', 'Montessori Belmont', 'Cartagena', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000008', 'Nueva Granada', 'DEMO08', '310008', 'active', 'Nueva Granada', 'Cúcuta', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000009', 'Los Nogales', 'DEMO09', '310009', 'trial', 'Los Nogales', 'Ibagué', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000010', 'El Carmen', 'DEMO10', '310010', 'active', 'El Carmen', 'Manizales', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000011', 'Santa Catalina', 'DEMO11', '310011', 'active', 'Santa Catalina', 'Villavicencio', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000012', 'San Juan de Dios', 'DEMO12', '310012', 'active', 'San Juan de Dios', 'Pasto', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000013', 'Los Arrayanes', 'DEMO13', '310013', 'trial', 'Los Arrayanes', 'Neiva', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000014', 'La Mersé', 'DEMO14', '310014', 'active', 'La Mersé', 'Popayán', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000015', 'San Vicente', 'DEMO15', '310015', 'active', 'San Vicente', 'Valledupar', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000016', 'El Guadual', 'DEMO16', '310016', 'active', 'El Guadual', 'Sincelejo', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000017', 'Colegio Mayor', 'DEMO17', '310017', 'active', 'Colegio Mayor', 'Tunja', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000018', 'La Amiga', 'DEMO18', '310018', 'trial', 'La Amiga', 'Riohacha', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000019', 'Monte Carlo', 'DEMO19', '310019', 'active', 'Monte Carlo', 'Florencia', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000020', 'San Lucas', 'DEMO20', '310020', 'active', 'San Lucas', 'Yopal', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000021', 'La Salle', 'DEMO21', '310021', 'active', 'La Salle', 'Quibdó', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000022', 'San Ignacio', 'DEMO22', '310022', 'trial', 'San Ignacio', 'Arauca', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000023', 'Los Pinos', 'DEMO23', '310023', 'active', 'Los Pinos', 'Mocoa', '2026-10-01T08:00:00+00:00'),
  ('d0000001-0000-4000-8000-000000000024', 'Santa Bárbara', 'DEMO24', '310024', 'active', 'Santa Bárbara', 'Leticia', '2026-10-01T08:00:00+00:00')
on conflict (short_code) do update
  set name = excluded.name,
      access_code = excluded.access_code,
      display_name = excluded.display_name,
      status = excluded.status,
      city = excluded.city;

-- ---------------------------------------------------------------------------
-- The plan of each school
--
-- The entitlements cache is what the panel reads to show the plan of a
-- school.
-- ---------------------------------------------------------------------------
insert into public.entitlements (
  school_id, plan_code, plan_name, max_students, max_teachers,
  max_storage_gb, includes_icfes, status, updated_at
)
select
  s.id,
  p.code,
  p.name,
  p.max_students,
  p.max_teachers,
  p.max_storage_gb,
  p.includes_icfes,
  'active',
  now()
from public.schools s
join (
  values
    ('DEMO01', 'estandar'), ('DEMO02', 'premium'), ('DEMO03', 'basico'),
    ('DEMO04', 'estandar'), ('DEMO05', 'basico'), ('DEMO06', 'estandar'),
    ('DEMO07', 'premium'), ('DEMO08', 'estandar'), ('DEMO09', 'basico'),
    ('DEMO10', 'estandar'), ('DEMO11', 'basico'), ('DEMO12', 'estandar'),
    ('DEMO13', 'basico'), ('DEMO14', 'premium'), ('DEMO15', 'estandar'),
    ('DEMO16', 'basico'), ('DEMO17', 'premium'), ('DEMO18', 'basico'),
    ('DEMO19', 'estandar'), ('DEMO20', 'basico'), ('DEMO21', 'premium'),
    ('DEMO22', 'basico'), ('DEMO23', 'estandar'), ('DEMO24', 'basico')
  ) as d(short_code, plan_code) on d.short_code = s.short_code
join public.plans p on p.code = d.plan_code
on conflict (school_id) do update
  set plan_code = excluded.plan_code,
      plan_name = excluded.plan_name,
      max_students = excluded.max_students,
      max_teachers = excluded.max_teachers,
      max_storage_gb = excluded.max_storage_gb,
      includes_icfes = excluded.includes_icfes,
      status = excluded.status,
      updated_at = now();

-- ---------------------------------------------------------------------------
-- The community of the demonstration
--
-- One administrator, two teachers and two students per school, so that
-- the panel has real figures to show. The accounts have no password:
-- they are demonstration rows, not people who sign in.
--
-- The username carries the code of the school ("demo01.admin"): the
-- username is unique in the whole platform, and the school of the
-- demonstration has people of its own.
-- ---------------------------------------------------------------------------
insert into public.users (id, username, email, pin_hash, full_name, email_verified, created_at)
select
  ('a0000001-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
  'demo' || lpad(s.n::text, 2, '0') || '.admin',
  'demo' || lpad(s.n::text, 2, '0') || '.admin@demo.local',
  '',
  'Administrador ' || lpad(s.n::text, 2, '0'),
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
on conflict (id) do nothing;

insert into public.users (id, username, email, pin_hash, full_name, email_verified, created_at)
select
  ('b0000001-0000-4000-8000-' || lpad((s.n * 2 - 1)::text, 12, '0'))::uuid,
  'demo' || lpad(s.n::text, 2, '0') || '.docente' || lpad((s.n * 2 - 1)::text, 2, '0'),
  'demo' || lpad(s.n::text, 2, '0') || '.docente' || lpad((s.n * 2 - 1)::text, 2, '0')
    || '@demo.local',
  '',
  'Docente ' || lpad((s.n * 2 - 1)::text, 2, '0'),
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
on conflict (id) do nothing;

insert into public.users (id, username, email, pin_hash, full_name, email_verified, created_at)
select
  ('c0000001-0000-4000-8000-' || lpad((s.n * 2)::text, 12, '0'))::uuid,
  'demo' || lpad(s.n::text, 2, '0') || '.estudiante' || lpad((s.n * 2)::text, 2, '0'),
  'demo' || lpad(s.n::text, 2, '0') || '.estudiante' || lpad((s.n * 2)::text, 2, '0')
    || '@demo.local',
  '',
  'Estudiante ' || lpad((s.n * 2)::text, 2, '0'),
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
on conflict (id) do nothing;

insert into public.profiles (id, full_name, locale)
select id, full_name, 'es-CO' from public.users where email like '%@demo.local'
on conflict (id) do nothing;

insert into public.school_memberships (
  id, school_id, user_id, role, is_primary, joined_at
)
select
  ('e0000001-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
  sc.id,
  ('a0000001-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
  'school_admin',
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
join public.schools sc on sc.short_code = 'DEMO' || lpad(s.n::text, 2, '0')
on conflict (school_id, user_id, role) do nothing;

insert into public.school_memberships (
  id, school_id, user_id, role, is_primary, joined_at
)
select
  ('e1000001-0000-4000-8000-' || lpad((s.n * 2 - 1)::text, 12, '0'))::uuid,
  sc.id,
  ('b0000001-0000-4000-8000-' || lpad((s.n * 2 - 1)::text, 12, '0'))::uuid,
  'teacher',
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
join public.schools sc on sc.short_code = 'DEMO' || lpad(s.n::text, 2, '0')
on conflict (school_id, user_id, role) do nothing;

insert into public.school_memberships (
  id, school_id, user_id, role, is_primary, joined_at
)
select
  ('e2000001-0000-4000-8000-' || lpad((s.n * 2)::text, 12, '0'))::uuid,
  sc.id,
  ('c0000001-0000-4000-8000-' || lpad((s.n * 2)::text, 12, '0'))::uuid,
  'student',
  true,
  '2026-10-01T08:00:00+00:00'
from (values (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12),
             (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24)
      ) as s(n)
join public.schools sc on sc.short_code = 'DEMO' || lpad(s.n::text, 2, '0')
on conflict (school_id, user_id, role) do nothing;
