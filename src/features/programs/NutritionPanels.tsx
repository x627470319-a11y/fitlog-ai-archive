"use client";
/** 燃记教练 饮食计划 / 减脂计划: per-kg targets personalised by the user's weight, optionally saved as the 饮食 page targets. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Target } from "lucide-react";
import type { UserSettings } from "@/lib/shared/types";
import {
  BODY_TYPE_LABELS, FATLOSS_PHASES, MACRO_TABLE, bandForSessions, dietTargets, gramsLabel, isFemale, perKgLabel, phaseTarget,
  type BodyType, type MacroTarget
} from "@/lib/shared/coachNutrition";
import { api } from "./ui";

function useSettings() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  useEffect(() => { api<{ settings: UserSettings }>("/settings").then((d) => setSettings(d.settings)).catch(() => setSettings(null)); }, []);
  return settings;
}

function WeightInput({ kg, onChange }: { kg: number; onChange: (v: number) => void }) {
  return <label className="pg-nu-weight">体重
    <input type="number" inputMode="decimal" min={30} max={250} step={0.5} value={kg || ""} onChange={(e) => onChange(Number(e.target.value))} data-testid="nu-weight" />
    <span>kg</span></label>;
}

function MacroTiles({ target, kg }: { target: MacroTarget; kg: number }) {
  const rows = [["碳水", target.carbs], ["蛋白质", target.protein], ["脂肪", target.fat]] as const;
  return <div className="pg-nu-tiles" data-testid="nu-tiles">
    {rows.map(([name, r]) => <div key={name} className="pg-nu-tile"><small>{name}</small><strong>{gramsLabel(r, kg)}</strong><span>{perKgLabel(r)} g/kg</span></div>)}
  </div>;
}

function ApplyTargets({ target, kg, settings, label }: { target: MacroTarget; kg: number; settings: UserSettings | null; label: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const next = dietTargets(target, kg);
  useEffect(() => setState("idle"), [next.target_protein, next.target_calories]);
  async function apply() {
    setState("busy"); setError("");
    try {
      const current = (await api<{ settings: UserSettings }>("/settings")).settings;
      await api("/settings", { method: "PUT", body: JSON.stringify({ ...current, ...next, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      setState("done");
    } catch (e) { setError(e instanceof Error ? e.message : "保存失败"); setState("error"); }
  }
  return <div className="pg-card pg-nu-apply" data-testid="nu-apply">
    <strong><Target size={16} /> 设为我的饮食目标</strong>
    <p className="pg-muted ds-pretty" data-lint-orphan-ok>按{label}，会把饮食页的目标改成：蛋白质 <b>{next.target_protein} g/天</b>，热量约 <b>{next.target_calories} 千卡/天</b>。
      {settings ? `（现在是 蛋白质 ${settings.target_protein} g、${settings.target_calories} 千卡）` : ""}</p>
    <p className="pg-muted" style={{ fontSize: "var(--fs-cap)" }}>燃记教练 只按克数吃，不算热量；这里的千卡是燃记按碳水、蛋白质 4 千卡/克，脂肪 9 千卡/克，用区间中间值换算的，方便饮食页记录对照。</p>
    <div className="pg-row">
      <button className="pg-btn accent" onClick={apply} disabled={state === "busy" || !kg} data-testid="nu-apply-btn">{state === "busy" ? "正在保存…" : "设为饮食目标"}</button>
      {state === "done" ? <span className="pg-nu-ok" data-testid="nu-applied"><Check size={16} /> 已保存，<Link href="/food">去饮食页看看</Link></span> : null}
    </div>
    {state === "error" ? <div className="pg-msg">{error}</div> : null}
  </div>;
}

export function DietPlanner() {
  const settings = useSettings();
  const [kg, setKg] = useState(0);
  const [band, setBand] = useState(MACRO_TABLE[1].key);
  const [body, setBody] = useState<BodyType>("easyGain");
  useEffect(() => {
    if (!settings) return;
    setKg(settings.weight_kg);
    setBand(bandForSessions(settings.training_days_per_week).key);
  }, [settings]);
  const b = MACRO_TABLE.find((x) => x.key === band) ?? MACRO_TABLE[1];
  const target = useMemo<MacroTarget>(() => ({ carbs: b.carbs[body], protein: b.protein, fat: b.fat }), [b, body]);
  return <div className="pg-section" data-testid="diet-planner">
    <section className="pg-card">
      <h2 style={{ margin: 0 }}>按体重算起始量</h2>
      <div className="pg-form">
        <WeightInput kg={kg} onChange={setKg} />
        <div className="pg-filter-row"><span>每周训练</span><div className="pg-chips">
          {MACRO_TABLE.map((x) => <button key={x.key} className="pg-chip small" aria-pressed={band === x.key} onClick={() => setBand(x.key)}>{x.label}</button>)}
        </div></div>
        <div className="pg-filter-row"><span>体质</span><div className="pg-chips">
          {(Object.keys(BODY_TYPE_LABELS) as BodyType[]).map((k) => <button key={k} className="pg-chip small" aria-pressed={body === k} onClick={() => setBody(k)}>{BODY_TYPE_LABELS[k]}</button>)}
        </div></div>
      </div>
      {kg ? <MacroTiles target={target} kg={kg} /> : <div className="pg-msg">先填体重。</div>}
      <p className="pg-muted" style={{ fontSize: "var(--fs-cap)", margin: 0 }}>体质只影响碳水；蛋白质和脂肪按训练次数取区间。体重和训练次数默认读取你的设置，这里改动不会保存到设置。</p>
    </section>
    {kg ? <ApplyTargets target={target} kg={kg} settings={settings} label={`${b.label}、${BODY_TYPE_LABELS[body]}的起始量`} /> : null}
    <section className="pg-section"><h2>起始表 <small className="pg-unit">每公斤体重的克数</small></h2>
      <div className="pg-card pg-nu-table-wrap"><table className="pg-nu-table" data-testid="diet-table">
        <thead><tr><th>每周训练</th><th>碳水<br /><small>易胖 / 易瘦</small></th><th>蛋白质</th><th>脂肪</th></tr></thead>
        <tbody>{MACRO_TABLE.map((x) => <tr key={x.key} aria-current={x.key === band ? "true" : undefined}>
          <td>{x.label}</td><td>{perKgLabel(x.carbs.easyGain)} / {perKgLabel(x.carbs.easyLean)}</td><td>{perKgLabel(x.protein)}</td><td>{perKgLabel(x.fat)}</td></tr>)}</tbody>
      </table></div>
    </section>
  </div>;
}

export function FatLossNutrition() {
  const settings = useSettings();
  const [kg, setKg] = useState(0);
  const [female, setFemale] = useState(false);
  const [phase, setPhase] = useState(FATLOSS_PHASES[0].key);
  useEffect(() => { if (settings) { setKg(settings.weight_kg); setFemale(isFemale(settings.gender)); } }, [settings]);
  const current = FATLOSS_PHASES.find((p) => p.key === phase) ?? FATLOSS_PHASES[0];
  return <section className="pg-section" data-testid="fatloss-nutrition">
    <h2>饮食 · 碳水渐降 <small>按你的体重算</small></h2>
    <div className="pg-card">
      <div className="pg-form">
        <WeightInput kg={kg} onChange={setKg} />
        <div className="pg-filter-row"><span>脂肪按</span><div className="pg-chips">
          <button className="pg-chip small" aria-pressed={!female} onClick={() => setFemale(false)}>男生</button>
          <button className="pg-chip small" aria-pressed={female} onClick={() => setFemale(true)}>女生</button>
        </div></div>
      </div>
      <div className="pg-nu-table-wrap"><table className="pg-nu-table" data-testid="fatloss-table">
        <thead><tr><th>阶段</th><th>碳水</th><th>蛋白质</th><th>脂肪</th></tr></thead>
        <tbody>{FATLOSS_PHASES.map((p) => { const t = phaseTarget(p, female); return <tr key={p.key} aria-current={p.key === phase ? "true" : undefined} onClick={() => setPhase(p.key)} className={p.highCarb ? "hc" : ""}>
          <td><b>{p.label}</b><br /><small>{p.days}</small></td>
          <td>{kg ? gramsLabel(t.carbs, kg) : "—"}<br /><small>{p.carbs} g/kg</small></td>
          <td>{kg ? gramsLabel(t.protein, kg) : "—"}<br /><small>{p.protein} g/kg</small></td>
          <td>{kg ? gramsLabel(t.fat, kg) : "—"}<br /><small>{female ? p.fat[1] : p.fat[0]} g/kg</small></td>
        </tr>; })}</tbody>
      </table></div>
      <p className="pg-muted" style={{ fontSize: "var(--fs-cap)", margin: 0 }}>每段之间插一天高碳日，可以吃点自己喜欢吃的。碳水一天分 3–4 顿平均吃。点一行可以把那一段设为饮食目标。</p>
    </div>
    {kg ? <ApplyTargets target={phaseTarget(current, female)} kg={kg} settings={settings} label={`「${current.label}」（${current.days}）`} /> : null}
  </section>;
}
