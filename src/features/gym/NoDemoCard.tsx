"use client";
import { VideoOff } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import type { Exercise } from "@/lib/shared/types";

/** Shown when an exercise has no matching demo: never fall back to another exercise's video. */
export function NoDemoCard({ name, muscleGroup, note }: { name: string; muscleGroup?: string | null; note?: string }) {
  const exercise = {
    id: 0, name, muscle_group: muscleGroup ?? "", secondary_muscles: "", equipment: "", training_type: "力量训练",
    difficulty: "", steps: note ?? "", common_mistakes: "", tips: note ?? "", suggested_sets: "", suggested_reps: "",
    suitable_for: "", precautions: "", demo_media_url: null,
  } as unknown as Exercise;
  return (
    <div className="no-demo-card" data-testid="no-demo-card">
      <p className="no-demo-head"><Icon as={VideoOff} /> 暂无演示 · 先看图解</p>
      <ExerciseGuide exercise={exercise} compact />
    </div>
  );
}
