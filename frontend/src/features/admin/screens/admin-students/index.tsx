import { useRouteContext } from "@tanstack/react-router";
import { Plus, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, PageHeader, SectionCard } from "@/components/ui-kit";
import { type SchoolMember } from "@/features/academics/types";
import { AccessDataCard, type AccessCredential } from "@/features/admin/access-data";
import type { BulkStudentCreated } from "@/lib/school/bulk";
import {
  useSchoolCourseOptions,
  useSchoolStudents,
  type SchoolMemberRow,
} from "@/lib/school/community";
import { useInviteUser, useUpdateMembership } from "@/lib/users/invitations";

import { BulkStudentsDialog } from "./bulk-dialog";
import { CredentialsTable } from "./credentials-table";
import { MemberDialogs } from "./member-dialogs";
import { NewStudentDialog } from "./new-student-dialog";
import { PageFootnote } from "./page-footnote";
import { StudentsBulkBar } from "./students-bulk-bar";
import { StudentsFilters } from "./students-filters";
import { StudentsList } from "./students-list";

export function EstudiantesPage() {
  const { session } = useRouteContext({ from: "/admin/estudiantes" });
  const schoolId = session.primarySchoolId;

  // The list is filtered and paginated in the server. The filter by
  // course is the one the administrator uses the most: the thinking
  // goes by courses, not by the whole list.
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [page, setPage] = useState(1);

  const students = useSchoolStudents({ q: query, status, course_id: courseId, page });
  const courses = useSchoolCourseOptions();

  const invite = useInviteUser();
  const updateMembership = useUpdateMembership();

  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [newCourseId, setNewCourseId] = useState("");
  const [credentials, setCredentials] = useState<AccessCredential[]>([]);
  // The bulk creation of a grade: the dialog and the table of credentials
  // it answers with.
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCredentials, setBulkCredentials] = useState<BulkStudentCreated[]>([]);
  const [bulkCourseId, setBulkCourseId] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<SchoolMemberRow | null>(null);
  // The student whose edit form is open.
  const [editingStudent, setEditingStudent] = useState<SchoolMemberRow | null>(null);
  // The rows the administrator picked: the bar acts on all of them.
  const [picked, setPicked] = useState<string[]>([]);

  const total = students.data?.total ?? 0;

  const courseOptions = useMemo(
    () =>
      (courses.data ?? []).map((course) => ({
        value: course.id,
        label: course.name,
        hint: course.grade_label,
      })),
    [courses.data],
  );

  function asMember(row: SchoolMemberRow): SchoolMember {
    return {
      membership_id: row.membership_id,
      school_id: schoolId ?? "",
      user_id: row.user_id,
      role: "student",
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
      course_ids: row.course_ids,
      average: row.average,
    };
  }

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
      role: "student",
      school_id: schoolId,
      is_primary: true,
      // The course the admin picked: the student is enrolled in it, so
      // it has material to see from the start.
      ...(newCourseId ? { course_ids: [newCourseId] } : {}),
    });
    setCredentials((prev) => [{ username: created.username, pin: created.pin }, ...prev]);
    setUsername("");
    setFullName("");
    setNewCourseId("");
    setOpen(false);
  }

  /** Turn the access of the picked students on or off. */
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
        title="Estudiantes"
        subtitle={`${students.isLoading ? "—" : total} estudiantes matriculados. Controla el acceso, el curso y el promedio.`}
        actions={
          <>
            <Button variant="outline" icon={Users} onClick={() => setBulkOpen(true)}>
              Alta masiva
            </Button>
            <Button icon={Plus} onClick={() => setOpen(true)}>
              Nuevo estudiante
            </Button>
          </>
        }
      />

      <div className="print:hidden">
        <AccessDataCard
          credentials={credentials}
          roleLabel="el estudiante"
          onHide={() => setCredentials([])}
        />
      </div>

      <CredentialsTable
        rows={bulkCredentials}
        courseLabel={
          courseOptions.find((course) => course.value === bulkCourseId)?.label ?? "el grado"
        }
        onHide={() => setBulkCredentials([])}
      />

      <BulkStudentsDialog
        open={bulkOpen}
        setOpen={setBulkOpen}
        courseOptions={courseOptions}
        onCreated={(rows, courseId) => {
          setBulkCourseId(courseId);
          setBulkCredentials(rows);
        }}
      />

      <NewStudentDialog
        open={open}
        setOpen={setOpen}
        onCreate={onCreate}
        fullName={fullName}
        setFullName={setFullName}
        username={username}
        setUsername={setUsername}
        newCourseId={newCourseId}
        setNewCourseId={setNewCourseId}
        courseOptions={courseOptions}
        invite={invite}
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <StudentsFilters
          query={query}
          applyQuery={applyQuery}
          status={status}
          applyStatus={applyStatus}
          courseId={courseId}
          applyCourse={applyCourse}
          courses={courses}
          students={students}
          total={total}
        />
        <StudentsBulkBar
          picked={picked}
          setPicked={setPicked}
          updateMembership={updateMembership}
          onBulkAccess={onBulkAccess}
        />
        <StudentsList
          students={students}
          picked={picked}
          setPicked={setPicked}
          setSelectedStudent={setSelectedStudent}
          setOpen={setOpen}
          setPage={setPage}
        />
      </SectionCard>
      <PageFootnote />
      <MemberDialogs
        selectedStudent={selectedStudent}
        setSelectedStudent={setSelectedStudent}
        editingStudent={editingStudent}
        setEditingStudent={setEditingStudent}
        asMember={asMember}
      />
    </>
  );
}
