"use client";
import { apiPath } from "@/lib/shared/basePath";

// 名师计划 is internal-test only; entries appear only when /api/programs/access answers 200.
// One request per page load (shared by the 训练 tabs, the 计划 page and the today card).
let programsAccess: Promise<boolean> | null = null;
export function checkProgramsAccess() {
  programsAccess ??= fetch(apiPath("/programs/access")).then((r) => r.ok).catch(() => { programsAccess = null; return false; });
  return programsAccess;
}
