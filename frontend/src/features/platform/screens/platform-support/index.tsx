import { Send } from "lucide-react";
import { useState } from "react";

import { Button, PageHeader } from "@/components/ui-kit";
import {
  useAudit,
  useCaseOptions,
  useCases,
  usePlatformSchools,
  useResolveCase,
} from "@/lib/platform/hooks";
import { type AuditEntry, type CaseSummary } from "@/lib/platform/types";

import { AuditTab } from "./audit-tab";
import { CasesTab } from "./cases-tab";
import { SupportPanels } from "./support-panels";

const PER_PAGE = 10;

const LEVEL_TONE = {
  info: "info",
  warning: "warning",
  error: "danger",
} as const;

const LEVEL_LABEL = {
  info: "Info",
  warning: "Aviso",
  error: "Error",
} as const;

type Tab = "casos" | "auditoria";

export function Soporte() {
  const [tab, setTab] = useState<Tab>("casos");

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [level, setLevel] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<CaseSummary[] | null>(null);

  const [auditLevel, setAuditLevel] = useState("");
  const [auditSchool, setAuditSchool] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  // The event whose detail is open, if any.
  const [auditEvent, setAuditEvent] = useState<AuditEntry | null>(null);
  // The form that opens a conversation with a school.
  const [newCaseOpen, setNewCaseOpen] = useState(false);

  const schools = usePlatformSchools({ per_page: 50 });
  const caseOptions = useCaseOptions();
  const cases = useCases({ q, status, level, school_id: schoolId, page, per_page: PER_PAGE });
  const audit = useAudit({
    level: auditLevel,
    school_id: auditSchool,
    page: auditPage,
    per_page: PER_PAGE,
  });

  const total = cases.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));
  const items = cases.data?.items ?? [];
  const selectedCases = items.filter((item) => selected.includes(item.id));
  const resolve = useResolveCase();

  function toggleCase(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function resolveSelected() {
    for (const item of selectedCases) {
      await resolve.mutateAsync(item.id);
    }
    setSelected([]);
  }

  return (
    <>
      <PageHeader
        title="Soporte y auditoría"
        subtitle="Casos que llegan de los colegios, con su conversación y el registro de cada respuesta."
        actions={
          <Button icon={Send} onClick={() => setNewCaseOpen(true)}>
            Enviar solicitud
          </Button>
        }
      />

      <div className="mb-4 flex gap-1 border-b border-border">
        {(
          [
            ["casos", "Casos"],
            ["auditoria", "Auditoría"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-current={tab === key ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              tab === key
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "casos" ? (
        <CasesTab
          q={q}
          setQ={setQ}
          status={status}
          setStatus={setStatus}
          level={level}
          setLevel={setLevel}
          schoolId={schoolId}
          setSchoolId={setSchoolId}
          caseOptions={caseOptions}
          schools={schools}
          cases={cases}
          pageCount={pageCount}
          total={total}
          items={items}
          selected={selected}
          selectedCases={selectedCases}
          resolve={resolve}
          PER_PAGE={PER_PAGE}
          toggleCase={toggleCase}
          resolveSelected={resolveSelected}
          setPage={setPage}
          setSelected={setSelected}
          setReplyTo={setReplyTo}
          setOpenId={setOpenId}
        />
      ) : (
        <AuditTab
          audit={audit}
          schools={schools}
          auditSchool={auditSchool}
          setAuditSchool={setAuditSchool}
          setAuditPage={setAuditPage}
          auditLevel={auditLevel}
          setAuditLevel={setAuditLevel}
          setAuditEvent={setAuditEvent}
          LEVEL_TONE={LEVEL_TONE}
          LEVEL_LABEL={LEVEL_LABEL}
          PER_PAGE={PER_PAGE}
        />
      )}

      <SupportPanels
        openId={openId}
        setOpenId={setOpenId}
        items={items}
        setReplyTo={setReplyTo}
        auditEvent={auditEvent}
        setAuditEvent={setAuditEvent}
        schools={schools}
        replyTo={replyTo}
        newCaseOpen={newCaseOpen}
        setNewCaseOpen={setNewCaseOpen}
      />
    </>
  );
}
