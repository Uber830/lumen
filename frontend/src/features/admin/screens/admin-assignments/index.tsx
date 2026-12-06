import { useRouteContext } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button, PageHeader, Pagination, SectionCard } from "@/components/ui-kit";
import { useDeleteConfirmation } from "@/components/use-delete-confirmation";
import {
  useCourseSubjects,
  useCreateTeacherAssignment,
  useDeleteTeacherAssignment,
  useSchoolMembers,
} from "@/features/academics/hooks";
import { useSchoolCourseOptions } from "@/lib/school/community";
import { useSchoolAssignments, type SchoolAssignment } from "@/lib/school/cycles";

import { AssignmentFormDialog } from "./form-dialog";
import { AssignmentsTable } from "./table";
import { AssignmentsToolbar } from "./toolbar";

/** How many teachers are on a page. */
const PAGE_SIZE = 10;

export function AsignacionesPage() {
  const { session } = useRouteContext({ from: "/admin/asignaciones" });
  const schoolId = session.primarySchoolId;

  const [teacherFilter, setTeacherFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  // The page of the list of teachers.
  const [page, setPage] = useState(1);
  const assignments = useSchoolAssignments(
    teacherFilter === "all" ? undefined : teacherFilter,
    courseFilter === "all" ? undefined : courseFilter,
    page,
  );

  // The write side keeps using the academic hooks: an assignment is the
  // same operation it always was.
  const courseSubjects = useCourseSubjects(schoolId);
  const teachers = useSchoolMembers(schoolId, "teacher");
  const courses = useSchoolCourseOptions();
  const createAssignment = useCreateTeacherAssignment(schoolId ?? "");
  const deleteAssignment = useDeleteTeacherAssignment(schoolId ?? "");

  // The form adds a subject to a teacher. When it comes from a row,
  // the teacher is the one of that row and does not change.
  const [formOpen, setFormOpen] = useState(false);
  const [fixedTeacher, setFixedTeacher] = useState<{ id: string; name: string } | null>(null);
  const [teacherId, setTeacherId] = useState("");
  const [courseSubjectId, setCourseSubjectId] = useState("");
  const [justAssigned, setJustAssigned] = useState<string | null>(null);

  // Removing an assignment asks for confirmation: the teacher stops
  // seeing the content of that subject.
  const assignmentToDelete = useDeleteConfirmation();

  // The list of the subjects of a teacher: the counter opens it to
  // read it, the column of the actions opens it to act on it.
  const [subjectsDialog, setSubjectsDialog] = useState<{
    teacherId: string;
    withActions: boolean;
  } | null>(null);

  const teacherOptions = useMemo(
    () =>
      (teachers.data ?? []).map((teacher) => ({
        value: teacher.user_id,
        label: teacher.full_name,
        hint: teacher.email ?? undefined,
      })),
    [teachers.data],
  );

  const courseSubjectOptions = useMemo(
    () =>
      (courseSubjects.data ?? []).map((cs) => ({
        value: cs.id,
        label: `${cs.course_name} · ${cs.subject_name}`,
        hint:
          cs.assigned_teachers > 0
            ? `${cs.assigned_teachers} docente(s) asignado(s)`
            : "Sin docentes",
      })),
    [courseSubjects.data],
  );

  const noTeachers = teacherOptions.length === 0;
  const noCourseSubjects = courseSubjectOptions.length === 0;

  // The rows are the teachers, not the assignments: the person is the
  // one that repeats, and what matters is what each one teaches. The
  // server groups them and cuts the page.
  const byTeacher = (assignments.data?.items ?? []).map((group) => ({
    teacherId: group.teacher_id,
    name: group.teacher_name ?? "Docente",
    email: group.teacher_email,
    avatarUrl: group.teacher_avatar_url,
    assignments: group.assignments,
    visibleMaterialsCount: group.visible_materials_count,
  }));
  const visibleGroups = byTeacher;

  const totalAssignments = byTeacher.reduce((total, group) => total + group.assignments.length, 0);

  function openCreate(fixed?: { id: string; name: string }) {
    setFixedTeacher(fixed ?? null);
    setTeacherId(fixed?.id ?? "");
    setCourseSubjectId("");
    setJustAssigned(null);
    setFormOpen(true);
  }

  /** Removing an assignment asks for confirmation: the teacher stops
      seeing the content of that subject. */
  function askRemoveAssignment(assignment: SchoolAssignment) {
    assignmentToDelete.ask({
      id: assignment.id,
      title: `la asignación de ${
        assignment.teacher_name ?? "el docente"
      } a ${assignment.course_name ? `${assignment.course_name} · ` : ""}${assignment.subject_name}`,
      description:
        "El docente deja de tener esa materia asignada y deja de ver su material. Los contenidos y las tareas que ya subió se conservan.",
      confirmLabel: "Quitar asignación",
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teacherId || !courseSubjectId) return;

    await createAssignment.mutateAsync({
      course_subject_id: courseSubjectId,
      teacher_id: teacherId,
    });
    setJustAssigned(fixedTeacher ? `Materia asignada a ${fixedTeacher.name}` : "Asignación creada");
    setFormOpen(false);
    setFixedTeacher(null);
  }

  const pending = createAssignment.isPending;

  return (
    <>
      <PageHeader
        title="Asignaciones"
        subtitle="Vincula docentes con cursos y materias. Cada asignación habilita el acceso al contenido."
        actions={
          <Button icon={Plus} onClick={() => openCreate()}>
            Nueva asignación
          </Button>
        }
      />

      <AssignmentFormDialog
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        fixedTeacher={fixedTeacher}
        setFixedTeacher={setFixedTeacher}
        teacherId={teacherId}
        setTeacherId={setTeacherId}
        teacherOptions={teacherOptions}
        noTeachers={noTeachers}
        courseSubjectId={courseSubjectId}
        setCourseSubjectId={setCourseSubjectId}
        courseSubjectOptions={courseSubjectOptions}
        noCourseSubjects={noCourseSubjects}
        createAssignment={createAssignment}
        onSubmit={onSubmit}
        pending={pending}
      />

      {justAssigned && (
        <p role="status" className="mb-3 text-[13px] text-success">
          {justAssigned}
        </p>
      )}

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <AssignmentsToolbar
          teacherFilter={teacherFilter}
          setTeacherFilter={setTeacherFilter}
          teacherOptions={teacherOptions}
          courseFilter={courseFilter}
          setCourseFilter={setCourseFilter}
          courses={courses}
          assignments={assignments}
          totalAssignments={totalAssignments}
        />

        <AssignmentsTable
          assignments={assignments}
          visibleGroups={visibleGroups}
          subjectsDialog={subjectsDialog}
          setSubjectsDialog={setSubjectsDialog}
          openCreate={openCreate}
          askRemoveAssignment={askRemoveAssignment}
        />
        {deleteAssignment.error && (
          <p role="alert" className="px-[18px] py-4 text-[13px] text-destructive">
            {deleteAssignment.error.message}
          </p>
        )}
        {(assignments.data?.total ?? 0) > 0 && (
          <Pagination
            page={assignments.data?.page ?? 1}
            pageCount={assignments.data?.pages ?? 0}
            total={assignments.data?.total ?? 0}
            pageSize={assignments.data?.per_page ?? PAGE_SIZE}
            onPageChange={setPage}
            always
          />
        )}
      </SectionCard>

      <ConfirmDialog
        open={assignmentToDelete.target !== null}
        title={`Quitar ${assignmentToDelete.target?.title ?? "la asignación"}`}
        description={assignmentToDelete.target?.description}
        confirmLabel={assignmentToDelete.target?.confirmLabel ?? "Quitar asignación"}
        pending={deleteAssignment.isPending}
        onCancel={assignmentToDelete.close}
        onConfirm={() => {
          const id = assignmentToDelete.target?.id;
          if (!id) return;
          deleteAssignment.mutate(id, {
            onSuccess: () => {
              setJustAssigned("Asignación quitada");
              assignmentToDelete.close();
            },
          });
        }}
      />

      {/* The foot of the view: the state of the system, so that a page
          is never a blank rectangle. */}
      <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <span>
          Cada docente aparece una sola vez con todas sus materias: cada asignación habilita el
          acceso del docente al material de esa materia, que es lo que abre el contenido que el
          equipo de plataforma habilitó para el colegio.
        </span>
      </p>
    </>
  );
}
