"use client";
import Link from "next/link";
import { BookOpen, ClipboardList, Sparkles, Target } from "lucide-react";

/** 训练馆 page head (IA 2026-11-04): one title, light 今日记录 / 动作库 entries, and the only
 *  mode switch 「简 | 肌群」. 3D/2D/列表 live inside the 肌群 page, records live under 计划. */
export function GymHeaderNav({ minimal, onSetMinimal, todaySets }: { minimal: boolean; onSetMinimal: (v: boolean) => void; todaySets?: number }) {
  return (
    <div className="gym-head-nav" data-testid="gym-head-nav">
      <h1 className="gym-head-title">训练馆</h1>
      <div className="gym-head-mode" role="group" aria-label="训练馆模式" data-testid="gym-view-mode-switch">
        <button type="button" data-testid="gym-toggle-minimal-layout" aria-pressed={minimal} onClick={() => onSetMinimal(true)}><Sparkles size={14} aria-hidden /> 简</button>
        <button type="button" data-testid="gym-view-muscle" aria-pressed={!minimal} onClick={() => onSetMinimal(false)}><Target size={14} aria-hidden /> 肌群</button>
      </div>
      <div className="gym-head-links">
        <Link href="/training" prefetch={false} className="gym-head-link" data-testid="gym-today-records"><ClipboardList size={14} aria-hidden /> 今日记录{todaySets ? ` · ${todaySets}组` : ""}</Link>
        <Link href="/exercises" prefetch={false} className="gym-head-link" data-testid="gym-exercise-library"><BookOpen size={14} aria-hidden /> 动作库</Link>
      </div>
    </div>
  );
}
