"use client";
import { useOwnedPrograms } from "@/features/programs/useOwnedPrograms";
import { Icon } from "@/components/ui/Icon";
import { Lightbulb as LuLightbulb } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ownedProgramCopy } from "@/lib/client/activeProgram";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ClipboardPlus, Warehouse } from "lucide-react";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { LICENSE_LABELS, STATUS_LABELS, doseLabel, restDisplayLabel, programGymHref, scheduledProgramDay, type ProgramDetail, type UserProgram } from "@/lib/shared/programs";
import { FATLOSS_PROGRAM_SLUGS, NUTRITION_DISCLAIMER } from "@/lib/shared/coachNutrition";
import { useCoachVideoAccess } from "@/features/programs/access";
import { FatLossNutrition } from "@/features/programs/NutritionPanels";
import { CoachAvatar, ExerciseDemoSheet, ExerciseDemoThumb, GymImportSheet, MatchBadge, WeekStrip, api, dayShortLabel, freqLabel, weeksLabel, type ExerciseDemoTarget } from "@/features/programs/ui";

function DoseText({ text }: { text: string }) {
  const match = text.match(/^(.+?)\s*([（(][^（）()]*[）)])$/);
  if (!match) return <span className="pg-ex-dose">{text}</span>;
  return <span className="pg-ex-dose">{match[1]}<span className="pg-ex-dose-detail">{match[2]}</span></span>;
}

export default function ProgramDetailPage() {
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [program, setProgram] = useState<ProgramDetail | null>(null);
  const owned = useOwnedPrograms();
  const mine = owned.state ? ownedProgramCopy(owned.state.programs, slug, owned.state.active_program_id) : null;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [gymOpen, setGymOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<ExerciseDemoTarget | null>(null);
  useEffect(() => {
    let alive = true;
    setProgram(null);
    api<{ program: ProgramDetail }>(`/programs/${encodeURIComponent(slug)}`)
      .then(d => { if (alive) setProgram(d.program); })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : "加载失败"); });
    return () => { alive = false; };
  }, [slug]);
  const exercises = useMemo(() => program?.days.flatMap((d) => d.exercises.map((e) => ({ id: e.exercise_id, name: e.display_name }))) ?? [], [program]);
  const labelOf = (i: number) => { const d = program?.days.find((x) => x.day_index === i); return d ? dayShortLabel(d.title, i) : `D${i}`; };

  async function addToPlan(force = false) {
    if (!program) return;
    if (mine && !force) { router.push(`/programs/mine/${mine.id}`); return; }
    setBusy(true); setError("");
    try {
      const r = await api<{ program: UserProgram }>("/programs/mine", { method: "POST", body: JSON.stringify({ slug: program.slug, force }) });
      router.push(`/programs/mine/${r.program.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "加入失败"); setBusy(false); }
  }

  async function joinImportedPlan() {
    if (!program) return;
    const result = await api<{ program: UserProgram }>("/programs/mine", { method: "POST", body: JSON.stringify({ slug: program.slug }) });
    const copy = result.program;
    await api(`/programs/mine/${copy.id}`, { method: "PUT", body: JSON.stringify({ gym_imported: true }) });
    router.push(scheduledProgramDay(copy.data) ? programGymHref(copy.id) : `/programs/mine/${copy.id}`);
  }

  if (error && !program) return <div className="pg-page"><ErrorBlock message={error} /><Link className="pg-btn ghost" href="/programs">返回燃记教练计划</Link></div>;
  if (!program || !owned.ready) return <LoadingBlock label="正在加载计划…" />;
  const missing = program.days.flatMap((d) => d.exercises.filter((e) => !e.exercise_id).map((e) => e.display_name));

  return <div className="pg-page" data-testid="program-detail">
    <div className="pg-row"><Link className="pg-icon-btn" href="/programs" aria-label="返回燃记教练计划"><ArrowLeft size={16} /></Link>
      <span className="pg-eyebrow">发现 · 燃记教练计划</span><span className="pg-spacer" />
      {program.status !== "published" ? <span className="pg-badge-test">管理员预览 · {STATUS_LABELS[program.status]}</span> : <span className="pg-badge-test" data-testid="program-detail-tier-badge">{canViewCoachRealVideo ? "教练实拍" : "标准示范"}</span>}</div>

    <div className="pg-detail-cols">
      <div className="pg-section">
        <section className="pg-card tone-block pg-hero">
          <span className="pg-weeks">{weeksLabel(program.duration_weeks)}</span>
          <div className="pg-coach" style={{ padding: 0 }}>
            <CoachAvatar coach={program.coach} size={38} />
            <div><strong style={{ fontSize: "var(--fs-sub)" }}>{program.coach?.display_name ?? "燃记编辑部"}</strong><small style={{ color: "inherit", opacity: .7 }}>{program.coach?.title || "燃记原创"}</small></div>
          </div>
          <h1>{program.title}</h1>
          <p>{program.subtitle}</p>
          <div className="pg-tags">
            <span className="pg-tag">{freqLabel(program.days_per_week)}</span>
            <span className="pg-tag">{program.level}</span>
            <span className="pg-tag">{program.goal}</span>
            {program.session_minutes ? <span className="pg-tag ghost">约 {program.session_minutes} 分钟/次</span> : null}
            {program.tags.map((t) => <span key={t} className="pg-tag ghost">{t}</span>)}
          </div>
          {program.schedule.some((v) => v !== null) ? <WeekStrip schedule={program.schedule} label={labelOf} /> : null}
          {program.schedule_note ? <p style={{ fontSize: "var(--fs-cap)" }}>{program.schedule_note}</p> : null}
        </section>

        <div className="pg-actions pg-actions-sticky" data-testid="program-actions">
          <button className="pg-btn ghost" onClick={() => setGymOpen(true)} data-testid="btn-gym-import"><Warehouse size={16} /> 一键加入场馆</button>
          <button className="pg-btn accent" onClick={() => addToPlan(false)} disabled={busy} data-testid="btn-add-plan"><ClipboardPlus size={16} /> {busy ? "正在加入…" : mine ? "打开我的计划" : "一键加入我的训练计划"}</button>
        </div>
        {mine ? <p className="pg-muted" style={{ margin: "-4px 4px 0" }}>你已经加入过这套计划。<button className="pg-chip small" onClick={() => addToPlan(true)} disabled={busy}>再加一份新的</button></p> : null}
        {error ? <ErrorBlock message={error} /> : null}

        <section className="pg-card"><p style={{ opacity: 1, fontSize: "var(--fs-sub)", lineHeight: 1.6 }}>{program.summary}</p></section>

        <section className="pg-section">
          <h2>训练日 <small>{program.days.length} 个训练日 · {program.exercise_count} 个动作</small></h2>
          {program.days.map((day, i) => <details key={day.day_index} className="pg-card pg-day" open={i === 0}>
            <summary><span className="pg-day-num">{labelOf(day.day_index)}</span><div><strong>{day.title}</strong><small>{day.focus} · {day.exercises.length} 个动作</small></div></summary>
            <div className="pg-day-body">
              {day.warmup ? <div className="pg-note"><b>热身</b>{day.warmup}</div> : null}
              {day.exercises.map((e) => <div key={e.position} className="pg-ex">
                <span className="pg-ex-idx">{e.position}</span>
                <div className="pg-ex-main">
                  <div className="pg-ex-head">
                    <div className="pg-ex-info">
                      <div className="pg-ex-title"><span><strong>{e.display_name}</strong><MatchBadge match={e.match} /></span><DoseText text={doseLabel(e)} /></div>
                      <span className="pg-ex-meta">{[e.rpe ? `RPE ${e.rpe}` : "", restDisplayLabel(e), e.regression ? `退阶：${e.regression}` : ""].filter(Boolean).join(" · ")}</span>
                      {e.note ? <span className="pg-ex-meta">{e.note}</span> : null}
                    </div>
                    <ExerciseDemoThumb
                      target={{
                        display_name: e.display_name,
                        exercise_name: e.exercise_name,
                        demo_media_url: e.demo_media_url,
                        card_media_url: e.card_media_url,
                        dose: doseLabel(e),
                        note: e.note,
                        key_points: e.key_points,
                        regression: e.regression
                      }}
                      onOpen={setDemoTarget}
                    />
                  </div>
                  {e.key_points.length ? <details className="pg-ex-kp-fold"><summary><Icon as={LuLightbulb} /> 动作要领 ({e.key_points.length}条) ▾</summary><ul>{e.key_points.map((k) => <li key={k}>{k}</li>)}</ul></details> : null}
                </div>
              </div>)}
              {day.notes ? <div className="pg-note"><b>要点</b>{day.notes}</div> : null}
            </div>
          </details>)}
        </section>
      </div>

      <div className="pg-section">
        <section className="pg-section">
          <h2>需要的器材 <small>{program.equipment.length} 件</small></h2>
          <div className="pg-equip">{program.equipment.map((n) => <span key={n}>{n}</span>)}</div>
          {missing.length ? <div className="pg-msg">动作库暂时没有：{[...new Set(missing)].join("、")}。加入后可以换成库里的动作。</div> : null}
        </section>
        {FATLOSS_PROGRAM_SLUGS.has(program.slug) ? <FatLossNutrition /> : program.phases.length ? <section className="pg-section"><h2>阶段</h2>
          {program.phases.map((ph, i) => <div key={i} className="pg-note"><b>{/^\d/.test(ph.weeks) ? `第 ${ph.weeks} 周` : ph.weeks} · {ph.name}</b>{ph.rule}</div>)}
        </section> : null}
        {program.rules.length ? <section className="pg-section"><h2>{FATLOSS_PROGRAM_SLUGS.has(program.slug) ? "训练与有氧" : "训练规则"}</h2>
          <div className="pg-card"><ul className="pg-list">{program.rules.map((r) => <li key={r}>{r}</li>)}</ul></div>
        </section> : null}
        <section className="pg-section"><h2>来源与授权</h2>
          <div className="pg-card" data-testid="attribution">
            <div className="pg-tags"><span className="pg-tag">{LICENSE_LABELS[program.license_status]}</span><span className="pg-tag ghost">v{program.version}</span></div>
            <p style={{ opacity: 1 }}>{program.attribution}</p>
            {FATLOSS_PROGRAM_SLUGS.has(program.slug) ? <p className="pg-muted">{NUTRITION_DISCLAIMER}</p> : null}
            {program.sources.length ? <ul className="pg-list pg-muted">{program.sources.map((s) => <li key={s.label + (s.evidence ?? "")}>{s.label}{s.evidence ? ` · ${s.evidence}` : ""}</li>)}</ul> : null}
          </div>
        </section>
      </div>
    </div>
    {gymOpen ? <GymImportSheet exercises={exercises} title={program.title} programId={mine?.id} trainingToday={Boolean(mine ? scheduledProgramDay(mine.data) : scheduledProgramDay(program))} onJoinForTraining={mine ? undefined : joinImportedPlan} onClose={() => setGymOpen(false)} /> : null}
    {demoTarget ? <ExerciseDemoSheet target={demoTarget} onClose={() => setDemoTarget(null)} /> : null}
  </div>;
}
