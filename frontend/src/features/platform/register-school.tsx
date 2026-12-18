import { AlertTriangle, Check, Info } from "lucide-react";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { AccessDataCard } from "@/features/platform/access-data-card";
import { useCreateSchoolAdmin, useRegisterSchool } from "@/lib/platform/hooks";
import type { RegisteredSchool, SchoolAdminCreated } from "@/lib/platform/types";

/** The onboarding of a school, in two steps.
 *
 * The first step registers the school: the team only writes what it knows
 * at that moment. The second one gives it an administrator, the account
 * that opens the door of the school. Both can happen at different times:
 * a school without an administrator stays closed, and the console says so.
 */
export function RegisterSchool({ open, onClose }: { open: boolean; onClose: () => void }) {
  const register = useRegisterSchool();
  const createAdmin = useCreateSchoolAdmin();

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [code, setCode] = useState("");
  const [created, setCreated] = useState<RegisteredSchool | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const [adminName, setAdminName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [admin, setAdmin] = useState<SchoolAdminCreated | null>(null);

  function reset() {
    setName("");
    setCity("");
    setCode("");
    setCreated(null);
    setProblem(null);
    setAdminName("");
    setAdminUsername("");
    setAdmin(null);
    register.reset();
    createAdmin.reset();
  }

  async function onSubmit() {
    if (!name.trim()) {
      setProblem("Escribe el nombre del colegio.");
      return;
    }
    setProblem(null);
    try {
      const school = await register.mutateAsync({
        school_name: name.trim(),
        short_code: (code.trim() || name.trim()).slice(0, 16),
        city: city.trim() || null,
      });
      setCreated(school);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo registrar el colegio.");
    }
  }

  async function onCreateAdmin() {
    if (!created || !adminName.trim()) {
      setProblem("Escribe el nombre de quien va a manejar el colegio.");
      return;
    }
    setProblem(null);
    try {
      const createdAdmin = await createAdmin.mutateAsync({
        schoolId: created.school_id,
        admin_name: adminName.trim(),
        admin_username: adminUsername.trim() || null,
      });
      setAdmin(createdAdmin);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo crear el administrador.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {created ? (admin ? "Colegio listo" : "Colegio registrado") : "Registrar colegio"}
          </DialogTitle>
          <DialogDescription>
            {created
              ? admin
                ? "La institución entra a la plataforma con el catálogo completo y sin acceso a material hasta que se le habilite."
                : "El colegio quedó registrado. Ahora necesita un administrador: sin él, nadie entra."
              : "La institución entra a la plataforma con el catálogo completo y sin acceso a material hasta que se le habilite."}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <div className="space-y-4">
            {admin ? (
              <>
                <p className="flex items-start gap-2 rounded-lg border border-success/40 bg-success-soft px-3 py-2 text-xs text-success">
                  <Check className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
                  <span>
                    Entregá esta tarjeta a {admin.username}: con estos dos datos entra al panel.
                  </span>
                </p>
                <AccessDataCard data={{ username: admin.username, pin: admin.pin }} />
              </>
            ) : (
              <div className="space-y-3">
                <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
                  <span>
                    El colegio ya existe, pero está cerrado: la membresía del administrador es lo
                    que abre la puerta. Puedes darle uno ahora o más tarde, desde el panel del
                    colegio.
                  </span>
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
                    Si lo dejas vacío, Lumen propone uno a partir del nombre. Es único en toda la
                    plataforma: si ya está tomado, se numera.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => void onCreateAdmin()}
                  disabled={createAdmin.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                >
                  <Check className="size-4" strokeWidth={1.9} aria-hidden />
                  {createAdmin.isPending ? "Creando..." : "Crear el administrador"}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm sm:col-span-2">
              <span className="text-xs font-medium">Nombre del colegio *</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Colegio o instituto"
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
              />
            </label>

            <label className="grid gap-1 text-sm">
              <span className="text-xs font-medium">Ciudad</span>
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Bogotá"
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
              />
            </label>

            <label className="grid gap-1 text-sm">
              <span className="text-xs font-medium">Código corto</span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Se toma del nombre"
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
              />
            </label>

            <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
              <span>
                Los grados, los estudiantes y los docentes los reporta el colegio desde su panel.
                Acá solo se registra quién es.
              </span>
            </p>

            {problem && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive-soft px-3 py-2 text-xs text-destructive sm:col-span-2"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
                {problem}
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={() => {
              reset();
              onClose();
            }}
            className="rounded-lg border border-border px-3.5 py-2 text-sm font-semibold hover:bg-muted"
          >
            {created ? "Cerrar" : "Cancelar"}
          </button>
          {!created && (
            <button
              type="button"
              onClick={() => void onSubmit()}
              disabled={register.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              <Check className="size-4" strokeWidth={1.9} aria-hidden />
              Registrar colegio
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
