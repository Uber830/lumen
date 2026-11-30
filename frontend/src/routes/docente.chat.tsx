import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useMemo } from "react";

import { ChatPanel, type ChatContact } from "@/components/chat-panel";
import { PageHeader } from "@/components/ui-kit";
import {
  useCourseSubjects,
  useSchoolMembers,
  useStudentEnrollments,
  useTeacherAssignments,
} from "@/features/academics/hooks";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";

export const Route = createFileRoute("/docente/chat")({
  head: () => ({
    meta: [
      { title: "Mensajes — Lumen" },
      {
        name: "description",
        content: "Chat interno del docente con administración y estudiantes.",
      },
      { property: "og:title", content: "Mensajes — Lumen" },
      { property: "og:description", content: "Comunicación interna del colegio, en un solo hilo." },
    ],
  }),
  component: DocenteChat,
});

function DocenteChat() {
  const { session } = useRouteContext({ from: "/docente/chat" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const members = useSchoolMembers(schoolId);
  const enrollments = useStudentEnrollments(schoolId);
  const assignments = useTeacherAssignments(schoolId);
  const courseSubjects = useCourseSubjects(schoolId);

  /**
   * Who the teacher can write to: the administration of the school, the
   * other teachers, and the students of their own courses.
   */
  const contacts = useMemo<ChatContact[]>(() => {
    const rows = members.data ?? [];
    const nameOf = new Map(rows.map((member) => [member.user_id, member.full_name]));

    // The subject of each course subject of the school, by id.
    const subjectOfCourseSubject = new Map(
      (courseSubjects.data ?? []).map((item) => [item.id, item.subject_name]),
    );

    // The subjects each teacher of the school teaches: the assignments
    // say who teaches what, and the course subjects say how it is called.
    const subjectsOfTeacher = new Map<string, string[]>();
    for (const assignment of assignments.data ?? []) {
      const subject = subjectOfCourseSubject.get(assignment.course_subject_id);
      if (!subject) continue;
      const list = subjectsOfTeacher.get(assignment.teacher_id) ?? [];
      if (!list.includes(subject)) list.push(subject);
      subjectsOfTeacher.set(assignment.teacher_id, list);
    }

    const admins = rows
      .filter((member) => member.role === "school_admin" && member.user_id !== teacherId)
      .map((member) => ({
        user_id: member.user_id,
        full_name: member.full_name,
        group: "admin" as const,
      }));

    /*
      The other teachers of the school: the colleagues of the teacher.
      The group already says who they are, so the second line says what
      they teach: the teacher writes to a colleague about a subject. A
      colleague without a subject has no second line at all.
    */
    const colleagues = rows
      .filter((member) => member.role === "teacher" && member.user_id !== teacherId)
      .map((member) => ({
        user_id: member.user_id,
        full_name: member.full_name,
        detail: subjectsOfTeacher.get(member.user_id)?.join(" · "),
        group: "teacher" as const,
      }));

    // The students of the courses the teacher teaches: the enrollments
    // of those courses, joined with the names of the members.
    const courseIds = new Set(myCourseSubjects.items.map((item) => item.course_id));
    const subjectOf = new Map(
      myCourseSubjects.items.map((item) => [item.course_id, item.subject_name]),
    );

    const students = (enrollments.data ?? [])
      .filter((enrollment) => enrollment.status === "active" && courseIds.has(enrollment.course_id))
      .map((enrollment) => ({
        user_id: enrollment.student_id,
        full_name: nameOf.get(enrollment.student_id) ?? "Estudiante",
        detail: subjectOf.get(enrollment.course_id),
        group: "student" as const,
      }));

    // The same student in two courses is one contact.
    const seen = new Set<string>();
    return [...admins, ...colleagues, ...students].filter((contact) => {
      if (seen.has(contact.user_id)) return false;
      seen.add(contact.user_id);
      return true;
    });
  }, [
    members.data,
    enrollments.data,
    myCourseSubjects.items,
    assignments.data,
    courseSubjects.data,
    teacherId,
  ]);

  return (
    <>
      <PageHeader
        title="Mensajes"
        subtitle="La administración del colegio, tus colegas docentes y los estudiantes de tus cursos"
      />
      <ChatPanel session={session} contacts={contacts} />
    </>
  );
}
