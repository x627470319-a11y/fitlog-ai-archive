"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Plus, Utensils } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import { ErrorBlock } from "@/components/StatusViews";
import { programGoals, programLevels, type CoachPublic, type ProgramSummary, type UserProgram } from "@/lib/shared/programs";
import { CoachAvatar, api, freqLabel, weeksLabel } from "@/features/programs/ui";
import { Suspense } from "react";
import { TrainingViews } from "@/components/TrainingViews";
import { gymAsset } from "@/features/gym/assets";
import type { MachineKind } from "@/features/gym/demo";

type ListData = { programs: ProgramSummary[]; coaches: (CoachPublic & { program_count: number })[] };
const FREQ = [{ k: "all", l: "全部" }, { k: "le3", l: "≤3 天" }, { k: "4", l: "4 天" }, { k: "ge5", l: "5 天+" }] as const;
const EQUIP = [{ k: "all", l: "全部" }, { k: "home", l: "徒手可练" }, { k: "gym", l: "需要器械" }] as const;
const TONES = ["tone-accent", "tone-block", ""];

function ProgramsList() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") === "mine" ? "mine" : "library";
  const [data, setData] = useState<ListData | null>(null);
  const [mine, setMine] = useState<UserProgram[] | null>(null);
  const [error, setError] = useState("");
  const [goal, setGoal] = useState("全部");
  const [level, setLevel] = useState("全部");
  const [freq, setFreq] = useState<(typeof FREQ)[number]["k"]>("all");
  const [equip, setEquip] = useState<(typeof EQUIP)[number]["k"]>("all");
  const [adding, setAdding] = useState("");
  useEffect(() => {
    Promise.all([api<ListData>("/programs"), api<{ programs: UserProgram[] }>("/programs/mine")])
      .then(([list, my]) => { setData(list); setMine(my.programs); })
      .catch((e) => setError(e instanceof Error ? e.message : "加载失败"));
  }, []);
  const filtered = useMemo(() => (data?.programs ?? []).filter((p) =>
    (goal === "全部" || p.goal === goal) && (level === "全部" || p.level === level) &&
    (freq === "all" || (freq === "le3" ? p.days_per_week <= 3 : freq === "4" ? p.days_per_week === 4 : p.days_per_week >= 5)) &&
    (equip === "all" || (equip === "home" ? p.bodyweight_only : !p.bodyweight_only))), [data, goal, level, freq, equip]);
  const groups = useMemo(() => {
    const out: { coach: CoachPublic | null; count: number; programs: ProgramSummary[] }[] = [];
    for (const c of data?.coaches ?? []) {
      const programs = filtered.filter((p) => p.coach?.id === c.id);
      if (programs.length) out.push({ coach: c, count: c.program_count, programs });
    }
    const orphan = filtered.filter((p) => !p.coach);
    if (orphan.length) out.push({ coach: null, count: orphan.length, programs: orphan });
    return out;
  }, [data, filtered]);

  async function quickAdd(p: ProgramSummary) {
    setAdding(p.slug);
    try {
      const r = await api<{ program: UserProgram }>("/programs/mine", { method: "POST", body: JSON.stringify({ slug: p.slug }) });
      router.push(`/programs/mine/${r.program.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "加入失败"); setAdding(""); }
  }

  if (!data && !error) return <ProgramsSkeleton />;
  return <div className="pg-page">
    <TrainingViews active="programs" />
    <div className="pg-head">
      <div>
        <span className="pg-eyebrow">发现 · 名师计划</span>
        <h1>名师计划</h1>
        <p>挑一套计划，加入你的训练，再一键把器材摆进场馆。</p>
      </div>
      <span className="pg-badge-test">内测</span>
    </div>
    <nav className="pg-chips" aria-label="名师计划">
      <Link className="pg-chip" href="/programs" aria-current={tab === "library" ? "page" : undefined}>计划库</Link>
      <Link className="pg-chip" href="/programs?tab=mine" aria-current={tab === "mine" ? "page" : undefined}>我加入的{mine?.length ? ` · ${mine.length}` : ""}</Link>
    </nav>
    {error ? <ErrorBlock message={error} /> : null}

    {tab === "mine" ? <section className="pg-section" data-testid="my-programs">
      {mine && !mine.length ? <div className="pg-card pg-empty">还没有加入任何计划。去计划库挑一套吧。</div> : null}
      {mine?.map((m) => <article key={m.id} className="pg-card">
        <Link className="pg-card-link" href={`/programs/mine/${m.id}`}>
          <h3>{m.title}</h3>
          <p>{m.coach_display_name || "燃记编辑部"} · 来自「{m.source_title}」</p>
          <div className="pg-tags">
            {m.customized ? <span className="pg-tag">已个性化</span> : <span className="pg-tag ghost">原版</span>}
            <span className="pg-tag ghost">{freqLabel(m.data.schedule.filter((v) => v !== null).length)}</span>
            {m.gym_imported_at ? <span className="pg-tag ghost">已加入场馆</span> : null}
          </div>
        </Link>
        <div className="pg-row" style={{ marginTop: 8, gap: 8 }}>
          <Link className="pg-btn ghost small" href={`/programs/mine/${m.id}`}>查看 / 调整</Link>
          <Link className="pg-btn accent small" href="/training/gym?mode=program" data-testid="mine-go-gym">去 3D 场馆跟练 →</Link>
        </div>
      </article>)}
    </section> : <>
      <div className="pg-filter-row"><span>目标</span><div className="pg-chips">{["全部", ...programGoals].map((g) => <button key={g} className="pg-chip small" aria-pressed={goal === g} onClick={() => setGoal(g)}>{g}</button>)}</div></div>
      <div className="pg-filter-row"><span>水平</span><div className="pg-chips">{["全部", ...programLevels].map((g) => <button key={g} className="pg-chip small" aria-pressed={level === g} onClick={() => setLevel(g)}>{g}</button>)}</div></div>
      <div className="pg-filter-row"><span>每周 · 器械</span><div className="pg-chips">
        {FREQ.map((f) => <button key={f.k} className="pg-chip small" aria-pressed={freq === f.k} onClick={() => setFreq(f.k)}>{f.l}</button>)}
        {EQUIP.slice(1).map((f) => <button key={f.k} className="pg-chip small" aria-pressed={equip === f.k} onClick={() => setEquip(equip === f.k ? "all" : f.k)}>{f.l}</button>)}
      </div></div>
      {!groups.length ? <div className="pg-card pg-empty">没有符合条件的计划，换个筛选试试。</div> : null}
      {groups.map((g) => <section key={g.coach?.id ?? "none"} className="pg-section" data-testid="coach-group">
        <div className="pg-coach">
          <CoachAvatar coach={g.coach} />
          <div><strong>{g.coach?.display_name ?? "燃记编辑部"}</strong><small>{g.coach?.title || "燃记原创"} · {g.count} 套计划</small></div>
        </div>
        <div className="pg-grid-2">
          {g.programs.map((p, i) => <article key={p.slug} className={`pg-card ${TONES[i % TONES.length]}`} data-testid="program-card">
            <span className="pg-weeks">{weeksLabel(p.duration_weeks)}</span>
            <img className="pg-art" src={assetPath(gymAsset(p.art_kind as MachineKind).thumbnail)} alt="" loading="lazy" />
            <Link className="pg-card-link pg-card-body" href={`/programs/${p.slug}`}>
              <h2>{p.title}</h2>
              <p>{p.subtitle}</p>
              <div className="pg-tags">
                <span className="pg-tag">{freqLabel(p.days_per_week)}</span>
                <span className="pg-tag">{p.level}</span>
                <span className="pg-tag ghost">{p.goal}</span>
              </div>
            </Link>
            <div className="pg-row" style={{ position: "relative", zIndex: 1 }}>
              <button className="pg-btn full" style={{ flex: 1 }} onClick={() => quickAdd(p)} disabled={adding === p.slug}><Plus size={18} /> {adding === p.slug ? "正在加入…" : "加入我的训练"}</button>
              <Link className="pg-icon-btn" href={`/programs/${p.slug}`} aria-label={`查看${p.title}详情`} style={{ width: 48, height: 48 }}><ChevronRight size={18} /></Link>
            </div>
          </article>)}
          {g.coach?.slug === "coach-a" && (goal === "全部" || goal === "减脂" || goal === "增肌") ? <article className="pg-card tone-accent" data-testid="diet-card">
            <Link className="pg-card-link pg-card-body" href="/programs/diet">
              <h2>饮食计划</h2>
              <p>按你的体重算碳水、蛋白、脂肪起始量，可以设为饮食目标</p>
              <div className="pg-tags"><span className="pg-tag">饮食</span><span className="pg-tag ghost">按体重计算</span></div>
            </Link>
            <div className="pg-row" style={{ position: "relative", zIndex: 1 }}>
              <Link className="pg-btn full" style={{ flex: 1 }} href="/programs/diet"><Utensils size={18} /> 算我的饮食目标</Link>
            </div>
          </article> : null}
        </div>
      </section>)}
    </>}
  </div>;
}

export default function ProgramsPage() {
  return <Suspense fallback={<ProgramsSkeleton />}><ProgramsList /></Suspense>;
}

/** Mobile #23: card-shaped placeholders while the list loads on a slow network. */
function ProgramsSkeleton() {
  return <div className="pg-page" aria-busy="true" role="status" aria-label="正在加载名师计划">
    <div className="pg-skel pg-skel-line" style={{ width: "40%" }} />
    <div className="pg-skel pg-skel-title" style={{ width: "60%" }} />
    <div className="pg-skel pg-skel-chips" />
    {[0, 1, 2].map((i) => <div key={i} className="pg-card pg-skel-card"><div className="pg-skel pg-skel-line" style={{ width: "30%" }} /><div className="pg-skel pg-skel-title" style={{ width: "70%" }} /><div className="pg-skel pg-skel-line" /><div className="pg-skel pg-skel-line" style={{ width: "55%" }} /></div>)}
  </div>;
}
