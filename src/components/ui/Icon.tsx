import type { LucideIcon } from "lucide-react";

/** The one icon wrapper (DESIGN-SPEC.md): Lucide line icons, stroke 1.75, sizes 14/16/20/24, aligned to the text midline. */
export function Icon({ as: C, size = 16, className }: { as: LucideIcon; size?: 14 | 16 | 20 | 24; className?: string }) {
  return <C size={size} strokeWidth={1.75} aria-hidden="true" className={className ? `ds-icon ${className}` : "ds-icon"} />;
}
