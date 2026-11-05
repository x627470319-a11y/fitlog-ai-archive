import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { sessionCookieName } from "@/lib/server/auth";
import { canUsePrograms, userFromSessionToken } from "@/lib/server/programRepository";
import "@/features/programs/programs.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "燃记教练计划 · 燃记 Fitlog" };

/** 燃记教练计划 is internal-test only: anyone outside admins + allowlist gets a plain 404 page. */
export default async function ProgramsLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const user = userFromSessionToken(store.get(sessionCookieName())?.value);
  if (!canUsePrograms(user)) notFound();
  return children;
}
