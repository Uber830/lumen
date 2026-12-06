import { KeyRound, Lock } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui-kit";
import { BulkBar } from "@/features/admin/bulk-bar";
import type { useUpdateMembership } from "@/lib/users/invitations";

type TeachersBulkActionsProps = {
  picked: string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  updateMembership: ReturnType<typeof useUpdateMembership>;
  onBulkAccess: (revoked: boolean) => Promise<void>;
};

export function TeachersBulkActions({
  picked,
  setPicked,
  updateMembership,
  onBulkAccess,
}: TeachersBulkActionsProps) {
  return (
    <BulkBar count={picked.length} onClear={() => setPicked([])}>
      <Button
        variant="outline"
        size="sm"
        icon={KeyRound}
        disabled={updateMembership.isPending}
        onClick={() => void onBulkAccess(false)}
      >
        Activar acceso
      </Button>
      <Button
        variant="outline"
        size="sm"
        icon={Lock}
        disabled={updateMembership.isPending}
        onClick={() => void onBulkAccess(true)}
      >
        Desactivar acceso
      </Button>
      {updateMembership.error && (
        <span role="alert" className="text-[12.5px] text-destructive">
          {updateMembership.error.message}
        </span>
      )}
    </BulkBar>
  );
}
