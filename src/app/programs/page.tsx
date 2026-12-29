"use client";
import { ProgramTitleAligner } from "@/features/programs/ProgramTitleAligner";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ownedProgramCopy } from "@/lib/client/activeProgram";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { ProgramWeekDays } from "@/features/programs/ProgramWeekDays";
import { useOwnedPrograms } from "@/features/programs/useOwnedPrograms";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronRight, Plus, Sparkles, Utensils, SlidersHorizontal, X } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import { readSwrCache, writeSwrCache } from "@/lib/client/swrCache";
import { ErrorBlock } from "@/components/StatusViews";
import { programGoals, programLevels, programGymHref, scheduledProgramDay, weekdayIndex, type CoachPublic, type ProgramSummary, type UserProgram } from "@/lib/shared/programs";
import { useCoachVideoAccess } from "@/features/programs/access";
import { CoachAvatar, api, freqLabel, weeksLabel } from "@/features/programs/ui";
import { RemoveProgramButton } from "@/features/programs/RemoveProgramButton";
import { Fragment, Suspense } from "react";
import { TrainingViews } from "@/components/TrainingViews";
import { gymAsset } from "@/features/gym/assets";
import type { MachineKind } from "@/features/gym/demo";

type ListData = { programs: ProgramSummary[]; coaches: (CoachPublic & { program_count: number })[] };
const FREQ = [{ k: "all", l: "全部" }, { k: "le3", l: "≤3 天" }, { k: "4", l: "4 天" }, { k: "ge5", l: "5 天+" }] as const;
const EQUIP = [{ k: "all", l: "全部" }, { k: "home", l: "徒手可练" }, { k: "gym", l: "需要器械" }] as const;

function isFlagshipProgram(p: ProgramSummary, coach: CoachPublic | null) {
  if (!coach || coach.slug === "ranji-editorial") return false;
  return p.slug === "coach-a-3split-linear";
}

function ProgramsList() {
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") === "mine" ? "mine" : "library";
  // This page hydrates inside a Suspense boundary (useSearchParams), i.e. after AppShell has already
  // called markSwrHydrated(); reading the cache in the initializer here caused React #418 hydration
  // mismatches. Start SSR-consistent and let the effect below apply the cache immediately.
  const [data, setData] = useState<ListData | null>(null);
  const today = useLocalToday();
  const weekday = weekdayIndex(new Date(today + "T12:00:00"));
  const owned = useOwnedPrograms();
  const mine = owned.state?.programs;
  const activeId = owned.state?.active_program_id ?? null;
  const [error, setError] = useState("");
  const [goal, setGoal] = useState("全部");
  const [level, setLevel] = useState("全部");
  const [freq, setFreq] = useState<(typeof FREQ)[number]["k"]>("all");
  const [equip, setEquip] = useState<(typeof EQUIP)[number]["k"]>("all");
  const [adding, setAdding] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    const cachedList = readSwrCache<ListData>("programs:list");
    if (cachedList) setData(cachedList);
    api<ListData>("/programs").then(list => {
      if (alive) { setData(list); writeSwrCache("programs:list", list); }
    }).catch(e => { if (alive && !cachedList) setError(e instanceof Error ? e.message : "加载失败"); });
    return () => { alive = false; };
  }, [tab]);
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
    <ProgramTitleAligner />
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px" }}><TrainingViews active="programs" /></div>
    <div className="pg-head">
      <div>
        {tab === "library" && <span className="pg-eyebrow">计划库</span>}
        <h1>{tab === "mine" ? "我加入的计划" : "燃记教练计划"}</h1>
        {tab === "library" && <p>挑计划，加入训练，一键摆进场馆。</p>}
      </div>
      {canViewCoachRealVideo ? <span className="pg-badge-test" data-testid="programs-tier-badge">教练实拍</span> : null}
    </div>
    <nav className="pg-chips" aria-label="燃记教练计划">
      <Link className="pg-chip" href="/programs" aria-current={tab === "library" ? "page" : undefined}>计划库</Link>
      <Link className="pg-chip" href="/programs?tab=mine" aria-current={tab === "mine" ? "page" : undefined}>我加入的{mine?.length ? ` · ${mine.length}` : ""}</Link>
    </nav>
    {(error || owned.error) && <ErrorBlock message={error || owned.error} />}

    {tab === "mine" ? <section className="pg-section" data-testid="my-programs">
      {mine && !mine.length ? <div className="pg-card pg-owned-card pg-empty">还没有加入任何计划。去计划库挑一套吧。</div> : null}
      {mine?.map((m) => <article key={m.id} className="pg-card pg-owned-card" data-active={m.id === activeId}>
        <Link className="pg-card-link" href={`/programs/mine/${m.id}`}>
          <ProgramCardTitle title={m.title} fallback={freqLabel(m.data.schedule.filter((v) => v !== null).length)} owned />
          <p>{m.coach_display_name || "燃记编辑部"}{m.title !== m.source_title ? ` · 来自「${m.source_title}」` : ""}</p>
          <div className="pg-tags">
            {m.id === activeId ? <span className="pg-tag pg-current-tag"><Check size={14} aria-hidden="true" />当前执行</span> : null}
            {m.customized ? <span className="pg-tag">已个性化</span> : <span className="pg-tag">原版</span>}
            <span className="pg-tag">{freqLabel(m.data.schedule.filter((v) => v !== null).length)}</span>
            {m.gym_imported_at ? <span className="pg-tag">已加入场馆</span> : null}
          </div>
        </Link>
        <ProgramWeekDays data={m.data} today={weekday} />
        <div className="pg-row pg-owned-actions">
          <Link className="pg-btn ghost small" href={`/programs/mine/${m.id}`}>查看 / 调整</Link>
          {scheduledProgramDay(m.data, weekday) ? <Link className="pg-btn accent small" href={programGymHref(m.id)} data-testid="mine-go-gym">去 3D 场馆跟练 →</Link> : <strong>今日休息</strong>}
          {m.id !== activeId && <button type="button" className="pg-btn ghost small" disabled={owned.pendingProgramId !== null} onClick={() => void owned.selectProgram(m.id)}>
            {owned.pendingProgramId === m.id ? "切换中…" : "设为当前"}
          </button>}
          <RemoveProgramButton program={m} onRemoved={owned.retry} />
        </div>
      </article>)}
    </section> : <div className="pg-library-stack">
      <div className="pg-filters-panel pg-filters-compact" data-testid="programs-filters-compact">
        <div className="pg-chips pg-filter-quick" aria-label="常用筛选">
          <button type="button" className="pg-chip small" aria-pressed={goal === "全部" && level === "全部" && freq === "all" && equip === "all"} onClick={() => { setGoal("全部"); setLevel("全部"); setFreq("all"); setEquip("all"); }}>全部</button>
          {(["增肌", "减脂"] as const).map((g) => <button key={g} type="button" className="pg-chip small" aria-pressed={goal === g} onClick={() => setGoal(goal === g ? "全部" : g)}>{g}</button>)}
          <button type="button" className="pg-chip small" aria-pressed={level === "新手"} onClick={() => setLevel(level === "新手" ? "全部" : "新手")}>新手</button>
          <button type="button" className="pg-chip small" aria-pressed={equip === "home"} onClick={() => setEquip(equip === "home" ? "all" : "home")}>徒手可练</button>
          <button type="button" className="pg-chip small pg-filter-more" data-testid="programs-more-filters" aria-expanded={filterOpen} onClick={() => setFilterOpen(true)}>
            <SlidersHorizontal size={14} /> 更多筛选{(goal !== "全部" && goal !== "增肌" && goal !== "减脂") || (level !== "全部" && level !== "新手") || freq !== "all" || (equip !== "all" && equip !== "home") ? " · 已选" : ""}
          </button>
        </div>
      </div>
      {filterOpen ? <div className="pg-sheet-back" role="presentation" data-testid="programs-filter-sheet" onClick={(e) => { if (e.target === e.currentTarget) setFilterOpen(false); }}>
        <section className="pg-sheet" role="dialog" aria-modal="true" aria-labelledby="pg-filter-title">
          <div className="pg-sheet-grab" aria-hidden="true" />
          <div className="pg-row"><h2 id="pg-filter-title">更多筛选</h2><span className="pg-spacer" /><button type="button" className="pg-icon-btn" aria-label="关闭" onClick={() => setFilterOpen(false)}><X size={16} /></button></div>
          <div className="pg-filter-row"><span>目标</span><div className="pg-chips">{["全部", ...programGoals].map((g) => <button key={g} type="button" className="pg-chip small" aria-pressed={goal === g} onClick={() => setGoal(g)}>{g}</button>)}</div></div>
          <div className="pg-filter-row"><span>水平</span><div className="pg-chips">{["全部", ...programLevels].map((g) => <button key={g} type="button" className="pg-chip small" aria-pressed={level === g} onClick={() => setLevel(g)}>{g}</button>)}</div></div>
          <div className="pg-filter-row"><span>每周</span><div className="pg-chips">{FREQ.map((f) => <button key={f.k} type="button" className="pg-chip small" aria-pressed={freq === f.k} onClick={() => setFreq(f.k)}>{f.l}</button>)}</div></div>
          <div className="pg-filter-row"><span>器械</span><div className="pg-chips">{EQUIP.map((f) => <button key={f.k} type="button" className="pg-chip small" aria-pressed={equip === f.k} onClick={() => setEquip(f.k)}>{f.l}</button>)}</div></div>
          <button type="button" className="pg-btn accent full" onClick={() => setFilterOpen(false)}>完成</button>
        </section>
      </div> : null}
      {!groups.length ? <div className="pg-card pg-empty">没有符合条件的计划，换个筛选试试。</div> : null}
      <div className="pg-groups-stack">
        {groups.map((g) => <section key={g.coach?.id ?? "none"} className="pg-coach-section" data-testid="coach-group">
          <div className="pg-coach">
            <CoachAvatar coach={g.coach} />
            <div><strong>{g.coach?.display_name ?? "燃记编辑部"}</strong><small>{g.coach?.title || "燃记原创"} · {g.count} 套计划</small></div>
          </div>
          <div className="pg-grid-2">
            {g.programs.map((p) => {
              const flagship = isFlagshipProgram(p, g.coach);
              const copy = mine && ownedProgramCopy(mine, p.slug, activeId);
              return <article
                key={p.slug}
                className={`pg-card ${flagship ? "tone-block is-flagship" : "pg-card-white"}`}
                data-testid="program-card"
                data-flagship={flagship ? "true" : "false"}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button, a")) return;
                  router.push(`/programs/${p.slug}`);
                }}
              >
                <span className="pg-weeks">{weeksLabel(p.duration_weeks)}</span>
                <div className="pg-art-tile" aria-hidden="true">
                  <img className="pg-art" src={assetPath(gymAsset(p.art_kind as MachineKind).thumbnail)} alt="" loading="lazy" />
                </div>
                <Link className="pg-card-link pg-card-body" href={`/programs/${p.slug}`}>
                  <ProgramCardTitle title={p.title} fallback={freqLabel(p.days_per_week)} flagship={flagship} />
                  {p.subtitle && <p>{p.subtitle}</p>}
                  <div className="pg-tags">
                    <span className="pg-tag">{freqLabel(p.days_per_week)}</span>
                    <span className="pg-tag">{p.level}</span>
                    <span className="pg-tag is-goal">{p.goal}</span>
                  </div>
                </Link>
                <div className={flagship ? "pg-row pg-flagship-cta" : "pg-card-footer"} style={{ position: "relative", zIndex: 2 }}>
                  {copy ? (
                    <Link className={flagship ? "pg-btn accent" : "pg-pill-cta"} href={`/programs/mine/${copy.id}`}>打开我的计划</Link>
                  ) : (
                    <button type="button" className={flagship ? "pg-btn accent" : "pg-pill-cta"} onClick={() => quickAdd(p)} disabled={adding === p.slug}>
                      <Plus size={flagship ? 16 : 14} /> {adding === p.slug ? "正在加入…" : flagship ? "加入我的训练" : "加入训练"}
                    </button>
                  )}
                  <Link className={`pg-detail-link${flagship ? " is-dark" : ""}`} href={`/programs/${p.slug}`} data-testid="program-detail-link" aria-label={`查看${p.title}详情`}>
                    查看详情 <ChevronRight size={14} />
                  </Link>
                </div>
              </article>;
            })}
            {g.coach?.slug === "coach-a" && (goal === "全部" || goal === "减脂" || goal === "增肌") ? <article className="pg-card is-diet-tool" data-testid="diet-card" style={{ cursor: "pointer" }} onClick={(e) => { const target = e.target as HTMLElement | null; if (target?.closest("button, a")) return; router.push("/programs/diet"); }}>
              <span className="pg-weeks">饮食工具</span>
              <div className="pg-art-tile is-diet" aria-hidden="true">
                <Utensils size={24} />
              </div>
              <Link className="pg-card-link pg-card-body" href="/programs/diet">
                <div className="pg-card-title-row">
                  <h2>饮食计划</h2>
                  <span className="pg-diet-pill">营养计算器</span>
                </div>
                <p>按你的体重算碳水、蛋白、脂肪起始量，可以设为每日饮食目标</p>
                <div className="pg-tags">
                  <span className="pg-tag is-goal">饮食配比</span>
                  <span className="pg-tag">按体重计算</span>
                </div>
              </Link>
              <div className="pg-row pg-diet-cta" style={{ position: "relative", zIndex: 1 }}>
                <Link className="pg-btn pg-btn-charcoal full" style={{ flex: 1 }} href="/programs/diet">
                  <Utensils size={16} /> 算我的饮食目标
                </Link>
              </div>
            </article> : null}
          </div>
        </section>)}
      </div>
    </div>}
  </div>;
}

export default function ProgramsPage() {
  return <Suspense fallback={<ProgramsSkeleton />}><ProgramsList /></Suspense>;
}

// Allow enlarged titles to wrap between meaningful phrases while retaining keep-all.
function titleParts(main: string) {
  const text = main.replace(/(\d)\s+(天|分钟|周)/g, "$1\u00a0$2");
  return text.split(/(?=(?:[二三四五六])分化|紧急减脂)/).filter(Boolean);
}

function ProgramCardTitle({ title, fallback, flagship = false, owned = false }: { title: string; fallback: string; flagship?: boolean; owned?: boolean }) {
  const index = title.indexOf("·");
  const main = index < 0 ? title : title.slice(0, index).trim();
  const sub = (index < 0 ? "" : title.slice(index + 1).trim()) || fallback;
  const Heading = owned ? "h3" : "h2";
  return <div className="pg-card-title-row pg-program-title">
    <Heading title={title}>{titleParts(main).map((part, i) => <Fragment key={i}>{i > 0 ? <wbr /> : null}{part}</Fragment>)}</Heading>
    <div className="pg-program-title-second">
      {flagship ? <span className="pg-flagship-pill"><Sparkles size={14} aria-hidden="true" /> 主推</span> : null}
      <span className="pg-program-subtitle" title={sub}>{sub}</span>
    </div>
  </div>;
}

/** Mobile #23: card-shaped placeholders while the list loads on a slow network. */
function ProgramsSkeleton() {
  return <div className="pg-page" aria-busy="true" role="status" aria-label="正在加载燃记教练计划">
    <div className="pg-skel pg-skel-line" style={{ width: "40%" }} />
    <div className="pg-skel pg-skel-title" style={{ width: "60%" }} />
    <div className="pg-skel pg-skel-chips" />
    {[0, 1, 2].map((i) => <div key={i} className="pg-card pg-skel-card"><div className="pg-skel pg-skel-line" style={{ width: "30%" }} /><div className="pg-skel pg-skel-title" style={{ width: "70%" }} /><div className="pg-skel pg-skel-line" /><div className="pg-skel pg-skel-line" style={{ width: "55%" }} /></div>)}
  </div>;
}
