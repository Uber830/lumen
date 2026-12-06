import { type UseQueryResult } from "@tanstack/react-query";
import { type Dispatch, type SetStateAction } from "react";

import { AuditEventPanel } from "@/features/platform/audit-event-panel";
import { CaseComposer } from "@/features/platform/case-composer";
import { CasePanel } from "@/features/platform/case-panel";
import { NewCaseDialog } from "@/features/platform/new-case-dialog";
import {
  type AuditEntry,
  type CaseSummary,
  type Page,
  type SchoolSummary,
} from "@/lib/platform/types";

type SupportPanelsProps = {
  openId: string | null;
  setOpenId: Dispatch<SetStateAction<string | null>>;
  items: CaseSummary[];
  setReplyTo: Dispatch<SetStateAction<CaseSummary[] | null>>;
  auditEvent: AuditEntry | null;
  setAuditEvent: Dispatch<SetStateAction<AuditEntry | null>>;
  schools: UseQueryResult<Page<SchoolSummary>, Error>;
  replyTo: CaseSummary[] | null;
  newCaseOpen: boolean;
  setNewCaseOpen: Dispatch<SetStateAction<boolean>>;
};

export function SupportPanels({
  openId,
  setOpenId,
  items,
  setReplyTo,
  auditEvent,
  setAuditEvent,
  schools,
  replyTo,
  newCaseOpen,
  setNewCaseOpen,
}: SupportPanelsProps) {
  return (
    <>
      <CasePanel
        key={openId ?? "sin-caso"}
        caseId={openId}
        onClose={() => setOpenId(null)}
        onReply={(id) => {
          const target = items.find((item) => item.id === id);
          setReplyTo(target ? [target] : []);
        }}
      />

      <AuditEventPanel
        key={auditEvent?.id ?? "sin-evento"}
        event={auditEvent}
        schoolName={
          auditEvent?.school_id
            ? (schools.data?.items.find((school) => school.id === auditEvent.school_id)?.name ??
              null)
            : null
        }
        onClose={() => setAuditEvent(null)}
      />

      <CaseComposer
        open={replyTo !== null}
        cases={replyTo ?? []}
        onClose={() => setReplyTo(null)}
      />

      <NewCaseDialog open={newCaseOpen} onClose={() => setNewCaseOpen(false)} />
    </>
  );
}
