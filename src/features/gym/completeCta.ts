// Main CTA state for the minimal gym: once every target set is logged the button stops saying
// "完成第 N 组" and either jumps to the next unfinished exercise or shows a disabled done state.
export type CtaStep = { doneSets: number; targetSets: number };
export type CompleteCta =
  | { kind: "complete"; setNum: number; label: string; disabled: false }
  | { kind: "next"; nextIndex: number; label: string; disabled: false }
  | { kind: "done"; label: string; disabled: true };

export function completeCtaState(steps: CtaStep[], activeIndex: number, doseText = ""): CompleteCta {
  const cur = steps[activeIndex];
  if (!cur) return { kind: "done", label: "本动作已完成", disabled: true };
  if (cur.doneSets < cur.targetSets) {
    const setNum = cur.doneSets + 1;
    return { kind: "complete", setNum, label: `完成第 ${setNum} 组${doseText ? ` (${doseText})` : ""}`, disabled: false };
  }
  const order = [...steps.keys()].slice(activeIndex + 1).concat([...steps.keys()].slice(0, activeIndex));
  const nextIndex = order.find((i) => steps[i].doneSets < steps[i].targetSets);
  if (nextIndex === undefined) return { kind: "done", label: "本动作已完成 · 今日计划已全部完成", disabled: true };
  return { kind: "next", nextIndex, label: "本动作已完成 · 下一个动作", disabled: false };
}
