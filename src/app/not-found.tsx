import Link from "next/link";
import { Compass, Home } from "lucide-react";

// QA #26: Chinese 404 page (was Next's English default).
export default function NotFound() {
  return (
    <div className="page-stack">
      <section className="panel status-page">
        <span className="status-page-icon" aria-hidden="true"><Compass size={30} /></span>
        <h1>页面不存在</h1>
        <p>这个链接可能已经失效，或者地址输错了。</p>
        <div className="status-page-actions">
          <Link className="button primary" href="/"><Home size={16} />回到首页</Link>
          <Link className="button secondary" href="/training/gym">去训练</Link>
        </div>
      </section>
    </div>
  );
}
