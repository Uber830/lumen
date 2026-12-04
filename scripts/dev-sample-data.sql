-- =========================================================================
-- The sample data of the demo teacher and the demo student.
-- -------------------------------------------------------------------------
-- The seeds (`backend/seeds/`) build the school of the demo: its courses,
-- its subjects, its people, its periods and its grades. What is missing is
-- the day-to-day of a teacher and a student: the tasks that are handed in,
-- the evaluations that are answered and the material that is posted.
--
-- This script fills that gap, so the panel of the teacher and the panel of
-- the student have something real to show:
--
--   3 materials      the content the teachers post on their courses
--   5 tasks          3 waiting for a grade and 2 already graded
--   3 evaluations    2 waiting for a grade and 1 already graded
--   1 conversation   the thread the student and their teacher share
--
-- The student of the demo keeps one task and one evaluation pending, so the
-- panel shows the state a student lives in and not only the work already
-- handed in. The demo people also get their profile, so the panel greets the
-- student by name and the teachers of their subjects come with it.
--
-- The teacher is `docente01@sagcor.edu.co` and the student is
-- `estudiante001@sagcor.edu.co`, both of the school Sagrado Corazón.
--
-- The script is idempotent: the rows carry fixed ids and are removed before
-- they are written again, so it can be applied as many times as needed.
--
-- Usage:
--   ./scripts/dev-sample-data.sh
--
-- Rollback:
--   delete from public.evaluation_answers where id::text like 'd7%';
--   delete from public.evaluation_attempts where id::text like 'd6%';
--   delete from public.evaluation_answer_keys where id::text like 'd5%';
--   delete from public.evaluation_questions where id::text like 'd4%';
--   delete from public.evaluations where id::text like 'd3%';
--   delete from public.task_submissions where id::text like 'd2%';
--   delete from public.tasks where id::text like 'd1%';
--   delete from public.content_items where id::text like 'd8%';
--   delete from public.chat_messages where id::text like 'e3%';
--   delete from public.chat_members where id::text like 'e2%';
--   delete from public.chat_conversations where id::text like 'e1%';
-- =========================================================================

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- The school, the teacher, the student and their courses
--
-- The ids come from the school, never from the request: the script is about
-- the demo school and nobody else.
-- ---------------------------------------------------------------------------
do $$
declare
  school_id_ uuid;
  teacher_id_ uuid;
  student_id_ uuid;
  math_id_ uuid;   -- 7° A Matemáticas, the course subject of the teacher
begin
  select id into school_id_ from public.schools where short_code = 'SAGCOR';
  select id into teacher_id_ from public.users where email = 'docente01@sagcor.edu.co';
  select id into student_id_ from public.users where email = 'estudiante001@sagcor.edu.co';

  select cs.id into math_id_
  from public.course_subjects cs
  join public.courses c on c.id = cs.course_id
  join public.subjects s on s.id = cs.subject_id
  join public.teacher_assignments ta on ta.course_subject_id = cs.id
  where c.name = '7° A' and s.name = 'Matemáticas' and ta.teacher_id = teacher_id_;

  if school_id_ is null or teacher_id_ is null or student_id_ is null or math_id_ is null then
    raise exception
      'La escuela de la demo no está completa. Aplica primero las semillas: ./scripts/dev-db.sh up';
  end if;
end $$;

-- The students of 7° A, in a fixed order: the submissions of the demo tasks
-- and the attempts of the demo evaluations are always the same ones.
create temporary table demo_students as
select
  u.id,
  row_number() over (order by u.email) as n
from public.student_enrollments se
join public.users u on u.id = se.student_id
where se.status = 'active'
  and se.course_id = (
    select id from public.courses
    where name = '7° A'
      and school_id = (select id from public.schools where short_code = 'SAGCOR')
  )
order by u.email;

-- ---------------------------------------------------------------------------
-- The periods of the school
--
-- The seeds mark a trimester as the current one, but the dates it carries
-- belong to the school year the seed was written with. When that trimester
-- is already over, the work the teacher grades today falls outside of it:
-- the student sees a period with nothing in it and the panels read a
-- school that is in a trimester nobody is living.
--
-- The three trimesters are moved so the last one holds today, and the two
-- before it follow it. The school is in the trimester that is current, and
-- the work of the demo belongs to it.
-- ---------------------------------------------------------------------------
with demo_periods as (
  select
    id,
    row_number() over (order by start_date desc) as n
  from public.academic_periods
  where school_id = (select id from public.schools where short_code = 'SAGCOR')
), moved as (
  select
    id,
    (current_date - 45 - (90 * (n - 1))::int)::date as inicio,
    (current_date - 45 - (90 * (n - 1))::int + 89)::date as fin
  from demo_periods
)
update public.academic_periods p
set
  start_date = moved.inicio,
  end_date = moved.fin,
  updated_at = now()
from moved
where p.id = moved.id;

-- ---------------------------------------------------------------------------
-- The name of the demo people
--
-- The seeds create the accounts in bulk, and their names carry the number of
-- the batch: "Lucía Fernández #1". The demo reads better with the name of a
-- person, and the panel greets the student by it.
--
-- The profile is also what the screens read to know who somebody is. Without
-- it the student enters with an empty greeting and the teachers of their
-- subjects come out with no name.
-- ---------------------------------------------------------------------------
update public.users
set full_name = 'Lucía Fernández'
where email = 'docente01@sagcor.edu.co';

update public.users
set full_name = 'Mateo Acosta'
where email = 'estudiante001@sagcor.edu.co';

insert into public.profiles (id, full_name, given_name, family_name, created_at, updated_at)
select
  u.id,
  u.full_name,
  split_part(u.full_name, ' ', 1),
  substring(u.full_name from position(' ' in u.full_name) + 1),
  now(),
  now()
from public.users u
where u.email in ('docente01@sagcor.edu.co', 'estudiante001@sagcor.edu.co')
on conflict (id) do update
set full_name = excluded.full_name,
    given_name = excluded.given_name,
    family_name = excluded.family_name,
    updated_at = now();

-- ---------------------------------------------------------------------------
-- Clean up: the rows of a previous run
-- ---------------------------------------------------------------------------
delete from public.evaluation_answers where id::text like 'd7%';
delete from public.evaluation_attempts where id::text like 'd6%';
delete from public.evaluation_answer_keys where id::text like 'd5%';
delete from public.evaluation_questions where id::text like 'd4%';
delete from public.evaluations where id::text like 'd3%';
delete from public.task_submissions where id::text like 'd2%';
delete from public.tasks where id::text like 'd1%';
delete from public.content_items where id::text like 'd8%';
delete from public.chat_messages where id::text like 'e3%';
delete from public.chat_members where id::text like 'e2%';
delete from public.chat_conversations where id::text like 'e1%';

-- ---------------------------------------------------------------------------
-- The material of the courses
--
-- The student opens "Continúa donde lo dejaste" and finds these. They are
-- the content of the course subject, and they are read inside the platform.
-- ---------------------------------------------------------------------------
insert into public.content_items (
  id, school_id, course_subject_id, posted_by, title, description, kind,
  body, external_url, posted_at, created_at, updated_at
)
select
  ('d8000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
  s.id,
  cs.id,
  u.id,
  case n
    when 1 then 'Funciones lineales'
    when 2 then 'Ecuaciones de primer grado'
    when 3 then 'Geometría analítica: el plano cartesiano'
    else 'Ciencias: la materia y sus estados'
  end,
  'Material de la unidad.',
  -- A document needs a file, a link needs its address and a text needs its
  -- body: the database checks that each piece carries what it says.
  case when n = 3 then 'link' else 'text' end::public.content_kind,
  case when n = 3 then null else 'Contenido de lectura de la unidad.' end,
  case when n = 3 then 'https://lumen.co/biblioteca/geometria-analitica' else null end,
  now() - (n || ' days')::interval,
  now(),
  now()
from public.schools s
join public.courses c on c.school_id = s.id and c.name = '7° A'
join public.course_subjects cs on cs.course_id = c.id
join public.subjects sub on sub.id = cs.subject_id and sub.name in ('Matemáticas', 'Ciencias Naturales')
join public.users u on u.email = 'docente01@sagcor.edu.co'
cross join (values (1), (2), (3), (4)) as v(n)
where s.short_code = 'SAGCOR'
  and (
    (n in (1, 2, 3) and sub.name = 'Matemáticas')
    or (n = 4 and sub.name = 'Ciencias Naturales')
  );

-- ---------------------------------------------------------------------------
-- The tasks of the teacher
--
-- Three of them wait for a grade and two are already graded: the two tabs
-- of the list have something to show.
-- ---------------------------------------------------------------------------
insert into public.tasks (
  id, school_id, course_subject_id, posted_by, title, description, due_at,
  max_score, created_at, updated_at
)
select
  ('d1000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
  s.id,
  cs.id,
  u.id,
  case n
    when 1 then 'Taller de ecuaciones de primer grado'
    when 2 then 'Problemas de proporcionalidad'
    when 3 then 'Tarea de lectura: el plano cartesiano'
    when 4 then 'Ejercicios de fracciones'
    else 'Repaso del primer trimestre'
  end,
  'Consigna de la tarea. Subí tu solución a la plataforma y revisá la retroalimentación de tu docente.',
  case when n = 1 then now() + interval '1 day'
       when n = 2 then now() + interval '3 days'
       when n = 3 then now() - interval '2 days'
       else now() - interval '20 days'
  end,
  5.00,
  now() - (30 - n * 3 || ' days')::interval,
  now()
from public.schools s
join public.courses c on c.school_id = s.id and c.name = '7° A'
join public.course_subjects cs on cs.course_id = c.id
join public.subjects sub on sub.id = cs.subject_id and sub.name = 'Matemáticas'
join public.users u on u.email = 'docente01@sagcor.edu.co'
cross join (values (1), (2), (3), (4), (5)) as v(n)
where s.short_code = 'SAGCOR';

-- The deliveries of the tasks.
--
-- The tasks 1, 2 and 3 wait for a grade: the students handed them in and
-- nobody graded them yet. The tasks 4 and 5 are graded.
--
-- The student of the demo does not hand in the task 1: they keep one task
-- pending, so the panel shows the state a student lives in and the button
-- to deliver it.
insert into public.task_submissions (
  id, school_id, task_id, student_id, body, status, submitted_at, grade,
  feedback, graded_by, graded_at, created_at, updated_at
)
select
  ('d2000000-0000-4000-8000-00000000' || lpad(t.n::text, 2, '0') || lpad(st.n::text, 2, '0'))::uuid,
  s.id,
  ('d1000000-0000-4000-8000-0000000000' || lpad(t.n::text, 2, '0'))::uuid,
  st.id,
  'Solución de la tarea entregada en la plataforma.',
  case when t.n <= 3 then 'submitted' else 'graded' end::public.task_submission_status,
  now() - (t.n || ' days')::interval,
  case when t.n <= 3 then null else 3.4 + (st.n % 6) * 0.2 end,
  case when t.n <= 3 then null else 'Buen trabajo: revisá el procedimiento del punto 2.' end,
  case when t.n <= 3 then null else u.id end,
  case when t.n <= 3 then null else now() - ((t.n - 3) || ' days')::interval end,
  now(),
  now()
from public.schools s
join public.users u on u.email = 'docente01@sagcor.edu.co'
cross join (values (1), (2), (3), (4), (5)) as t(n)
cross join demo_students st
where s.short_code = 'SAGCOR'
  and st.n <= 6
  and not (t.n = 1 and st.n = 1);

-- ---------------------------------------------------------------------------
-- The evaluations of the teacher
--
-- Each one has its questions and its answer key. The student answers them
-- inside the platform.
-- ---------------------------------------------------------------------------
insert into public.evaluations (
  id, school_id, course_subject_id, posted_by, title, description,
  duration_minutes, due_at, is_published, created_at, updated_at
)
select
  ('d3000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
  s.id,
  cs.id,
  u.id,
  case n
    when 1 then 'Evaluación: ecuaciones de primer grado'
    when 2 then 'Evaluación: fracciones y decimales'
    else 'Repaso del primer trimestre'
  end,
  'Respondé cada pregunta dentro de la plataforma. Tu docente califica las respuestas abiertas.',
  30,
  case when n <= 2 then now() + interval '2 days' else now() - interval '25 days' end,
  true,
  now() - (30 - n * 5 || ' days')::interval,
  now()
from public.schools s
join public.courses c on c.school_id = s.id and c.name = '7° A'
join public.course_subjects cs on cs.course_id = c.id
join public.subjects sub on sub.id = cs.subject_id and sub.name = 'Matemáticas'
join public.users u on u.email = 'docente01@sagcor.edu.co'
cross join (values (1), (2), (3)) as v(n)
where s.short_code = 'SAGCOR';

-- The questions of the evaluations: one of each kind, so the student sees
-- the three shapes the platform knows.
insert into public.evaluation_questions (
  id, school_id, evaluation_id, position, kind, prompt, options, points,
  created_at, updated_at
)
select
  ('d4000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(q.n::text, 2, '0'))::uuid,
  s.id,
  ('d3000000-0000-4000-8000-0000000000' || lpad(e.n::text, 2, '0'))::uuid,
  q.n,
  case q.n
    when 1 then 'multiple_choice'
    when 2 then 'true_false'
    else 'open'
  end::public.evaluation_kind,
  case q.n
    when 1 then '¿Cuál es la solución de 2x + 4 = 10?'
    when 2 then 'La suma de dos fracciones con el mismo denominador se simplifica dividiendo numerador y denominador entre dos.'
    else 'Explica con tus palabras cómo despejas una incógnita en una ecuación.'
  end,
  case q.n
    when 1 then '["x = 2", "x = 3", "x = 5", "x = 7"]'::jsonb
    when 2 then null
    else null
  end,
  case q.n when 1 then 2.0 when 2 then 1.0 else 3.0 end,
  now(),
  now()
from public.schools s
cross join (values (1), (2), (3)) as e(n)
cross join (values (1), (2), (3)) as q(n)
where s.short_code = 'SAGCOR';

-- The answer key of each question: the multiple choice carries the index of
-- the right option, the true/false the value, and the open one the model
-- answer the teacher compares against. The explanation is the short reason
-- the student sees in the "Ver resultado" dialog.
insert into public.evaluation_answer_keys (
  id, school_id, evaluation_id, question_id, closed_answer, closed_boolean,
  model_answer, explanation, points, created_at, updated_at
)
select
  ('d5000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(q.n::text, 2, '0'))::uuid,
  s.id,
  ('d3000000-0000-4000-8000-0000000000' || lpad(e.n::text, 2, '0'))::uuid,
  ('d4000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(q.n::text, 2, '0'))::uuid,
  case q.n when 1 then 1 else null end,
  case q.n when 2 then false else null end,
  case q.n when 3 then 'Se despeja la incógnita usando las operaciones inversas y el orden de las operaciones.' else null end,
  case q.n
    when 1 then 'Al restar 4 a los dos lados queda 2x = 6, y al dividir entre 2 obtenemos x = 3.'
    when 2 then 'Falso. La suma de fracciones con el mismo denominador se simplifica dividiendo numerador y denominador entre su máximo común divisor, no entre dos.'
    when 3 then 'Se despeja la incógnita aplicando operaciones inversas y respetando el orden de las operaciones.'
    else null
  end,
  case q.n when 1 then 2.0 when 2 then 1.0 else 3.0 end,
  now(),
  now()
from public.schools s
cross join (values (1), (2), (3)) as e(n)
cross join (values (1), (2), (3)) as q(n)
where s.short_code = 'SAGCOR';

-- The attempts of the students. The evaluations 1 and 2 wait for a grade and
-- the third one is graded.
--
-- The student of the demo does not answer the evaluation 1: they keep one
-- evaluation to answer, and the button to answer it is on the table.
insert into public.evaluation_attempts (
  id, school_id, evaluation_id, student_id, status, started_at, submitted_at,
  graded_at, score, max_score, created_at, updated_at
)
select
  ('d6000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(st.n::text, 2, '0'))::uuid,
  s.id,
  ('d3000000-0000-4000-8000-0000000000' || lpad(e.n::text, 2, '0'))::uuid,
  st.id,
  case when e.n <= 2 then 'submitted' else 'graded' end::public.evaluation_attempt_status,
  now() - (e.n || ' days')::interval,
  now() - ((e.n - 1) || ' days')::interval,
  case when e.n <= 2 then null else now() - interval '1 day' end,
  -- The score of the attempt is the sum of what the student won in each
  -- question: 2.00 of the first one when they got it right, 0.00 of the
  -- second one (they answered true and the truth is false) and 2.40 of
  -- the open one.
  case
    when e.n <= 2 then null
    when (st.n % 4) = 1 then 4.40
    else 2.40
  end,
  6.00,
  now(),
  now()
from public.schools s
cross join (values (1), (2), (3)) as e(n)
cross join demo_students st
where s.short_code = 'SAGCOR'
  and st.n <= 5
  and not (e.n = 1 and st.n = 1);

-- The answers of the attempts. The ones of the graded evaluation carry the
-- points that the student won.
insert into public.evaluation_answers (
  id, school_id, attempt_id, question_id, closed_answer, closed_boolean,
  text_answer, points_awarded, graded_by, graded_at, feedback, created_at,
  updated_at
)
select
  ('d7000000-0000-4000-8000-000000' || lpad(e.n::text, 2, '0') || lpad(st.n::text, 2, '0') || lpad(q.n::text, 2, '0'))::uuid,
  s.id,
  ('d6000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(st.n::text, 2, '0'))::uuid,
  ('d4000000-0000-4000-8000-00000000' || lpad(e.n::text, 2, '0') || lpad(q.n::text, 2, '0'))::uuid,
  case q.n when 1 then (st.n % 4) else null end,
  case q.n when 2 then true else null end,
  case q.n when 3 then 'Se despeja la incógnita con las operaciones inversas.' else null end,
  -- The points follow the verdict: the closed questions are right or wrong,
  -- and the open one is worth what the teacher gave for it.
  case
    when e.n <= 2 then null
    when q.n = 1 and (st.n % 4) = 1 then 2.0
    when q.n = 1 then 0.0
    when q.n = 2 then 0.0
    else 2.4
  end,
  case when e.n <= 2 then null else u.id end,
  case when e.n <= 2 then null else now() - interval '1 day' end,
  -- The comment of the teacher: it says what happened with each answer, so
  -- the student reads a note that matches the verdict of the question.
  case
    when e.n <= 2 then null
    when q.n = 1 and (st.n % 4) = 1 then 'Correcta, despejaste bien la ecuación.'
    when q.n = 1 then 'Revisá el despeje: la solución es x = 3.'
    when q.n = 2 then 'Fijate en el máximo común divisor antes de simplificar.'
    else 'Explicaste el procedimiento; agregá el orden de las operaciones.'
  end,
  now(),
  now()
from public.schools s
join public.users u on u.email = 'docente01@sagcor.edu.co'
cross join (values (1), (2), (3)) as e(n)
cross join demo_students st
cross join (values (1), (2), (3)) as q(n)
where s.short_code = 'SAGCOR'
  and st.n <= 5
  and not (e.n = 1 and st.n = 1);

-- ---------------------------------------------------------------------------
-- The conversation of the student and their teacher
--
-- The panel of the messages reads empty without a thread: the student opens
-- "Mensajes" and finds a list with nobody in it. The demo thread is the one
-- of the teacher of the mathematics, and it says what a student really asks:
-- a doubt about a task that was already handed in.
-- ---------------------------------------------------------------------------
insert into public.chat_conversations (
  id, school_id, created_by, title, kind, created_at, updated_at
)
select
  'e1000000-0000-4000-8000-000000000001'::uuid,
  s.id,
  st.id,
  -- The title of a direct conversation is the name of the one on the other
  -- side, the same way the app names it when the student starts it.
  (
    select p.full_name
    from public.profiles p
    join public.users t on t.id = p.id
    where t.email = 'docente01@sagcor.edu.co'
  ),
  'direct'::public.chat_conversation_kind,
  now() - interval '2 days',
  now() - interval '1 hour'
from public.schools s
join public.users st on st.email = 'estudiante001@sagcor.edu.co'
where s.short_code = 'SAGCOR';

insert into public.chat_members (
  id, school_id, conversation_id, user_id, joined_at, last_read_at, created_at,
  updated_at
)
select
  ('e2000000-0000-4000-8000-0000000000' || lpad(m.n::text, 2, '0'))::uuid,
  s.id,
  'e1000000-0000-4000-8000-000000000001'::uuid,
  u.id,
  now() - interval '2 days',
  now(),
  now(),
  now()
from public.schools s
cross join (values (1), (2)) as m(n)
join public.users u on u.email = case m.n
  when 1 then 'estudiante001@sagcor.edu.co'
  else 'docente01@sagcor.edu.co'
end
where s.short_code = 'SAGCOR';

insert into public.chat_messages (
  id, school_id, conversation_id, sender_id, body, sent_at, created_at,
  updated_at
)
select
  ('e3000000-0000-4000-8000-0000000000' || lpad(m.n::text, 2, '0'))::uuid,
  s.id,
  'e1000000-0000-4000-8000-000000000001'::uuid,
  case when m.n % 2 = 1
    then (select id from public.users where email = 'docente01@sagcor.edu.co')
    else (select id from public.users where email = 'estudiante001@sagcor.edu.co')
  end,
  case m.n
    when 1 then 'Buen día, Mateo. ¿Cómo vas con el taller de ecuaciones? Cualquier duda me la escribes por acá.'
    when 2 then 'Buen día, profe. Ya lo entregué, pero no me aparece la retroalimentación del punto 2.'
    when 3 then 'Te la publico esta tarde. Revisé el procedimiento y vas bien: solo ajustá el último paso.'
    else 'Gracias, profe. ¿El taller de fracciones también lo revisa mañana?'
  end,
  now() - ((4 - m.n) || ' hours')::interval,
  now() - ((4 - m.n) || ' hours')::interval,
  now() - ((4 - m.n) || ' hours')::interval
from public.schools s
cross join (values (1), (2), (3), (4)) as m(n)
where s.short_code = 'SAGCOR';
