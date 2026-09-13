import { calculateDailyActivityCalories } from "@/lib/shared/energy";
import type { GoalType, UserSettings } from "@/lib/shared/types";

type TargetEstimateInput = Pick<UserSettings, "height_cm" | "weight_kg" | "age" | "gender" | "activity_level"> & {
  goal: GoalType | string;
};

export function estimateDailyTargets(input: TargetEstimateInput) {
  const maintenanceCalories = calculateDailyActivityCalories(input);
  const goal = normalizeGoal(input.goal);
  const targetCalories = deriveTargetCalories(maintenanceCalories, goal);
  const targetProtein = deriveTargetProtein(input.weight_kg, goal);
  const targetWeight = deriveTargetWeight(input.weight_kg, goal);

  return {
    maintenance_calories: Math.round(maintenanceCalories),
    target_calories: Math.round(targetCalories),
    target_protein: Math.round(targetProtein),
    target_weight_kg: Math.round(targetWeight * 10) / 10
  };
}

export function deriveTargetWeight(weightKg: number, goal: GoalType | string) {
  if (goal === "减脂") return Math.max(30, weightKg - 5);
  if (goal === "增肌") return weightKg + 3;
  return weightKg;
}

export function deriveTargetCalories(maintenanceCalories: number, goal: GoalType | string) {
  if (goal === "减脂") return Math.max(1200, maintenanceCalories - 500);
  if (goal === "增肌") return maintenanceCalories + 250;
  return maintenanceCalories;
}

export function deriveTargetProtein(weightKg: number, goal: GoalType | string) {
  const multiplier = goal === "维持" ? 1.6 : 1.8;
  return weightKg * multiplier;
}

function normalizeGoal(goal: GoalType | string): GoalType {
  return goal === "增肌" || goal === "维持" || goal === "减脂" ? goal : "减脂";
}
