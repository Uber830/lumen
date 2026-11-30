-- =========================================================================
-- The question with several correct answers.
-- -------------------------------------------------------------------------
-- Not every question has one correct answer. A question of "varias
-- correctas" carries a SET of correct options: the student marks the
-- ones they think are right, and the answer is right when the two sets
-- are the same.
--
-- The kind is a new value of the enum of the questions, and the set of
-- options is a new column in the answers and in the keys: the answers
-- of the student and the truth of the teacher are stored the same way.
--
-- The constraints of shape are opened one more notch: they said "one
-- of these three", and now one of these four.
-- =========================================================================

alter type public.evaluation_kind add value if not exists 'multiple';

alter table public.evaluation_answer_keys
  add column if not exists closed_options integer[];

alter table public.evaluation_answers
  add column if not exists closed_options integer[];

alter table public.evaluation_questions
  drop constraint if exists evaluation_questions_options_shape_ck;
alter table public.evaluation_questions
  add constraint evaluation_questions_options_shape_ck check (
    (kind in ('multiple_choice', 'multiple') and options is not null and jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2) or
    (kind not in ('multiple_choice', 'multiple'))
  );

alter table public.evaluation_answer_keys
  drop constraint if exists evaluation_answer_keys_shape_ck;
alter table public.evaluation_answer_keys
  add constraint evaluation_answer_keys_shape_ck check (
    (closed_answer is not null)::int +
    (closed_boolean is not null)::int +
    (model_answer is not null)::int +
    (closed_options is not null)::int = 1
  );

alter table public.evaluation_answers
  drop constraint if exists evaluation_answers_shape_ck;
alter table public.evaluation_answers
  add constraint evaluation_answers_shape_ck check (
    (closed_answer is not null)::int +
    (closed_boolean is not null)::int +
    (text_answer is not null)::int +
    (closed_options is not null)::int = 1
  );
