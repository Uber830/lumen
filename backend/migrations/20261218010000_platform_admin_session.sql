-- =========================================================================
-- The help session of the platform team inside a school.
-- -------------------------------------------------------------------------
-- A school that is starting up can ask the platform team to do part of
-- the work: creating its students, its teachers or its administrators.
-- While the help lasts, the person of the platform team enters the
-- school as its administrator.
--
-- The session is a membership of school_memberships with the role
-- school_admin and the mark platform_session: it is not part of the
-- school's team, it expires on its own, it can be closed before and
-- every movement goes to the audit trail with the reason of the case.
-- =========================================================================

alter table public.school_memberships
  add column if not exists platform_session boolean not null default false;

comment on column public.school_memberships.platform_session is
  'True when the membership is a temporary session of the platform team inside the school: it is not part of the team of the school and it expires on its own.';

comment on column public.school_memberships.support_until is
  'When a temporary membership stops counting: the read-only support look and the help session of the platform team. Null for the memberships of the school.';

comment on column public.school_memberships.support_reason is
  'Why the temporary membership was given: the case it works on. Null for the memberships of the school.';
