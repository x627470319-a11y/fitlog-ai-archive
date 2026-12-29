"use client";
import { NUTRITION_ADMIN_NOTES } from "@/features/programs/adminNotes";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Eye, FileJson, Plus, RefreshCw, Save, UserMinus, UserPlus } from "lucide-react";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import type { AdminUser } from "@/lib/shared/types";
import {
  LICENSE_LABELS, STATUS_LABELS, VISIBILITY_LABELS, licenseStatuses, visibilities,
  type CoachAdmin, type ProgramAdminRow, type ProgramInput
} from "@/lib/shared/programs";
import { CoachAvatar, api } from "@/features/programs/ui";

type AdminData = { programs: ProgramAdminRow[]; coaches: (CoachAdmin & { is_editorial: boolean })[]; access: { user_id: number; email: string; name: string; role: string; note: string; created_at: string }[]; feature_disabled: boolean };
type CoachForm = { id?: number; slug: string; display_name: string; title: string; avatar_url: string; bio: string; license_status: string; license_note: string; visibility: string; sort_order: number };
const EMPTY_COACH: CoachForm = { slug: "", display_name: "", title: "", avatar_url: "", bio: "", license_status: "pending", license_note: "", visibility: "hidden", sort_order: 100 };
const TEMPLATE: Partial<ProgramInput> = {
  slug: "new-program", coach_slug: "coach-a", title: "新计划", subtitle: "", summary: "", goal: "增肌", level: "新手", duration_weeks: 8, session_minutes: 60,
  tags: [], schedule: [1, null, 2, null, 1, null, null], schedule_note: "", phases: [], rules: [], sources: [{ label: "来源说明" }], attribution: "",
  license_status: "pending", license_note: "", visibility: "internal", status: "draft", sort_order: 100,
  days: [{ day_index: 1, title: "训练 A", focus: "", warmup: "", notes: "", exercises: [{ position: 1, display_name: "杠铃卧推", exercise_name: "杠铃卧推", match: "exact", sets: 3, reps: 10, reps_label: "8–10", rest_seconds: 90, rpe: null, weight_kg: null, note: "", key_points: [], regression: "", sources: [] }] },
    { day_index: 2, title: "训练 B", focus: "", warmup: "", notes: "", exercises: [{ position: 1, display_name: "深蹲", exercise_name: "深蹲", match: "exact", sets: 3, reps: 10, reps_label: "", rest_seconds: 90, rpe: null, weight_kg: null, note: "", key_points: [], regression: "", sources: [] }] }]
};

export default function AdminProgramsPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [coach, setCoach] = useState<CoachForm | null>(null);
  const [json, setJson] = useState("");
  const [grantUser, setGrantUser] = useState("");
  const [grantNote, setGrantNote] = useState("");
  async function load() {
    try {
      const [d, u] = await Promise.all([api<AdminData>("/admin/programs"), api<{ users: AdminUser[] }>("/admin/users")]);
      setData(d); setUsers(u.users);
    } catch (e) { setError(e instanceof Error ? e.message : "加载失败"); }
  }
  useEffect(() => { void load(); }, []);
  async function run(fn: () => Promise<unknown>, ok: string) {
    setError(""); setMessage("");
    try { const r = await fn() as { warnings?: string[] } | undefined; setMessage([ok, ...(r?.warnings ?? [])].join(" ")); await load(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : "操作失败"); return false; }
  }
  if (!data && !error) return <LoadingBlock label="正在加载燃记教练计划后台…" />;
  const coachName = (slug: string | null) => data?.coaches.find((c) => c.slug === slug)?.display_name ?? "—";

  return <div className="pg-page" data-testid="admin-programs">
    <div className="pg-row"><Link className="pg-icon-btn" href="/admin" aria-label="返回管理员后台"><ArrowLeft size={16} /></Link>
      <span className="pg-eyebrow">管理员后台</span><span className="pg-spacer" />
      <button className="pg-icon-btn" onClick={load} aria-label="刷新"><RefreshCw size={14} /></button></div>
    <div className="pg-head"><div><h1>燃记教练计划 · 内测</h1><p>教练入驻、计划内容和内测名单。未授权的教练和计划不会出现在用户端。</p></div></div>
    {error ? <ErrorBlock message={error} /> : null}
    {message ? <div className="pg-msg ok" role="status">{message}</div> : null}
    {data?.feature_disabled ? <div className="pg-msg">环境变量 FITLOG_PROGRAMS=off：功能已对所有人关闭（包括管理员的用户端入口）。</div> : null}

    <section className="pg-card" data-testid="access-panel">
      <h3>内测名单</h3>
      <p>教练计划当前向已登录账号开放；此名单用于教练实拍等内测能力。后台管理仍仅限管理员。</p>
      <div className="pg-admin-table">
        {data?.access.map((a) => <div key={a.user_id} className="pg-admin-row"><div><strong>#{a.user_id} · {a.name || a.email}</strong><small>{a.email} · {a.role}{a.note ? ` · ${a.note}` : ""}</small></div>
          <button className="pg-btn ghost small" onClick={() => run(() => api(`/admin/program-access?user_id=${a.user_id}`, { method: "DELETE" }), "已移出内测名单。")}><UserMinus size={14} /> 移除</button></div>)}
        {!data?.access.length ? <div className="pg-muted">名单为空：普通账号仍可使用已开放计划，尚未获得名单限定的内测能力。</div> : null}
      </div>
      <div className="pg-form">
        <div className="two">
          <label>选择账号<select className="pg-select" value={grantUser} onChange={(e) => setGrantUser(e.target.value)}>
            <option value="">选择要加入内测的用户</option>
            {users.filter((u) => u.role !== "admin" && !data?.access.some((a) => a.user_id === u.id)).map((u) => <option key={u.id} value={u.id}>#{u.id} {u.name || ""} {u.email}</option>)}
          </select></label>
          <label>备注<input className="pg-input" value={grantNote} maxLength={60} onChange={(e) => setGrantNote(e.target.value)} placeholder="例如：内测用户" /></label>
        </div>
        <button className="pg-btn small" disabled={!grantUser} onClick={async () => { if (await run(() => api("/admin/program-access", { method: "POST", body: JSON.stringify({ user_id: Number(grantUser), note: grantNote }) }), "已加入内测名单。")) { setGrantUser(""); setGrantNote(""); } }}><UserPlus size={14} /> 加入内测</button>
      </div>
    </section>

    <section className="pg-section" data-testid="coach-panel">
      <h2>教练入驻 <button className="pg-btn small" onClick={() => setCoach({ ...EMPTY_COACH })}><Plus size={14} /> 新增教练</button></h2>
      <div className="pg-grid-2">
        {data?.coaches.map((c) => <div key={c.id} className="pg-card">
          <div className="pg-coach" style={{ padding: 0 }}><CoachAvatar coach={c} />
            <div><strong>{c.display_name}</strong><small>{c.title || "—"} · {c.program_count} 套计划 · slug {c.slug}</small></div></div>
          <div className="pg-tags">
            <span className={c.license_status === "authorized" || c.license_status === "original" ? "pg-tag" : "pg-tag warn"}>{LICENSE_LABELS[c.license_status]}</span>
            <span className="pg-tag ghost">{VISIBILITY_LABELS[c.visibility]}</span>
            {c.is_editorial ? <span className="pg-tag ghost">编辑部</span> : null}
          </div>
          {c.license_note ? <p>{c.license_note}</p> : null}
          <button className="pg-btn ghost small" onClick={() => setCoach({ id: c.id, slug: c.slug, display_name: c.display_name, title: c.title, avatar_url: c.avatar_url, bio: c.bio, license_status: c.license_status, license_note: c.license_note, visibility: c.visibility, sort_order: c.sort_order })}>编辑</button>
        </div>)}
      </div>
      {coach ? <div className="pg-card pg-form" data-testid="coach-form">
        <h3>{coach.id ? `编辑教练 · ${coach.display_name}` : "新增教练"}</h3>
        <div className="two">
          <label>slug（创建后不可改）<input className="pg-input" value={coach.slug} disabled={Boolean(coach.id)} onChange={(e) => setCoach({ ...coach, slug: e.target.value })} placeholder="coach-c" /></label>
          <label>展示名<input className="pg-input" value={coach.display_name} onChange={(e) => setCoach({ ...coach, display_name: e.target.value })} placeholder="教练 C" /></label>
        </div>
        <div className="two">
          <label>头衔<input className="pg-input" value={coach.title} onChange={(e) => setCoach({ ...coach, title: e.target.value })} /></label>
          <label>头像地址<input className="pg-input" value={coach.avatar_url} onChange={(e) => setCoach({ ...coach, avatar_url: e.target.value })} placeholder="https://… 或 /brand/…" /></label>
        </div>
        <label>简介<textarea className="pg-input" style={{ minHeight: 70, padding: 8 }} value={coach.bio} onChange={(e) => setCoach({ ...coach, bio: e.target.value })} /></label>
        <div className="two">
          <label>授权状态<select className="pg-select" value={coach.license_status} onChange={(e) => setCoach({ ...coach, license_status: e.target.value })}>{licenseStatuses.map((s) => <option key={s} value={s}>{LICENSE_LABELS[s]}</option>)}</select></label>
          <label>可见性<select className="pg-select" value={coach.visibility} onChange={(e) => setCoach({ ...coach, visibility: e.target.value })}>{visibilities.map((s) => <option key={s} value={s}>{VISIBILITY_LABELS[s]}</option>)}</select></label>
        </div>
        <label>授权记录（授权书、日期、范围）<input className="pg-input" value={coach.license_note} onChange={(e) => setCoach({ ...coach, license_note: e.target.value })} /></label>
        <p className="pg-muted">授权状态改成「待授权/已撤销」会把这位教练已发布的计划自动退回草稿。</p>
        <div className="pg-row"><button className="pg-btn small" onClick={async () => { if (await run(() => api(coach.id ? `/admin/coaches/${coach.id}` : "/admin/coaches", { method: coach.id ? "PUT" : "POST", body: JSON.stringify(coach) }), "教练已保存。")) setCoach(null); }}><Save size={14} /> 保存教练</button>
          <button className="pg-btn ghost small" onClick={() => setCoach(null)}>取消</button></div>
      </div> : null}
    </section>

    <section className="pg-section" data-testid="program-panel">
      <h2>计划 <small>{data?.programs.length ?? 0} 套</small></h2>
      <div className="pg-admin-table">
        {data?.programs.map((p) => <div key={p.id} className="pg-admin-row">
          <div><strong>{p.title}</strong>
            <small>{coachName(p.coach_slug)} · {p.goal} · {p.level} · 每周 {p.days_per_week} 练 · {p.exercise_count} 个动作{p.missing_count ? `（${p.missing_count} 个动作库暂无）` : ""} · v{p.version}{p.admin_locked ? " · 后台已编辑" : p.is_builtin ? " · 内置" : ""}</small>
            <div className="pg-tags" style={{ marginTop: 6 }}>
              <span className={p.status === "published" ? "pg-tag" : "pg-tag warn"}>{STATUS_LABELS[p.status]}</span>
              <span className={p.license_status === "pending" || p.license_status === "revoked" ? "pg-tag warn" : "pg-tag ghost"}>{LICENSE_LABELS[p.license_status]}</span>
              <span className="pg-tag ghost">{VISIBILITY_LABELS[p.visibility]}</span>
            </div>
          </div>
          <div className="pg-row" style={{ justifyContent: "flex-end" }}>
            <Link className="pg-icon-btn" href={`/programs/${p.slug}`} aria-label="预览" title="预览"><Eye size={14} /></Link>
            <button className="pg-icon-btn" aria-label="编辑 JSON" title="编辑 JSON" onClick={async () => { const r = await api<{ program: ProgramInput }>(`/admin/programs/${p.id}`); setJson(JSON.stringify(r.program, null, 2)); window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); }}><FileJson size={14} /></button>
            {p.status === "published"
              ? <button className="pg-btn ghost small" onClick={() => run(() => api(`/admin/programs/${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "draft" }) }), "已下线为草稿。")}>下线</button>
              : <button className="pg-btn small" onClick={() => run(() => api(`/admin/programs/${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "published" }) }), "已发布（内测可见）。")}>发布</button>}
          </div>
        </div>)}
      </div>
    </section>

    <section className="pg-section" data-testid="nutrition-admin-notes">
      <h2>饮食内容 · 内部备注 <small>只在管理后台显示</small></h2>
      {NUTRITION_ADMIN_NOTES.map((n) => <div key={n.title} className="pg-card"><strong style={{ fontSize: "var(--fs-sub)" }}>{n.title}</strong>
        <ul className="pg-list pg-muted">{n.lines.map((l) => <li key={l}>{l}</li>)}</ul></div>)}
    </section>

    <section className="pg-card pg-form" data-testid="json-panel">
      <h3>新增 / 编辑计划（JSON）</h3>
      <p>同一个 slug 会覆盖原计划，并锁定，内置种子不会再改它。动作用 exercise_name 对应动作库名称，库里没有的会标「动作库暂无」。署名教练的计划只有教练授权后才能发布。</p>
      <div className="pg-row"><button className="pg-btn ghost small" onClick={() => setJson(JSON.stringify(TEMPLATE, null, 2))}><Download size={14} /> 填入模板</button></div>
      <textarea className="pg-textarea" value={json} onChange={(e) => setJson(e.target.value)} placeholder="粘贴计划 JSON，或点「填入模板」/ 列表里的「编辑 JSON」" spellCheck={false} />
      <button className="pg-btn small" disabled={!json.trim()} onClick={() => { let body: unknown; try { body = JSON.parse(json); } catch { setError("JSON 格式不正确。"); return; } void run(() => api("/admin/programs", { method: "POST", body: JSON.stringify(body) }), "计划已保存。"); }}><Save size={14} /> 保存计划</button>
    </section>
  </div>;
}
