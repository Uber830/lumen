// The page of the modules: every module the role has and the screens inside it.
// The rail shows the modules too; this page is the one that explains them.

import { Link } from "@tanstack/react-router";

import { PageHeader, SectionCard } from "@/components/ui-kit";
import { modulesFor, sectionPath, type ModuleRole } from "@/lib/navigation/modules";

export function ModuleList({ role }: { role: ModuleRole }) {
  const modules = modulesFor(role);

  return (
    <>
      <PageHeader
        title="Módulos"
        subtitle="Los módulos que tienes abiertos y las pantallas que hay dentro de cada uno."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {modules.map((module) => (
          <SectionCard
            key={module.slug}
            title={module.name}
            description={module.description}
            leading={
              <module.icon className="size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
            }
          >
            <ul className="flex flex-col divide-y divide-border">
              {module.sections.map((section) => (
                <li
                  key={section.key}
                  className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <section.icon
                    className="size-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.9}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.3px] font-medium text-foreground">
                      {section.label}
                    </span>
                    <span className="block text-[12px] text-muted-foreground">
                      {section.description}
                    </span>
                  </span>
                  <Link
                    to={sectionPath(module, section)}
                    className="shrink-0 text-[12.5px] font-semibold text-primary hover:underline"
                  >
                    Abrir
                  </Link>
                </li>
              ))}
            </ul>
          </SectionCard>
        ))}
      </div>
    </>
  );
}
