import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

/** Lumen's logo: the brand mark; it carries its own colours. */
export function BrandLogo({ className = "" }: { className?: string }) {
  return <BrandMark className={cn("size-[32px] shrink-0", className)} />;
}
