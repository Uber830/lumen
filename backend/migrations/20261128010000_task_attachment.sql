-- =========================================================================
-- A task can carry the file that explains it.
-- -------------------------------------------------------------------------
-- A teacher who posts a long assignment attaches the sheet with the
-- specifications: the reading, the exercises, the rubric. That file
-- belongs to the task, so it travels with it: every student of the
-- course subject finds it next to the consignas, and the teacher reads
-- it again when the delivery comes back.
--
-- The row keeps the PATH of the file (like every other row of the app),
-- its name and its type, so the reader does not have to guess them
-- from the path.
-- =========================================================================

alter table public.tasks
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text;
