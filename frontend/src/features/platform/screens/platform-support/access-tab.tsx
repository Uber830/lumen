import { Eye, GraduationCap, KeyRound, Users } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Chip,
  EmptyState,
  SectionCard,
  SkeletonRows,
  StatCard,
  StatusPill,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import {
  SCHOOL_ROLE_LABEL,
  SUPPORT_ACCESS_STATUS_LABEL,
  SUPPORT_ACCESS_STATUS_TONE,
  type SchoolSummary,
  type SupportAccess,
  type SupportSchoolView,
} from "@/lib/platform/types";

type AccessTabProps = {
  /** The colleges of the network, for the picker. */
  schools: SchoolSummary[];
  /** The college that is being looked at. */
  schoolId: string;
  onSchoolChange: (schoolId: string) => void;
  /** The accesses of the team, the alive ones and the ones that ended. */
  access: SupportAccess[];
  accessLoading: boolean;
  /** The read-only view of the college that is selected. */
  view: SupportSchoolView | null;
  viewLoading: boolean;
  /** Give an access to the selected college. */
  onGrant: (reason: string) => void;
  granting: boolean;
  /** Take an access back before it ends. */
  onRevoke: (membershipId: string) => void;
  revoking: boolean;
  /** What the server refused, if it refused something. */
  error: string | null;
};

/** The access of the platform team to a school: read-only, audited and expirable. */
export function AccessTab({
  schools,
  schoolId,
  onSchoolChange,
  access,
  accessLoading,
  view,
  viewLoading,
  onGrant,
  granting,
  onRevoke,
  revoking,
  error,
}: AccessTabProps) {
  const [reason, setReason] = useState("");

  const schoolName = (id: string) => schools.find((item) => item.id === id)?.name ?? "Colegio";

  const alive = access.filter((item) => item.school_id === schoolId && item.status === "activo");

  function giveAccess() {
    const motive = reason.trim();
    if (!schoolId || motive.length === 0) return;
    onGrant(motive);
    setReason("");
  }

  return (
    <div className="space-y-4">
      <SectionCard
        title="Acceso del equipo al colegio"
        description="Un acceso de solo lectura: no abre nada del colegio y termina solo a las ocho horas."
        className="overflow-hidden"
        bodyClassName="p-0"
      >
        <Toolbar>
          <select
            value={schoolId}
            onChange={(event) => onSchoolChange(event.target.value)}
            aria-label="Colegio que se mira"
            className="h-9 max-w-72 rounded-idx border border-input bg-card px-2.5 text-sm"
          >
            <option value="">Todos los colegios</option>
            {schools.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <div className="ml-auto">
            <Chip tone="muted">{accessLoading ? "—" : `${access.length} acceso(s)`}</Chip>
          </div>
        </Toolbar>

        {accessLoading ? (
          <SkeletonRows rows={4} columns={5} />
        ) : access.length === 0 ? (
          <EmptyState
            title="Sin accesos"
            description="El equipo de la plataforma no ha mirado ningún colegio todavía."
          />
        ) : (
          <TableShell>
            <table className="w-full text-[13.4px]">
              <caption className="sr-only">
                Accesos del equipo de la plataforma a los colegios.
              </caption>
              <thead className="table-head-band">
                <tr>
                  <th scope="col" className={tableHeadClass}>
                    Persona
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Colegio
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Motivo
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Estado
                  </th>
                  <th scope="col" className={`${tableHeadClass} text-right`}>
                    Vence
                  </th>
                </tr>
              </thead>
              <tbody>
                {access.map((item) => (
                  <tr key={item.membership_id} className="transition-colors hover:bg-muted">
                    <td className={tableCellClass}>
                      <span className="block font-medium text-foreground">
                        {item.full_name ?? item.username}
                      </span>
                      <span className="block font-mono text-[12px] text-muted-foreground">
                        {item.username}
                      </span>
                    </td>
                    <td className={tableCellClass}>{schoolName(item.school_id)}</td>
                    <td className={tableCellClass}>
                      <span className="block max-w-[26ch] truncate" title={item.reason}>
                        {item.reason || "—"}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill
                        label={SUPPORT_ACCESS_STATUS_LABEL[item.status] ?? item.status}
                        tone={SUPPORT_ACCESS_STATUS_TONE[item.status] ?? "muted"}
                      />
                    </td>
                    <td
                      className={`${tableCellClass} text-right text-[12.5px] text-muted-foreground`}
                    >
                      {new Date(item.support_until).toLocaleString("es-CO", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </SectionCard>

      <SectionCard
        title="Dar acceso"
        description="El acceso se escribe en la auditoría con el motivo del caso."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Motivo del acceso (el caso que se trabaja)"
            aria-label="Motivo del acceso"
            className="h-9 min-w-[16rem] flex-1 rounded-idx border border-input bg-card px-2.5 text-sm"
          />
          <Button
            icon={KeyRound}
            onClick={giveAccess}
            disabled={!schoolId || reason.trim().length === 0 || granting}
          >
            Dar acceso
          </Button>
        </div>
        {!schoolId && (
          <p className="mt-2.5 text-[12.5px] text-muted-foreground">
            Elige primero el colegio al que se le da acceso.
          </p>
        )}
        {error && <p className="mt-2.5 text-[12.5px] text-destructive">{error}</p>}
      </SectionCard>

      <SectionCard
        title="Vista de solo lectura"
        description="Lo que el equipo ve del colegio: sus cifras, sus cursos y su gente."
      >
        {viewLoading ? (
          <SkeletonRows rows={4} columns={4} />
        ) : !view ? (
          <EmptyState
            title="Elige un colegio"
            description="La vista de solo lectura se abre con un colegio."
          />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Estudiantes"
                value={String(view.students)}
                icon={GraduationCap}
                tone="primary"
              />
              <StatCard label="Docentes" value={String(view.teachers)} icon={Users} tone="teal" />
              <StatCard
                label="Cursos"
                value={String(view.courses.length)}
                icon={Eye}
                tone="muted"
              />
              <StatCard
                label="Código de acceso"
                value={view.access_code}
                icon={KeyRound}
                tone="warning"
                delta={view.short_code}
              />
            </div>

            <div>
              <h3 className="mb-2 text-[13px] font-semibold">Cursos</h3>
              {view.courses.length === 0 ? (
                <p className="text-[12.5px] text-muted-foreground">
                  El colegio todavía no tiene cursos.
                </p>
              ) : (
                <TableShell>
                  <table className="w-full text-[13.4px]">
                    <caption className="sr-only">Cursos del colegio.</caption>
                    <thead className="table-head-band">
                      <tr>
                        <th scope="col" className={tableHeadClass}>
                          Curso
                        </th>
                        <th scope="col" className={tableHeadClass}>
                          Grado
                        </th>
                        <th scope="col" className={`${tableHeadClass} text-right`}>
                          Estudiantes
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.courses.map((course) => (
                        <tr key={course.id} className="transition-colors hover:bg-muted">
                          <td className={tableCellClass}>{course.name}</td>
                          <td className={tableCellClass}>{course.grade_label}</td>
                          <td className={`${tableCellClass} text-right`}>{course.students}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableShell>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-[13px] font-semibold">Personas</h3>
              {view.members.length === 0 ? (
                <p className="text-[12.5px] text-muted-foreground">
                  El colegio todavía no tiene personas registradas.
                </p>
              ) : (
                <TableShell>
                  <table className="w-full text-[13.4px]">
                    <caption className="sr-only">Personas del colegio.</caption>
                    <thead className="table-head-band">
                      <tr>
                        <th scope="col" className={tableHeadClass}>
                          Persona
                        </th>
                        <th scope="col" className={tableHeadClass}>
                          Usuario
                        </th>
                        <th scope="col" className={tableHeadClass}>
                          Rol
                        </th>
                        <th scope="col" className={tableHeadClass}>
                          Estado
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.members.map((member) => (
                        <tr key={member.user_id} className="transition-colors hover:bg-muted">
                          <td className={tableCellClass}>{member.full_name ?? "—"}</td>
                          <td className={`${tableCellClass} font-mono text-[12px]`}>
                            {member.username}
                          </td>
                          <td className={tableCellClass}>
                            {SCHOOL_ROLE_LABEL[member.role] ?? member.role}
                          </td>
                          <td className={tableCellClass}>
                            <StatusPill
                              label={member.status}
                              tone={member.status === "activo" ? "success" : "muted"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableShell>
              )}
            </div>

            {alive.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[12.5px] text-muted-foreground">
                  El equipo está dentro de este colegio. El acceso se puede quitar antes de que
                  termine:
                </span>
                {alive.map((item) => (
                  <Button
                    key={item.membership_id}
                    variant="danger"
                    size="xs"
                    onClick={() => onRevoke(item.membership_id)}
                    disabled={revoking}
                  >
                    Quitar el acceso de {item.full_name ?? item.username}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
