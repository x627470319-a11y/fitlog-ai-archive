"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy as LuTrophy } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { TrainingHistoryCalendar } from "./TrainingHistoryCalendar";
import { TrainingViews } from "@/components/TrainingViews";
import { TrainingMoreMenu } from "@/components/TrainingMoreMenu";
import { ErrorBlock } from "@/components/StatusViews";
import { accountOwner, useAccountOwner } from "@/lib/client/accountOwner";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { apiPath } from "@/lib/shared/basePath";
import { trainingLogMode, formatTrainingAmount } from "@/lib/shared/trainingMode";
import { formatVolumeKg } from "@/lib/shared/trainingStats";
import { formatWorkoutClock } from "@/features/gym/workoutClock";
import { useExerciseLibrary } from "@/features/training/useExerciseLibrary";
import type { WorkoutSession } from "@/lib/server/workoutSessions";
import type { TrainingLog } from "@/lib/shared/types";

const weeklyTargetMuscles = ["胸", "背", "肩", "腿", "臀", "核心"];

export function TrainingRecords({ requestedDate }: { requestedDate?: string }) {
  const owner = useAccountOwner();
  if (!owner) return <p className="empty-text" role="status">确认当前账号后即可查看训练记录。</p>;
  return <AccountRecords key={owner} owner={owner} requestedDate={requestedDate} />;
}

function AccountRecords({ owner, requestedDate }: { owner: number; requestedDate?: string }) {
  const router = useRouter();
  const exercises = useExerciseLibrary();
  const [latestDate, setLatestDate] = useState("");
  const [weeklyLogs, setWeekLogs] = useState<TrainingLog[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [weekSessions, setWeekSessions] = useState<WorkoutSession[]>([]);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showTrainingGuide, setShowTrainingGuide] = useState(false);
  const requested = useMemo(() => requestedDate ? { date: requestedDate, sequence: 1 } : undefined, [requestedDate]);
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
      const response = await fetch(apiPath(`/training/logs?timeZone=${zone}`), { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (controller.signal.aborted || accountOwner() !== owner || (response.ok && data.user_id !== owner)) return;
      if (!response.ok || !Array.isArray(data.logs)) throw new Error(data.error || "训练统计加载失败");
      setLatestDate(data.logs.reduce((latest: string, row: TrainingLog) => row.date > latest ? row.date : latest, ""));
      setWeekLogs(data.week_logs ?? []);
      setSessions(data.sessions ?? []);
      setWeekSessions(data.week_sessions ?? []);
      setLoadError("");
    } catch (err) {
      if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : "训练统计加载失败");
    }
  }, [owner]);
  useEffect(() => {
    void refresh();
    const stop = subscribeTrainingChanges(refresh);
    return () => { stop(); request.current?.abort(); };
  }, [refresh]);
  const modeFor = (log: Pick<TrainingLog, "training_type" | "exercise_name">) =>
    trainingLogMode(log.training_type, exercises.find((exercise) => exercise.name === log.exercise_name && exercise.training_type === log.training_type) ?? exercises.find((exercise) => exercise.name === log.exercise_name));
  const weeklyMuscles = useMemo(() => {
    const counts = new Map<string, number>();
    weeklyLogs.forEach((log) => counts.set(log.muscle_group, (counts.get(log.muscle_group) ?? 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [weeklyLogs]);

  const weeklyVolume = useMemo(
    () => weeklyLogs.reduce((sum, log) => sum + log.sets * log.reps * log.weight_kg, 0),
    [weeklyLogs]
  );

  const missingMuscles = useMemo(() => {
    const covered = new Set(weeklyLogs.map((log) => log.muscle_group));
    return weeklyTargetMuscles.filter((muscle) => !covered.has(muscle));
  }, [weeklyLogs]);

  const personalRecords = useMemo(() => {
    const byExercise = new Map<string, { exercise: string; maxWeight: number; maxVolume: number; lastDate: string }>();
    for (const log of weeklyLogs) {
      const current = byExercise.get(log.exercise_name) ?? {
        exercise: log.exercise_name,
        maxWeight: 0,
        maxVolume: 0,
        lastDate: log.date
      };
      current.maxWeight = Math.max(current.maxWeight, log.weight_kg);
      current.maxVolume = Math.max(current.maxVolume, log.sets * log.reps * log.weight_kg);
      current.lastDate = log.date > current.lastDate ? log.date : current.lastDate;
      byExercise.set(log.exercise_name, current);
    }

    return Array.from(byExercise.values())
      .filter((record) => record.maxWeight > 0 || record.maxVolume > 0)
      .sort((a, b) => b.maxVolume - a.maxVolume)
      .slice(0, 5);
  }, [weeklyLogs]);

  async function deleteTraining(log: TrainingLog) {
    if (!window.confirm(`删除 ${log.date} 的「${log.exercise_name}」训练记录？`)) return;

    setDeletingId(log.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiPath(`/training/logs/${log.id}`), { method: "DELETE" });
      const result = await response.json();
      if (accountOwner() !== owner) return;
      if (!response.ok) throw new Error(result.error || "删除失败");
      setHistoryRevision((revision) => revision + 1);
      setMessage("训练记录已删除，首页热量差会同步更新。");
      void refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-stack">
      <header className="gym-compact-header" data-testid="training-compact-header">
        <TrainingViews active="records" />
        <TrainingMoreMenu guideActive={showTrainingGuide} onToggleGuide={() => setShowTrainingGuide(open => !open)} />
      </header>
      {showTrainingGuide && <section className="ds-guide" data-testid="training-beginner-guide">
        <p>点日期查看当天的动作和组数。新增训练请到「我的计划」。</p>
        <button type="button" className="mini-action" onClick={() => setShowTrainingGuide(false)} data-testid="training-guide-dismiss">收起引导</button>
      </section>}
      <TrainingHistoryCalendar
        latestDate={latestDate}
        focusDate={requested}
        revision={historyRevision}
        formatAmount={(log) => formatTrainingAmount(modeFor(log), log)}
        onReuse={log => router.push(`/plan?repeat=${log.id}&date=${log.date}#training-form`)}
        onDelete={deleteTraining}
        deletingId={deletingId}
      />

      {message && <p className="inline-message" role="status">{message}</p>}
      {error && <ErrorBlock message={error} />}
      {loadError && <div role="alert"><ErrorBlock message={loadError} /><button type="button" onClick={refresh}>重新加载统计</button></div>}
      <section className="metric-grid training-stats">
        <div className="metric-card tone-green">
          <span>近7天训练</span>
          <strong title="同一天的多个动作算一次训练">{new Set([...weeklyLogs.map(l => l.date), ...weekSessions.map(s => s.date)]).size}<small>次</small></strong>
        </div>
        <div className="metric-card tone-orange">
          <span>近7天动作记录时长</span>
          <strong>{Math.round(weeklyLogs.reduce((sum, log) => sum + log.duration_minutes, 0) * 10) / 10}<small>分钟</small></strong>
        </div>
        <div className="metric-card">
          <span>近7天容量</span>
          <strong>{formatVolumeKg(weeklyVolume)}<small>kg</small></strong>
        </div>
      </section>

      <section className="panel" data-testid="workout-sessions">
        <div className="section-head"><div><h2>整场训练计时</h2><p>近7天 {formatWorkoutClock(weekSessions.reduce((sum,s) => sum+s.duration_seconds,0))} · 暂停时间不计入，与动作记录时长分开统计</p></div></div>
        {sessions.length ? <div className="list-stack">{sessions.slice(0,10).map(s => <div className="list-row" key={s.client_id}><span>{s.date}</span><strong>{formatWorkoutClock(s.duration_seconds)}</strong></div>)}</div> : <p className="empty-text">在健身房结束并保存训练后，这里会显示整场时长。</p>}
      </section>
      <details className="panel dashboard-details compact-fold" data-testid="training-stats-fold">
        <summary>
          <span><Icon as={LuTrophy} /> 近7天部位与 PR</span>
          <small>点击展开</small>
        </summary>
        <div className="dashboard-details-body">
          <div className="coverage-grid">
            {weeklyMuscles.length ? (
              weeklyMuscles.map(([muscle, count]) => (
                <div key={muscle}>
                  <span>{muscle}</span>
                  <strong>{count}</strong>
                </div>
              ))
            ) : (
              <p className="empty-text">近7天还没有训练记录</p>
            )}
          </div>
          <div className="tag-row">
            {missingMuscles.length ? missingMuscles.map((muscle) => <span key={muscle}>建议补 {muscle}</span>) : <span>主要部位近7天都有覆盖</span>}
          </div>
          {personalRecords.length ? (
            <div className="record-grid">
              {personalRecords.map((record) => (
                <div key={record.exercise}>
                  <strong>{record.exercise}</strong>
                  <span>最大重量 {record.maxWeight} kg</span>
                  <small>最大容量 {Math.round(record.maxVolume)} kg · {record.lastDate}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-text">记录重量后会显示你的动作 PR 和最大训练容量。</p>
          )}
        </div>
      </details>
    </div>
  );
}
