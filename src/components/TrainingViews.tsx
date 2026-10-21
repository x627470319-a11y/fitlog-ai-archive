import Link from "next/link";

// QA2 #20: styles live in qa2.css (global) — a route-level CSS module was preloaded by every
// prefetch of /training and logged "preloaded but not used". The heavy gym route isn't prefetched
// either, so its CSS isn't preloaded on the records page.
export function TrainingViews({ active }: { active: "gym" | "records" }) {
  return <nav className="training-views" aria-label="训练方式">
    <Link href="/training/gym" prefetch={false} aria-current={active === "gym" ? "page" : undefined}>我的训练馆</Link>
    <Link href="/training" aria-current={active === "records" ? "page" : undefined}>训练记录</Link>
  </nav>;
}
