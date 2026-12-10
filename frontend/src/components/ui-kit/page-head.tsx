import type { ReactNode } from "react";

/** View header with one primary action on the right, named for what happens — never "Aceptar". */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-[22px] flex flex-wrap items-start gap-5">
      <div className="min-w-0">
        <h1 className="text-[27px] font-bold leading-tight tracking-[-0.022em]">{title}</h1>
        {subtitle && (
          <p className="mt-[3px] max-w-[70ch] text-[13.8px] text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

/** Creation head: module and course over the title, plus "Descartar" and "Publicar" actions. */
export function CreationHead({
  note,
  noteDetail,
  title,
  description,
  actions,
}: {
  /** The line that names the module, with its icon. */
  note: ReactNode;
  /** What follows the name of the module: the kind and the course. */
  noteDetail?: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border pb-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
          {note}
          {noteDetail ? <span className="text-muted-foreground/80">{noteDetail}</span> : null}
        </p>
        <h1 className="mt-[7px] text-[25px] font-bold leading-tight tracking-[-0.022em]">
          {title}
        </h1>
        {description ? (
          <p className="mt-[3px] max-w-[64ch] text-[13.5px] text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}
