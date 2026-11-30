-- =========================================================================
-- The case that mirrors a conversation of the school.
-- -------------------------------------------------------------------------
-- A message that a teacher writes to the administration of the school has
-- to reach the team of the platform: they are the ones who answer. That
-- message arrives at the desk of the support ("Soporte y auditoría") as a
-- case of the school, and the case points at the conversation it mirrors.
--
-- The pointer is what lets the answer travel back: what the platform
-- writes in the thread of the case is also written in the conversation,
-- so the teacher reads it in "Mensajes".
-- =========================================================================

alter table public.support_cases
  add column if not exists chat_conversation_id uuid;

-- The pointer cannot point at a conversation that does not exist: when
-- the conversation is deleted, the case keeps living and the answer
-- simply has no thread to travel back to.
alter table public.support_cases
  drop constraint if exists support_cases_chat_conversation_fk;
alter table public.support_cases
  add constraint support_cases_chat_conversation_fk
  foreign key (chat_conversation_id)
  references public.chat_conversations(id) on delete set null;

create unique index if not exists support_cases_chat_conversation_uq
  on public.support_cases (chat_conversation_id)
  where chat_conversation_id is not null;

-- The channel says how the case arrived, and a message of "Mensajes" is
-- a way of arriving that the desk now knows.
alter table public.support_cases
  drop constraint if exists support_cases_channel_ck;
alter table public.support_cases
  add constraint support_cases_channel_ck check (
    channel in (
      'formulario_colegio',
      'formulario_web',
      'correo',
      'llamada',
      'mensaje_colegio'
    )
  );
