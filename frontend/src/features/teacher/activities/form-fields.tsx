// =============================================================================
// The fields of the forms of the teacher.
// -----------------------------------------------------------------------------
// The task and the evaluation are written in a dialog, and the dialogs
// share the shape of their fields: a label in monospaced capitals, the
// control below it and the hint that explains it. These are those
// fields, so both forms use them.
// =============================================================================

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils";

/** The class of the controls of the forms. */
const controlClass =
  "w-full rounded-idx border border-input bg-card px-3 py-2 text-[13.4px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring";

/** A field of a form: the label, the control and the hint. */
export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  /** The line that explains what the control wants. */
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("block", className)}>
      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <span className="mt-1.5 block">{children}</span>
      {hint ? <span className="mt-1 block text-[12px] text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

/** A text field of a form. */
export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(controlClass, className)} />;
}

/** A textarea of a form. */
export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(controlClass, "resize-y", className)} />;
}

/** A select of a form. */
export function SelectInput({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(controlClass, className)} />;
}
