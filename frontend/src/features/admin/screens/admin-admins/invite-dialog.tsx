import { UserPlus } from "lucide-react";
import type { Dispatch, FormEvent, SetStateAction } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Button } from "@/components/ui-kit";
import type { InviteAdminResult } from "@/lib/school/team";

type AdminInviteDialogProps = {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  onInvite: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  fullName: string;
  setFullName: Dispatch<SetStateAction<string>>;
  username: string;
  setUsername: Dispatch<SetStateAction<string>>;
  invite: InviteAdminResult;
};

export function AdminInviteDialog({
  open,
  setOpen,
  onInvite,
  fullName,
  setFullName,
  username,
  setUsername,
  invite,
}: AdminInviteDialogProps) {
  return (
    <>
      {/* The form lives in a modal: the list of the team does not move
          when the principal opens it. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[16px]">Invitar administrador</DialogTitle>
            <DialogDescription>
              La persona recibe un enlace para crear su contraseña y entra al panel del colegio.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-3" onSubmit={onInvite}>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Nombre completo
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Carlos Mendoza"
                className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Usuario
              </span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                pattern="[a-z0-9._-]{3,40}"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="carlos.mendoza"
                className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Minúsculas, números, punto, guion y guion bajo. Es con este texto que la persona
                entra.
              </p>
            </label>

            {/* The rank is not a choice: the school has one principal
                and the person inviting is that principal. */}
            <div className="rounded-idx border border-border bg-secondary px-3 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Rango
              </p>
              <p className="mt-1 text-[13px] font-medium text-foreground">Secundario</p>
              <p className="mt-1 text-[12.4px] leading-snug text-muted-foreground">
                El colegio tiene un solo administrador principal. Los administradores nuevos entran
                como secundarios; para cederles el rango, usa «Ceder el rango» en su ficha.
              </p>
            </div>

            {invite.error && (
              <p role="alert" className="text-[13px] text-destructive">
                {invite.error.message}
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" icon={UserPlus} disabled={invite.isPending}>
                {invite.isPending ? "Invitando..." : "Enviar invitación"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
