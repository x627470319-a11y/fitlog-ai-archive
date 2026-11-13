export function readActiveProgram(owner: number): number | null {
  try { const value = Number(localStorage.getItem(`fitlog:active-program:v1:${owner}`)); return value > 0 && Number.isSafeInteger(value) ? value : null; } catch { return null; }
}
export function writeActiveProgram(owner: number, programId: number) {
  try { localStorage.setItem(`fitlog:active-program:v1:${owner}`, String(programId)); } catch { /* ignore */ }
}
