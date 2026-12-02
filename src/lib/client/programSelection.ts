import { accountOwner } from "./accountOwner";
import { apiPath } from "@/lib/shared/basePath";
import type { UserProgram } from "@/lib/shared/programs";
import { readActiveProgram, writeActiveProgram } from "./activeProgram";

export type OwnedPrograms = {
  user_id: number; programs: UserProgram[]; active_program_id: number | null; has_active_selection: boolean;
};

const changeEvent = "fitlog:programs-updated";
let writes: Promise<unknown> = Promise.resolve();

export function queueProgramWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writes.then(operation);
  writes = result.catch(() => {});
  return result;
}

export function notifyProgramChanges() {
  window.dispatchEvent(new Event(changeEvent));
  try { localStorage.setItem(changeEvent, `${Date.now()}:${Math.random()}`); } catch { /* storage unavailable */ }
}

export function subscribeProgramChanges(refresh: () => void, clearAccount?: () => void) {
  const accountChanged = () => { clearAccount?.(); refresh(); };
  const storage = (e: StorageEvent) => { if (e.key === changeEvent) refresh(); };
  const visible = () => { if (document.visibilityState === "visible") refresh(); };
  const restored = (e: PageTransitionEvent) => { if (e.persisted) refresh(); };
  window.addEventListener(changeEvent, refresh);
  window.addEventListener("ranji:account-owner", accountChanged);
  window.addEventListener("focus", refresh);
  window.addEventListener("pageshow", restored);
  window.addEventListener("online", refresh);
  window.addEventListener("storage", storage);
  document.addEventListener("visibilitychange", visible);
  return () => {
    window.removeEventListener(changeEvent, refresh);
    window.removeEventListener("ranji:account-owner", accountChanged);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("pageshow", restored);
    window.removeEventListener("online", refresh);
    window.removeEventListener("storage", storage);
    document.removeEventListener("visibilitychange", visible);
  };
}

async function persistSelection(owner: number, id: number, migrate: boolean) {
  const response = await fetch(apiPath("/programs/mine"), { method: "PATCH", headers: { "Content-Type": "application/json", "X-Fitlog-Owner": String(owner) },
    body: JSON.stringify({ user_id: owner, program_id: id, only_if_unset: migrate }) });
  const result = await response.json();
  if (!response.ok || result.user_id !== owner) throw new Error(result.error || "切换计划失败，请重试。");
  writeActiveProgram(owner, result.active_program_id);
  notifyProgramChanges();
}

export function chooseActiveProgram(owner: number, id: number) {
  return queueProgramWrite(() => persistSelection(owner, id, false));
}

export async function loadOwnedPrograms(signal: AbortSignal): Promise<OwnedPrograms | null> {
  const read = async () => {
    const owner = accountOwner();
    const response = await fetch(apiPath("/programs/mine"), { signal, cache: "no-store",
      headers: owner ? { "X-Fitlog-Owner": String(owner) } : {} });
    if (response.status === 401 || response.status === 403 || response.status === 404) return null;
    if (!response.ok) throw new Error("当前计划加载失败，请重试。");
    const data = await response.json() as OwnedPrograms;
    if (signal.aborted || accountOwner() !== owner) return null;
    if (!Number.isSafeInteger(data.user_id) || response.headers.get("X-Fitlog-Owner") !== String(data.user_id)
      || (owner !== null && owner !== data.user_id) || (!owner && response.headers.get("X-Fitlog-Cached") === "1")) return null;
    return data;
  };
  let data = await read();
  if (!data || signal.aborted) return null;
  const oldId = readActiveProgram(data.user_id);
  if (!data.has_active_selection && oldId && data.programs.some(p => p.id === oldId)) {
    const owner = data.user_id;
    try {
      await queueProgramWrite(async () => { if (!signal.aborted) await persistSelection(owner, oldId, true); });
    } catch {
      if (signal.aborted) return null;
      // An owned copy can disappear while another tab is importing the old preference.
    }
    if (signal.aborted) return null;
    data = await read();
  }
  if (data?.has_active_selection && !signal.aborted) writeActiveProgram(data.user_id, data.active_program_id);
  return data;
}
