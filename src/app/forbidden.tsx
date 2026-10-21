import Link from "next/link";
import { Home, ShieldAlert } from "lucide-react";

// QA #25 / QA2 #22: root forbidden boundary — rendered with HTTP 403 whenever forbidden() is called.
export default function Forbidden() {
  return (
    <div className="page-stack">
      <section className="panel status-page">
        <span className="status-page-icon" aria-hidden="true"><ShieldAlert size={30} /></span>
        <h1>没有访问权限</h1>
        <p>管理后台只对管理员开放。如果你需要管理权限，请联系管理员。</p>
        <div className="status-page-actions">
          <Link className="button primary" href="/"><Home size={18} />回到首页</Link>
        </div>
      </section>
    </div>
  );
}
