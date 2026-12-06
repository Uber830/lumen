import { cn } from "@/lib/utils";

/**
 * The upload assistant, in three steps. Closed catalogs (types, areas, grades) come from the API.
 */
const STEPS = ["Origen del archivo", "Metadatos y acceso", "Revisión y publicación"];

export function WizardSteps({ step }: { step: number }) {
  return (
    <ol className="grid grid-cols-3 gap-2 px-1">
      {STEPS.map((label, index) => {
        const number = index + 1;
        return (
          <li key={label}>
            <span
              className={cn(
                "mb-1.5 block h-0.5 rounded-full",
                step > number ? "bg-success" : step === number ? "bg-primary" : "bg-muted",
              )}
              aria-hidden
            />
            <span
              className={cn(
                "block text-[11.5px]",
                step === number ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {number}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
