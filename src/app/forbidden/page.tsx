import type { Metadata } from "next";
import { forbidden } from "next/navigation";

export const metadata: Metadata = { title: "没有访问权限" };
export const dynamic = "force-dynamic";

// QA2 #22: the proxy redirects non-admins here from /admin; answer with a real 403 (renders app/forbidden.tsx).
export default function ForbiddenPage() {
  forbidden();
}
