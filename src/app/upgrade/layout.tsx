import type { Metadata } from "next";

// QA2 #24: per-page <title> (template in app/layout.tsx).
export const metadata: Metadata = { title: "保存试用记录" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
