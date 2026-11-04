import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { sessionCookieName } from "@/lib/server/auth";
import { userFromSessionToken } from "@/lib/server/programRepository";
import "@/features/programs/programs.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "燃记教练计划后台 · 燃记 Fitlog" };

export default async function AdminProgramsLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const user = userFromSessionToken(store.get(sessionCookieName())?.value);
  if (user?.role !== "admin") notFound();
  return children;
}
