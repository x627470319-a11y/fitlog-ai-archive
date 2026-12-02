"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { checkProgramsAccess } from "@/features/programs/access";

// IA 2026-11-04: 训练记录 and 燃记教练计划 live under the bottom 「计划」 tab; the 训练馆 page has
// no top tabs any more (see GymHeaderNav). Styles: qa2.css (.training-views).

export function TrainingViews({ active, recordsDate }: { recordsDate?: string; active: "plan" | "records" | "programs" | "gym" }) {
  const [programs, setPrograms] = useState(false);
  useEffect(() => { let alive = true; checkProgramsAccess().then((ok) => { if (alive) setPrograms(ok); }); return () => { alive = false; }; }, []);
  return <nav className="training-views" aria-label="计划栏目">
    <Link href="/plan" aria-current={active === "plan" ? "page" : undefined} data-testid="entry-plan">我的计划</Link>
    {programs ? <Link href="/programs" aria-current={active === "programs" ? "page" : undefined} data-testid="entry-programs">燃记教练计划</Link> : null}
    <Link href={recordsDate ? `/training?date=${recordsDate}#training-history` : "/training"} aria-current={active === "records" ? "page" : undefined} data-testid="entry-records">训练记录</Link>
  </nav>;
}
