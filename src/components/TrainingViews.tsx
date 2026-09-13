import Link from "next/link";
import styles from "./TrainingViews.module.css";

export function TrainingViews({ active }: { active: "gym" | "records" }) {
  return <nav className={styles.views} aria-label="训练方式">
    <Link href="/training/gym" aria-current={active === "gym" ? "page" : undefined}>我的训练馆</Link>
    <Link href="/training" aria-current={active === "records" ? "page" : undefined}>训练记录</Link>
  </nav>;
}
