-- =========================================================================
-- The reason why an answer is the right one.
-- -------------------------------------------------------------------------
-- A key says what the correct answer is. Sometimes it also says why:
-- a short explanation the teacher writes and the student reads when they
-- see the result of their evaluation.
--
-- The explanation is optional and it does not take part in the shape of
-- the key: a key is still one of closed_answer, closed_boolean,
-- model_answer or closed_options, and the explanation is the note that
-- comes with it.
-- =========================================================================

alter table public.evaluation_answer_keys
  add column if not exists explanation text;

comment on column public.evaluation_answer_keys.explanation is
  'A short explanation of why the correct answer is the correct one, shown to the student in the review of a graded evaluation.';
