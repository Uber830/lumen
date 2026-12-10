-- =========================================================================
-- The login trail follows the username, not the email.
-- -------------------------------------------------------------------------
-- The rate limit and the account lock are keyed by the username: it
-- is what the person types. The column keeps the same shape (an HMAC,
-- never the identifier itself).
-- =========================================================================

alter table public.login_attempts add column username_hash text;
update public.login_attempts set username_hash = email_hash;
alter table public.login_attempts drop column email_hash;
alter table public.login_attempts alter column username_hash set not null;

create index if not exists login_attempts_username_hash_idx on public.login_attempts (username_hash);

comment on column public.login_attempts.username_hash is
  'The HMAC of the username. The trail never stores the identifier itself.';
