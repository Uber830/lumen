-- =========================================================================
-- The reason of a support access.
-- -------------------------------------------------------------------------
-- The platform team can be given a read-only access to a school while it
-- works on a case. The access carries the reason of the case, so the
-- console can show why that person is inside the school and until when.
--
-- The access itself is a row of school_memberships with the role
-- `support`; its expiry lives in support_until.
-- =========================================================================

alter table public.school_memberships add column if not exists support_reason text;

comment on column public.school_memberships.support_reason is
  'Why the platform team was given read-only access to the school. Null for every other role.';
