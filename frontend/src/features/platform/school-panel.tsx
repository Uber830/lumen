import {
  AlertTriangle,
  BookOpen,
  Check,
  KeyRound,
  LifeBuoy,
  LogIn,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/dialog";
import { Button, Callout, StatusPill, Tag } from "@/components/ui-kit";
import { CopyValue } from "@/features/platform/access-data-card";
import { AccessSwitch } from "@/features/platform/access-switch";
import { ApiError } from "@/lib/api/client";
import {
  useCloseAdminSession,
  useCreateSchoolAdmin,
  useDeleteSchool,
  useIssueSchoolAdminPin,
  useSchool,
  useSetSchoolMaterialAccess,
  useStartAdminSession,
} from "@/lib/platform/hooks";
import type { AdminPinResponse, SchoolAdminCreated } from "@/lib/platform/types";
import {
  MATERIAL_STATUS_LABEL,
  MATERIAL_STATUS_TONE,
  SCHOOL_STATUS_LABEL,
  SCHOOL_STATUS_TONE,
} from "@/lib/platform/types";
import { cn } from "@/lib/utils";

/** Figures and catalog coverage; a 409 lists the schools to confirm. */
export function SchoolPanel({
  schoolId,
  onClose,
  className,
}: {
  schoolId: string | null;
  onClose: () => void;
  className?: string;
}) {
  const school = useSchool(schoolId);
  const setAccess = useSetSchoolMaterialAccess();
  const issueAdminPin = useIssueSchoolAdminPin();
  const createAdmin = useCreateSchoolAdmin();
  const startSession = useStartAdminSession();
  const closeSession = useCloseAdminSession();
  const eraseSchool = useDeleteSchool();

  const [pendingRemoval, setPendingRemoval] = useState<{ id: string; name: string }[] | null>(null);
  // The PIN that was just issued, with the school it belongs to. It is shown once, and it never
  // travels to another school: the panel checks the id before showing it.
  const [issued, setIssued] = useState<{ schoolId: string; pin: AdminPinResponse } | null>(null);
  // The piece that was about to lose the school.
  const [pendingMaterial, setPendingMaterial] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The administrator that the team is giving to a school that has none: the name it
  // writes and the account that comes back with its PIN.
  const [adminName, setAdminName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [newAdmin, setNewAdmin] = useState<SchoolAdminCreated | null>(null);
  // The help: the reason of the case, written when the session opens.
  const [helpReason, setHelpReason] = useState("");
  // The erasure: the name the team has to write to confirm it.
  const [erasing, setErasing] = useState(false);
  const [eraseName, setEraseName] = useState("");
  // The figures the server sends when the school carries data.
  const [figures, setFigures] = useState<{ students: number; teachers: number } | null>(null);

  const detail = school.data;
  // The help session that is alive in the school, if the team is inside.
  const activeSession = detail?.admin_sessions?.find((item) => item.state === "activo") ?? null;

  async function onIssueAdminPin() {
    if (!detail) return;
    setProblem(null);
    try {
      const pin = await issueAdminPin.mutateAsync(detail.id);
      setIssued({ schoolId: detail.id, pin });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo emitir el PIN.");
    }
  }

  /** Give an administrator to a school that has none: it is what opens its door. */
  async function onCreateAdmin() {
    if (!detail || !adminName.trim()) {
      setProblem("Escribe el nombre de quien va a manejar el colegio.");
      return;
    }
    setProblem(null);
    try {
      const created = await createAdmin.mutateAsync({
        schoolId: detail.id,
        admin_name: adminName.trim(),
        admin_username: adminUsername.trim() || null,
      });
      setNewAdmin(created);
      setAdminName("");
      setAdminUsername("");
      setNotice("El administrador quedó creado.");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo crear el administrador.");
    }
  }

  async function toggleMaterial(materialId: string, title: string, enabled: boolean) {
    if (!detail) return;
    setProblem(null);
    try {
      await setAccess.mutateAsync({ schoolId: detail.id, materialId, enabled });
      setNotice(`${title}: ${enabled ? "con acceso" : "sin acceso"}.`);
    } catch (error) {
      // A published piece that loses a school needs a confirmation:
      // the server says which schools are affected.
      if (error instanceof ApiError && error.status === 409) {
        const affected = (error.body as { affected?: { id: string; name: string }[] })?.affected;
        setPendingRemoval(affected ?? []);
        setPendingMaterial(materialId);
        return;
      }
      setProblem(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  }

  async function confirmRemoval() {
    if (!detail || !pendingMaterial) return;
    setProblem(null);
    try {
      await setAccess.mutateAsync({
        schoolId: detail.id,
        materialId: pendingMaterial,
        enabled: false,
        confirm: true,
      });
      setNotice("El acceso se actualizó.");
      setPendingRemoval(null);
      setPendingMaterial(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  }

  /** Open the help: the team enters the school as its administrator. */
  async function onStartHelp() {
    if (!detail || helpReason.trim().length === 0) {
      setProblem("Escribe el motivo de la ayuda: el caso que se trabaja.");
      return;
    }
    setProblem(null);
    try {
      await startSession.mutateAsync({
        schoolId: detail.id,
        reason: helpReason.trim(),
      });
      setHelpReason("");
      setNotice("Ya estás dentro del colegio: puedes cargarle sus personas desde su panel.");
      // The scope of the session changed: the page is loaded again so
      // the panel of the school opens with it.
      window.location.assign("/admin");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo abrir la sesión de ayuda.");
    }
  }

  /** Leave the school: the help is done. */
  async function onCloseHelp(membershipId: string) {
    setProblem(null);
    try {
      await closeSession.mutateAsync(membershipId);
      setNotice("Saliste del colegio.");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo cerrar la sesión.");
    }
  }

  /** Erase the school with everything it holds. */
  async function onEraseSchool() {
    if (!detail) return;
    setProblem(null);
    try {
      await eraseSchool.mutateAsync({ schoolId: detail.id, confirm: true });
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const body = error.body as { students?: number; teachers?: number } | undefined;
        setFigures({ students: body?.students ?? 0, teachers: body?.teachers ?? 0 });
        return;
      }
      setProblem(error instanceof Error ? error.message : "No se pudo borrar el colegio.");
    }
  }

  return (
    <Dialog open={Boolean(schoolId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showClose={false}
        className={cn(
          "fixed right-0 top-0 left-auto flex h-dvh max-h-none w-full max-w-lg translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-l border-border bg-card p-0 shadow-lift sm:rounded-none",
          className,
        )}
      >
        <div className="flex items-start gap-3 border-b border-border px-5 py-4 text-left">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-[16px]">{detail?.name ?? "Colegio"}</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs">
              {detail
                ? [detail.short_code, detail.city].filter(Boolean).join(" · ")
                : "Los datos de la institución."}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar el panel"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {problem && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive-soft px-3 py-2 text-xs text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
              {problem}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg border border-success/40 bg-success-soft px-3 py-2 text-xs text-success"
            >
              <Check className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
              {notice}
            </p>
          )}

          {detail && (
            <>
              <section>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  El colegio
                </h3>
                <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Estado</dt>
                  <dd>
                    <StatusPill
                      label={SCHOOL_STATUS_LABEL[detail.status] ?? detail.status}
                      tone={SCHOOL_STATUS_TONE[detail.status] ?? "muted"}
                    />
                  </dd>
                  <dt className="text-muted-foreground">Estudiantes</dt>
                  <dd>
                    {detail.students > 0 ? (
                      detail.students.toLocaleString("es-CO")
                    ) : (
                      <span className="text-muted-foreground">Sin reportar</span>
                    )}
                  </dd>
                  <dt className="text-muted-foreground">Docentes</dt>
                  <dd>
                    {detail.teachers > 0 ? (
                      detail.teachers.toLocaleString("es-CO")
                    ) : (
                      <span className="text-muted-foreground">Sin reportar</span>
                    )}
                  </dd>
                  <dt className="text-muted-foreground">Material</dt>
                  <dd>
                    {detail.covered} de {detail.total} piezas publicadas
                  </dd>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">
                  Los grados, los estudiantes y los docentes los carga y los actualiza el
                  administrador del colegio.
                </p>
              </section>

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  <Users className="size-3.5" strokeWidth={1.9} aria-hidden />
                  Administradores
                </h3>
                {detail.admins.length === 0 ? (
                  <div className="space-y-3 rounded-lg border border-warning/40 bg-warning-soft px-3 py-3">
                    <p className="text-xs text-warning">
                      Este colegio no tiene administrador: está cerrado y nadie puede entrar.
                    </p>
                    <label className="grid gap-1 text-sm">
                      <span className="text-xs font-medium">Nombre del administrador *</span>
                      <input
                        value={adminName}
                        onChange={(event) => setAdminName(event.target.value)}
                        placeholder="Lucía Ferreyra"
                        className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      <span className="text-xs font-medium">Usuario</span>
                      <input
                        value={adminUsername}
                        onChange={(event) => setAdminUsername(event.target.value.toLowerCase())}
                        placeholder="lucia.ferreyra"
                        className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
                      />
                      <span className="text-[11px] text-muted-foreground">
                        Si lo dejas vacío, Lumen propone uno a partir del nombre.
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => void onCreateAdmin()}
                      disabled={createAdmin.isPending}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                    >
                      <UserPlus className="size-4" strokeWidth={1.9} aria-hidden />
                      {createAdmin.isPending ? "Creando..." : "Crear el administrador"}
                    </button>
                  </div>
                ) : (
                  <ul className="flex flex-col divide-y divide-border">
                    {detail.admins.map((admin) => (
                      <li key={admin.username} className="flex items-center gap-3 py-2.5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {admin.full_name || admin.username}
                          </span>
                          <span className="block font-mono text-xs text-muted-foreground">
                            {admin.username} ·{" "}
                            {admin.admin_role === "principal" ? "Rector" : "Coordinación"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {newAdmin && (
                  <Callout
                    tone="warning"
                    className="mt-3"
                    title={"Datos de acceso de " + newAdmin.username}
                  >
                    <p className="font-mono text-[13px] tracking-[0.14em]">{newAdmin.pin}</p>
                    <p className="mt-1 text-xs">
                      El PIN se muestra una sola vez: anótalo y entrégaselo en persona.
                    </p>
                  </Callout>
                )}
              </section>

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  <KeyRound className="size-3.5" strokeWidth={1.9} aria-hidden />
                  Datos de acceso
                </h3>
                <ul className="flex flex-col divide-y divide-border">
                  <li className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">Código del colegio</span>
                      <span className="block font-mono text-xs tracking-[0.12em] text-muted-foreground">
                        {detail.access_code || "—"}
                      </span>
                    </span>
                    {detail.access_code && (
                      <CopyValue value={detail.access_code} label="el código del colegio" />
                    )}
                  </li>
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  El código identifica al colegio ante el equipo de Lumen. Los miembros entran con
                  su usuario y su PIN.
                </p>
                <button
                  type="button"
                  onClick={() => void onIssueAdminPin()}
                  disabled={issueAdminPin.isPending}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {issueAdminPin.isPending
                    ? "Emitiendo..."
                    : "Emitir un PIN nuevo para el administrador"}
                </button>
                {issued && issued.schoolId === detail.id && (
                  <Callout tone="warning" className="mt-3" title={"PIN de " + issued.pin.username}>
                    <p className="font-mono text-[13px] tracking-[0.14em]">{issued.pin.pin}</p>
                    <p className="mt-1 text-xs">
                      Se muestra una sola vez: anótalo y entrégaselo en persona. El anterior deja de
                      funcionar.
                    </p>
                  </Callout>
                )}
              </section>

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  <BookOpen className="size-3.5" strokeWidth={1.9} aria-hidden />
                  Cobertura de catálogo
                </h3>
                <ul className="flex flex-col divide-y divide-border">
                  {detail.catalog.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.code} · {item.type} · {item.area}
                        </span>
                      </span>
                      <StatusPill
                        label={MATERIAL_STATUS_LABEL[item.status]}
                        tone={MATERIAL_STATUS_TONE[item.status]}
                      />
                      <AccessSwitch
                        checked={item.enabled}
                        disabled={setAccess.isPending}
                        label={`Acceso de ${detail.name} a ${item.title}`}
                        onToggle={() => void toggleMaterial(item.id, item.title, !item.enabled)}
                      />
                    </li>
                  ))}
                  {detail.catalog.length === 0 && (
                    <li className="py-2.5 text-sm text-muted-foreground">
                      La biblioteca de recursos está vacía.
                    </li>
                  )}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  El interruptor habilita o retira el material para este colegio. El cambio aplica
                  de inmediato.
                </p>
              </section>

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  <LifeBuoy className="size-3.5" strokeWidth={1.9} aria-hidden />
                  Ayuda al colegio
                </h3>
                {activeSession ? (
                  <div className="space-y-3 rounded-lg border border-warning/40 bg-warning-soft px-3 py-3">
                    <p className="text-xs text-warning">
                      {activeSession.full_name ?? activeSession.username} está dentro como
                      administrador. La sesión termina sola a las{" "}
                      {new Date(activeSession.expires_at).toLocaleString("es-CO", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      .
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        icon={LogIn}
                        size="sm"
                        onClick={() => window.location.assign("/admin")}
                      >
                        Ir al panel del colegio
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void onCloseHelp(activeSession.membership_id)}
                        disabled={closeSession.isPending}
                      >
                        Salir del colegio
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-lg border border-border bg-muted/40 px-3 py-3">
                    <p className="text-xs text-muted-foreground">
                      Un colegio que está empezando puede pedirle al equipo que le cargue sus
                      estudiantes, sus docentes o sus administradores. La ayuda entra como su
                      administrador, caduca sola y queda en la auditoría.
                    </p>
                    <label className="grid gap-1 text-sm">
                      <span className="text-xs font-medium">Motivo de la ayuda</span>
                      <input
                        value={helpReason}
                        onChange={(event) => setHelpReason(event.target.value)}
                        placeholder="El colegio pidió que le carguemos sus estudiantes"
                        aria-label="Motivo de la ayuda"
                        className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
                      />
                    </label>
                    <Button
                      icon={LogIn}
                      size="sm"
                      onClick={() => void onStartHelp()}
                      disabled={startSession.isPending || helpReason.trim().length === 0}
                    >
                      {startSession.isPending ? "Entrando..." : "Entrar como administrador"}
                    </Button>
                  </div>
                )}
              </section>

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-3">
                  <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden />
                  Borrar el colegio
                </h3>
                <p className="text-xs text-muted-foreground">
                  Borra el colegio con todo lo que tiene: sus personas, sus cursos y sus notas. No
                  se puede deshacer.
                </p>
                {!erasing ? (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    className="mt-3"
                    onClick={() => {
                      setErasing(true);
                      setEraseName("");
                      setFigures(null);
                      setProblem(null);
                    }}
                  >
                    Borrar el colegio
                  </Button>
                ) : (
                  <div className="mt-3 space-y-3 rounded-lg border border-destructive/40 bg-destructive-soft px-3 py-3">
                    <p className="text-xs text-destructive">
                      Escribe <strong>{detail.name}</strong> para confirmar. Se borra todo: no hay
                      vuelta atrás.
                    </p>
                    {figures && (
                      <p className="text-xs text-destructive">
                        El colegio tiene {figures.students} estudiante(s) y {figures.teachers}{" "}
                        docente(s): se van con él.
                      </p>
                    )}
                    <input
                      value={eraseName}
                      onChange={(event) => setEraseName(event.target.value)}
                      placeholder={detail.name}
                      aria-label="El nombre del colegio"
                      className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void onEraseSchool()}
                        disabled={eraseName.trim() !== detail.name || eraseSchool.isPending}
                      >
                        {eraseSchool.isPending ? "Borrando..." : "Borrar para siempre"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setErasing(false);
                          setEraseName("");
                          setFigures(null);
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
              </section>

              {pendingRemoval && pendingRemoval.length > 0 && (
                <div className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-3 text-sm">
                  <p className="font-semibold text-warning">
                    Se va a quitar el acceso de {pendingRemoval.length} colegio(s):
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-xs text-warning">
                    {pendingRemoval.map((school) => (
                      <li key={school.id}>{school.name}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void confirmRemoval()}
                      disabled={setAccess.isPending}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingRemoval(null);
                        setPendingMaterial(null);
                      }}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {detail && (
          <div className="flex items-center gap-2 border-t border-border px-5 py-4">
            <Tag>
              {detail.covered} de {detail.total} con acceso
            </Tag>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
