import { ShieldCheck } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui-kit";
import { BulkBar } from "@/features/admin/bulk-bar";
import type { useUpdateAdminRank } from "@/lib/school/team";

type AdminsBulkActionsProps = {
  picked: string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  updateRank: ReturnType<typeof useUpdateAdminRank>;
  pickedIncludesPrincipal: boolean;
  bulkReason: string;
  onBulkRank: () => Promise<void>;
};

export function AdminsBulkActions({
  picked,
  setPicked,
  updateRank,
  pickedIncludesPrincipal,
  bulkReason,
  onBulkRank,
}: AdminsBulkActionsProps) {
  return (
    <BulkBar count={picked.length} onClear={() => setPicked([])}>
      <Button
        variant="outline"
        size="sm"
        icon={ShieldCheck}
        disabled={updateRank.isPending || pickedIncludesPrincipal}
        aria-disabled={pickedIncludesPrincipal}
        aria-describedby={bulkReason ? "admins-bulk-reason" : undefined}
        title={bulkReason || "Pasar los seleccionados a administrador secundario"}
        onClick={() => {
          if (pickedIncludesPrincipal) return;
          void onBulkRank();
        }}
      >
        Cambiar a secundario
      </Button>
      {bulkReason && (
        <span id="admins-bulk-reason" className="text-[12.5px] text-muted-foreground">
          {bulkReason}
        </span>
      )}
      {updateRank.error && (
        <span role="alert" className="text-[12.5px] text-destructive">
          {updateRank.error.message}
        </span>
      )}
    </BulkBar>
  );
}
