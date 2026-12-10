// The bar of a module: its name, what it is and its sections as tabs. The screen of
// the section keeps its own header: the bar says where the reader is and the
// screen says what it shows.

import type { ReactNode } from "react";

import { SegmentedControl } from "@/components/ui-kit";
import type { AppModule } from "@/lib/navigation/modules";

export function ModulePage({
  module,
  section,
  onSection,
  children,
}: {
  module: AppModule;
  /** The key of the section that is open. */
  section: string;
  onSection: (key: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[20px] font-bold tracking-[-0.03em] text-foreground">{module.name}</h1>
        <p className="text-[12.8px] text-muted-foreground">{module.description}</p>
      </div>
      <div className="ml-auto">
        <SegmentedControl
          ariaLabel={`Secciones de ${module.name}`}
          value={section}
          onChange={onSection}
          options={module.sections.map((item) => ({ id: item.key, label: item.label }))}
        />
      </div>
    </div>
  );
}
