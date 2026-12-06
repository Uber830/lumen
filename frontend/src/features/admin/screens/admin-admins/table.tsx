import { ShieldCheck, X } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import { MemberAvatar } from "@/components/member-avatar";
import {
  Button,
  PanelTable,
  Chip,
  EmptyState,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import type { DeleteConfirmationResult } from "@/components/use-delete-confirmation";
import { formatShortDate } from "@/lib/school/material";
import type { SchoolAdmin } from "@/lib/school/team";
import type { SchoolAdminsResult } from "@/lib/school/team";

type AdminsTableProps = {
  admins: SchoolAdminsResult;
  canManage: boolean;
  setDetail: Dispatch<SetStateAction<SchoolAdmin | null>>;
  adminToRemove: DeleteConfirmationResult;
};

export function AdminsTable({ admins, canManage, setDetail, adminToRemove }: AdminsTableProps) {
  return (
    <>
      {admins.isError ? (
        <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
          {admins.error.message}
        </p>
      ) : admins.isLoading ? (
        <div className="px-[18px] py-4" aria-hidden>
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-4 py-[11px]">
              <span className="h-[11px] w-[190px] animate-pulse rounded bg-muted" />
              <span className="h-[18px] w-[84px] animate-pulse rounded-idx bg-muted" />
            </div>
          ))}
        </div>
      ) : (admins.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Sin administradores"
          description="Invita al primer administrador del colegio para que pueda entrar al panel."
        />
      ) : (
        <TableShell>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Administradores del colegio, con su rango y su estado
            </caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Administrador
                </th>
                <th scope="col" className={tableHeadClass}>
                  Ingreso
                </th>
                <th scope="col" className={tableHeadClass}>
                  Rol
                </th>
                <th scope="col" className={tableHeadClass}>
                  Estado
                </th>
                <th scope="col" className={`${tableHeadClass} text-right`}>
                  Acción
                </th>
              </tr>
            </thead>
            <tbody>
              {(admins.data ?? []).map((admin) => (
                <tr key={admin.membership_id} className="transition-colors hover:bg-muted">
                  <td className={tableCellClass}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MemberAvatar name={admin.full_name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{admin.full_name}</p>
                        <p className="truncate text-[12px] text-muted-foreground">
                          {admin.email ?? "Sin correo"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`${tableCellClass} font-mono text-[12.4px] text-foreground`}>
                    {formatShortDate(admin.joined_at)}
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone={admin.admin_role === "principal" ? "info" : "muted"} dot>
                      {admin.admin_role === "principal" ? "Principal" : "Secundario"}
                    </Chip>
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone={admin.status === "activo" ? "teal" : "muted"} dot>
                      {admin.status === "activo" ? "Activo" : "Inactivo"}
                    </Chip>
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setDetail(admin)}>
                        Gestionar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={X}
                        aria-disabled={!canManage || admin.admin_role === "principal"}
                        aria-describedby={
                          canManage
                            ? admin.admin_role === "principal"
                              ? "admins-remove-principal"
                              : undefined
                            : "admins-manage-reason"
                        }
                        title={
                          !canManage
                            ? "Esta acción la hace el administrador principal del colegio."
                            : admin.admin_role === "principal"
                              ? "El colegio debe tener al menos un administrador principal."
                              : "Quitar del equipo"
                        }
                        onClick={() => {
                          if (!canManage || admin.admin_role === "principal") return;
                          adminToRemove.ask({
                            id: admin.membership_id,
                            title: `a ${admin.full_name}`,
                            description:
                              "La persona deja de tener acceso al panel del colegio. Su historial se conserva.",
                            confirmLabel: "Quitar del equipo",
                          });
                        }}
                      >
                        Quitar
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
        </TableShell>
      )}
    </>
  );
}
