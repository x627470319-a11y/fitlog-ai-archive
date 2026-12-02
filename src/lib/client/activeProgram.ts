import type { UserProgram } from "@/lib/shared/programs";

export function readActiveProgram(owner: number): number | null {
  try { const value = Number(localStorage.getItem(`fitlog:active-program:v1:${owner}`)); return value > 0 && Number.isSafeInteger(value) ? value : null; } catch { return null; }
}
export function writeActiveProgram(owner: number, programId: number | null) {
  const key = `fitlog:active-program:v1:${owner}`;
  try {
    if (programId === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(programId));
  } catch { /* ignore */ }
}

/** Lists arrive most recently edited first. Prefer the active copy when a template has several. */
export function ownedProgramCopy(programs: UserProgram[], slug: string, preferredId: number | null) {
  return programs.find(p => p.id === preferredId && p.program_slug === slug)
    ?? programs.find(p => p.program_slug === slug);
}
