import { useRouteContext, useRouter } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button, PageHeader, SectionCard } from "@/components/ui-kit";
import { useDeleteConfirmation } from "@/components/use-delete-confirmation";
import { ActivationLinksCard, type ActivationLink } from "@/features/admin/activation-links";
import {
  useInviteAdmin,
  useRemoveAdmin,
  useSchoolAdmins,
  useTransferPrincipal,
  useUpdateAdminRank,
  type SchoolAdmin,
} from "@/lib/school/team";
import { activationLink } from "@/lib/users/invitations";

import { AdminsBulkActions } from "./bulk-actions";
import { AdminDetailDialog } from "./detail-dialog";
import { AdminInviteDialog } from "./invite-dialog";
import { AdminsTable } from "./table";

export function AdministradoresPage() {
  const { session } = useRouteContext({ from: "/admin/administradores" });
  const router = useRouter();

  const admins = useSchoolAdmins();
  const invite = useInviteAdmin();
  const updateRank = useUpdateAdminRank();
  const transfer = useTransferPrincipal();
  const removeAdmin = useRemoveAdmin();

  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [activations, setActivations] = useState<ActivationLink[]>([]);
  // The administrator whose detail is open.
  const [detail, setDetail] = useState<SchoolAdmin | null>(null);
  // The rows the administrator picked: the bar acts on all of them.
  const [picked, setPicked] = useState<string[]>([]);
  const adminToRemove = useDeleteConfirmation();
  // The administrator who is about to receive the principal rank.
  const [toTransfer, setToTransfer] = useState<SchoolAdmin | null>(null);

  // The frontend does not decide what a rank may do: the API returns
  // the list. The action is disabled **with the reason**, not invisible.
  const canManage = session.permissions.includes("admins.manage");
  const total = admins.data?.length ?? 0;

  // The school has a single principal. The one who is in the team is
  // the one who can invite, so the new administrator always enters as
  // secondary: the rank is handed over from the file of the team.
  const principal = (admins.data ?? []).find((admin) => admin.admin_role === "principal") ?? null;
  const pickedIncludesPrincipal = picked.includes(principal?.membership_id ?? "");
  const bulkReason = pickedIncludesPrincipal
    ? "El colegio tiene un solo administrador principal: no se puede degradar al último."
    : "";

  async function onInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !fullName.trim()) return;

    const created = await invite.mutateAsync({
      email: email.trim(),
      full_name: fullName.trim(),
      admin_role: "secundario",
    });
    if (created.activation_token) {
      setActivations((prev) => [
        { email: created.email, link: activationLink(created.activation_token!) },
        ...prev,
      ]);
    }
    setEmail("");
    setFullName("");
    setOpen(false);
  }

  /** Pass the picked administrators to the secondary rank. */
  async function onBulkRank() {
    for (const membershipId of picked) {
      try {
        await updateRank.mutateAsync({ membership_id: membershipId, admin_role: "secundario" });
      } catch {
        // The error of the last one is shown below the bar.
      }
    }
    setPicked([]);
  }

  async function onTransfer() {
    if (!toTransfer) return;
    try {
      await transfer.mutateAsync({ membership_id: toTransfer.membership_id });
      setToTransfer(null);
      setDetail(null);
      // The caller gave the rank away: its own permissions change, so
      // the session is read again.
      await router.invalidate();
    } catch {
      // The error is shown below the detail, in Spanish.
    }
  }

  return (
    <>
      <PageHeader
        title="Administradores"
        subtitle={`${total} administradores con acceso al colegio. El principal puede administrar al resto.`}
        actions={
          <Button
            icon={UserPlus}
            aria-disabled={!canManage}
            aria-describedby={canManage ? undefined : "admins-manage-reason"}
            title={
              canManage
                ? "Invitar a un administrador del colegio"
                : "Esta acción la hace el administrador principal del colegio."
            }
            onClick={() => {
              if (!canManage) return;
              setOpen(true);
            }}
          >
            Invitar administrador
          </Button>
        }
      />

      {!canManage && (
        <p
          id="admins-manage-reason"
          className="mb-4 rounded-xl border border-border bg-card px-4 py-3 text-[13px] text-muted-foreground"
        >
          Tu rango es Secundario: puedes ver el equipo, pero no invitar a nadie ni cambiar un rango.
          Esa acción la hace el administrador principal del colegio.
        </p>
      )}

      <p id="admins-remove-principal" className="sr-only">
        El colegio debe tener al menos un administrador principal: a esa persona no se le puede
        quitar del equipo.
      </p>

      <ActivationLinksCard
        links={activations}
        roleLabel="el administrador"
        onHide={() => setActivations([])}
      />

      <AdminInviteDialog
        open={open}
        setOpen={setOpen}
        onInvite={onInvite}
        fullName={fullName}
        setFullName={setFullName}
        email={email}
        setEmail={setEmail}
        invite={invite}
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <AdminsBulkActions
          picked={picked}
          setPicked={setPicked}
          updateRank={updateRank}
          pickedIncludesPrincipal={pickedIncludesPrincipal}
          bulkReason={bulkReason}
          onBulkRank={onBulkRank}
        />

        <AdminsTable
          admins={admins}
          canManage={canManage}
          setDetail={setDetail}
          adminToRemove={adminToRemove}
        />
        {(updateRank.error || removeAdmin.error) && (
          <p role="alert" className="px-[18px] py-4 text-[13px] text-destructive">
            {(updateRank.error ?? removeAdmin.error)?.message}
          </p>
        )}
      </SectionCard>

      {/* The foot of the view: the state of the system, so that a page
          is never a blank rectangle. */}
      <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <span>
          Los permisos de cada rango los devuelve la API: el panel no decide qué puede hacer cada
          uno.
        </span>
      </p>

      <AdminDetailDialog
        detail={detail}
        setDetail={setDetail}
        canManage={canManage}
        transfer={transfer}
        setToTransfer={setToTransfer}
      />

      <ConfirmDialog
        open={adminToRemove.target !== null}
        title={`Quitar ${adminToRemove.target?.title ?? "al administrador"}`}
        description={adminToRemove.target?.description}
        confirmLabel={adminToRemove.target?.confirmLabel ?? "Quitar del equipo"}
        pending={removeAdmin.isPending}
        onCancel={adminToRemove.close}
        onConfirm={() => {
          const id = adminToRemove.target?.id;
          if (!id) return;
          removeAdmin.mutate(id, { onSuccess: adminToRemove.close });
        }}
      />

      <ConfirmDialog
        open={toTransfer !== null}
        title={toTransfer ? `Ceder el rango principal a ${toTransfer.full_name}` : "Ceder el rango"}
        description={
          toTransfer ? (
            <>
              <strong className="font-semibold text-foreground">{toTransfer.full_name}</strong>{" "}
              quedará como administrador principal: podrá cerrar periodos, invitar al equipo y
              cambiar la identidad del colegio. Tú sigues en el equipo, como administrador
              secundario.
            </>
          ) : undefined
        }
        confirmLabel="Ceder el rango"
        pending={transfer.isPending}
        onCancel={() => setToTransfer(null)}
        onConfirm={() => {
          void onTransfer();
        }}
      />
    </>
  );
}
