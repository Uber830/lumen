import { useRouteContext } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, PageHeader, SectionCard } from "@/components/ui-kit";
import { useCourseSubjects } from "@/features/academics/hooks";
import type { SchoolMember } from "@/features/academics/types";
import type { CourseSubjectItem } from "@/features/admin/course-subject-chips";
import { CredentialSheet, type CredentialRow } from "@/features/admin/credential-sheet";
import { MemberEditDialog } from "@/features/admin/member-edit-dialog";
import { MemberManageDialog } from "@/features/admin/member-manage-dialog";
import {
  useSchoolCourseOptions,
  useSchoolTeachers,
  type SchoolMemberRow,
} from "@/lib/school/community";
import { useInviteUser, useUpdateMembership } from "@/lib/users/invitations";

import { TeachersBulkActions } from "./bulk-actions";
import { TeacherCreateDialog } from "./create-dialog";
import { TeachersTable } from "./table";
import { TeachersToolbar } from "./toolbar";

export function DocentesPage() {
  const { session } = useRouteContext({ from: "/admin/docentes" });
  const schoolId = session.primarySchoolId;
  // The name that goes on the sheet of credentials.
  const schoolName = session.school?.display_name || session.school?.name || "El colegio";

  // The list is filtered and paginated in the server: the school may
  // have hundreds of teachers and the browser never sees all of them.
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [page, setPage] = useState(1);

  const teachers = useSchoolTeachers({ q: query, status, course_id: courseId, page });
  const courses = useSchoolCourseOptions();
  const courseSubjects = useCourseSubjects(schoolId);

  const invite = useInviteUser();
  const updateMembership = useUpdateMembership();

  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  // The course and the subject the new teacher is assigned to.
  const [newCourseSubjectId, setNewCourseSubjectId] = useState("");
  // The data of access of the users just created: the username and the
  // PIN, shown once so the admin can print the card of each person.
  const [credentials, setCredentials] = useState<CredentialRow[]>([]);
  // The teacher whose management modal is open, and the one being edited.
  const [selectedTeacher, setSelectedTeacher] = useState<SchoolMemberRow | null>(null);
  const [editingTeacher, setEditingTeacher] = useState<SchoolMemberRow | null>(null);
  // The rows the administrator picked: the bar acts on all of them.
  const [picked, setPicked] = useState<string[]>([]);

  const total = teachers.data?.total ?? 0;

  // The name of each course subject: the row of the teacher carries the
  // ids, the list of the school carries the names.
  const labelOfCourseSubject = useMemo(() => {
    const labels = new Map<string, string>();
    for (const item of courseSubjects.data ?? []) {
      labels.set(item.id, `${item.course_name} · ${item.subject_name}`);
    }
    return labels;
  }, [courseSubjects.data]);

  /** The courses and subjects of a teacher, ready to be shown. */
  function courseSubjectsOf(teacher: SchoolMemberRow): CourseSubjectItem[] {
    return (teacher.course_subject_ids ?? []).map((id) => ({
      id,
      label: labelOfCourseSubject.get(id) ?? "Materia",
    }));
  }

  // The dialog of the old view works with the member of the school. The
  // row of the new list carries everything it needs.
  function asMember(row: SchoolMemberRow): SchoolMember {
    return {
      membership_id: row.membership_id,
      school_id: schoolId ?? "",
      user_id: row.user_id,
      role: "teacher",
      is_primary: true,
      joined_at: row.joined_at,
      full_name: row.full_name ?? "",
      username: row.username,
      email: null,
      phone: null,
      avatar_url: null,
      revoked_at: row.revoked_at,
      account_activated: row.account_activated,
      access: row.access,
      access_reason: row.access_reason,
      courses: row.courses,
      subjects: row.subjects,
      course_subject_ids: row.course_subject_ids,
    };
  }

  // A new filter starts again on the first page: the second page of the
  // previous filter is not the second page of this one.
  const applyQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const applyStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const applyCourse = (value: string) => {
    setCourseId(value);
    setPage(1);
  };

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !fullName.trim() || !schoolId) return;
    const created = await invite.mutateAsync({
      username: username.trim(),
      full_name: fullName.trim(),
      role: "teacher",
      school_id: schoolId,
      is_primary: true,
      // The course and the subject the admin picked: the teacher is
      // assigned to it, so it has material to see from the start.
      ...(newCourseSubjectId ? { course_subject_ids: [newCourseSubjectId] } : {}),
    });
    setCredentials((prev) => [
      {
        fullName: fullName.trim(),
        role: "Docente",
        username: created.username,
        pin: created.pin,
      },
      ...prev,
    ]);
    setUsername("");
    setFullName("");
    setNewCourseSubjectId("");
    setOpen(false);
  }

  /** Turn the access of the picked teachers on or off. */
  async function onBulkAccess(revoked: boolean) {
    for (const membershipId of picked) {
      try {
        await updateMembership.mutateAsync({ membershipId, revoked });
      } catch {
        // The error of the last one is shown below the bar.
      }
    }
    setPicked([]);
  }

  return (
    <>
      <PageHeader
        title="Docentes"
        subtitle={`${teachers.isLoading ? "—" : total} docentes registrados en el colegio. Asigna cursos y revisa el acceso a la plataforma.`}
        actions={
          <Button icon={Plus} onClick={() => setOpen(true)}>
            Nuevo docente
          </Button>
        }
      />

      <CredentialSheet
        rows={credentials}
        schoolName={schoolName}
        subject="docentes"
        onHide={() => setCredentials([])}
      />

      <TeacherCreateDialog
        open={open}
        setOpen={setOpen}
        onCreate={onCreate}
        fullName={fullName}
        setFullName={setFullName}
        username={username}
        setUsername={setUsername}
        newCourseSubjectId={newCourseSubjectId}
        setNewCourseSubjectId={setNewCourseSubjectId}
        courseSubjects={courseSubjects}
        invite={invite}
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <TeachersToolbar
          query={query}
          applyQuery={applyQuery}
          status={status}
          applyStatus={applyStatus}
          courseId={courseId}
          applyCourse={applyCourse}
          courses={courses}
          teachers={teachers}
          total={total}
        />

        <TeachersBulkActions
          picked={picked}
          setPicked={setPicked}
          updateMembership={updateMembership}
          onBulkAccess={onBulkAccess}
        />

        <TeachersTable
          teachers={teachers}
          picked={picked}
          setPicked={setPicked}
          setOpen={setOpen}
          setSelectedTeacher={setSelectedTeacher}
          setPage={setPage}
          courseSubjectsOf={courseSubjectsOf}
        />
      </SectionCard>

      {/* The foot of the view: the state of the system, so that a page
          is never a blank rectangle. */}
      <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <span>
          La búsqueda y los filtros se ejecutan en el servidor, sobre los datos del colegio.
        </span>
      </p>

      {selectedTeacher && (
        <MemberManageDialog
          member={asMember(selectedTeacher)}
          roleLabel="docente"
          onClose={() => setSelectedTeacher(null)}
          onEdit={() => {
            setEditingTeacher(selectedTeacher);
            setSelectedTeacher(null);
          }}
        />
      )}

      {editingTeacher && (
        <MemberEditDialog
          member={{
            membership_id: editingTeacher.membership_id,
            full_name: editingTeacher.full_name,
            username: editingTeacher.username,
            course_subject_ids: editingTeacher.course_subject_ids,
          }}
          role="teacher"
          onClose={() => setEditingTeacher(null)}
          onSaved={() => setEditingTeacher(null)}
        />
      )}
    </>
  );
}
