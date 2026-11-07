import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="page-stack legal-page">
      <section className="panel legal-panel">
        <Link className="legal-back" href="/"><ChevronLeft size={16} aria-hidden="true" />返回燃记</Link>
        <h1>{title}</h1>
        <p className="legal-updated">更新日期：{updated}</p>
        {children}
        <nav className="legal-links" aria-label="相关说明">
          <Link href="/privacy">隐私政策</Link>
          <Link href="/account-deletion">注销账号</Link>
          <Link href="/credits">素材署名</Link>
        </nav>
      </section>
    </div>
  );
}
