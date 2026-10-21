import type { Metadata } from "next";

// QA2 #24: per-page <title> (template in app/layout.tsx).
export const metadata: Metadata = { title: "食物库" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
