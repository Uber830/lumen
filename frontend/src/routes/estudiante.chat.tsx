import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useMemo } from "react";

import { ChatPanel, type ChatContact } from "@/components/chat-panel";
import { PageHeader } from "@/components/ui-kit";
import { useMyTeachers } from "@/features/student/use-my-teachers";
import { useMyClassmates } from "@/features/student/use-my-classmates";

export const Route = createFileRoute("/estudiante/chat")({
  head: () => ({
    meta: [
      { title: "Mensajes — Lumen" },
      {
        name: "description",
        content: "Chat del estudiante con sus docentes.",
      },
      { property: "og:title", content: "Mensajes — Lumen" },
      { property: "og:description", content: "Consultá con tus docentes desde la plataforma." },
    ],
  }),
  component: EstudianteChat,
});

function EstudianteChat() {
  const { session } = useRouteContext({ from: "/estudiante/chat" });
  const teachers = useMyTeachers(session.primarySchoolId);
  const classmates = useMyClassmates(session.primarySchoolId);

  /**
   * The people the student can write to: their teachers and the
   * classmates of their courses.
   */
  const contacts = useMemo<ChatContact[]>(() => {
    const teacherContacts = (teachers.data ?? []).map((teacher) => ({
      user_id: teacher.user_id,
      full_name: teacher.full_name,
      detail: teacher.subjects.join(", ") || undefined,
      group: "teacher" as const,
    }));

    const classmateContacts = (classmates.data ?? []).map((classmate) => ({
      user_id: classmate.user_id,
      full_name: classmate.full_name,
      detail: "Compañero de clase",
      group: "student" as const,
    }));

    return [...teacherContacts, ...classmateContacts];
  }, [teachers.data, classmates.data]);

  return (
    <>
      <PageHeader title="Mensajes" subtitle="Consultas con tus docentes y tus compañeros" />
      <ChatPanel session={session} contacts={contacts} />
    </>
  );
}
