export type MealType = "早餐" | "午餐" | "晚餐" | "加餐";
export type TrainingType = "力量训练" | "有氧运动" | "无氧运动" | "拉伸";
export type GoalType = "减脂" | "维持" | "增肌";
export type Confidence = "low" | "medium" | "high";
export type ActivityLevel = "久坐" | "轻度活动" | "中等活动" | "高活动";
export type TrainingExperience = "新手" | "有基础" | "进阶";
export type FoodHealthLevel = "green" | "yellow" | "red";
export type FoodDataQualityLevel = "high" | "medium" | "low";
export type FoodNutritionSource = "reference_food_database" | "prepared_food_estimate" | "packaged_average" | "condiment_estimate" | "builtin_estimate" | "usda_fdc";
export type AiMode = "mock" | "openai" | "openai-compatible";
export type UserRole = "admin" | "user" | "guest";
export type EntitlementSource = "invite" | "admin_grant" | "subscription" | "own_api_key";
export type AiUsageStatus = "success" | "fallback" | "failed" | "quota_denied";

export type MealAnalysisItem = {
  name: string;
  estimated_weight_g: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type MealAnalysisResult = {
  meal_summary: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    confidence: Confidence;
  };
  items: MealAnalysisItem[];
  note: string;
};

export type FoodLog = {
  id: number;
  date: string;
  meal_type: MealType;
  image_path: string | null;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  confidence: Confidence;
  note: string;
  created_at: string;
  items: MealAnalysisItem[];
};

export type FavoriteFood = MealAnalysisItem & {
  id: number;
  times_used: number;
  created_at: string;
  updated_at: string;
};

export type FoodLibraryItem = MealAnalysisItem & {
  id: number;
  category: string;
  aliases: string;
  image_url: string;
  /** 库里原始存的照片地址（统一图标模式下 image_url 是图标，这里保留原值供后台编辑）。 */
  photo_url?: string;
  admin_locked: boolean;
  is_custom: boolean;
  health_level: FoodHealthLevel;
  health_label: string;
  health_reason: string;
  data_quality_level: FoodDataQualityLevel;
  data_quality_label: string;
  calibration_hint: string;
  should_prioritize_calibration: boolean;
  default_weight_g: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  /** 以下三项仅部分来源（如 USDA）提供；null 表示暂无数据 */
  fiber_per_100g: number | null;
  sugar_per_100g: number | null;
  sodium_mg_per_100g: number | null;
  source: FoodNutritionSource | string;
  source_ref: string;
};

export type TrainingLog = {
  id: number;
  date: string;
  training_type: TrainingType;
  muscle_group: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  duration_minutes: number;
  note: string;
  created_at: string;
};

export type TrainingTemplate = {
  id: number;
  name: string;
  training_type: TrainingType;
  muscle_group: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  duration_minutes: number;
  note: string;
  times_used: number;
  created_at: string;
  updated_at: string;
};

export type Exercise = {
  id: number;
  name: string;
  muscle_group: string;
  secondary_muscles: string;
  equipment: string;
  training_type: string;
  difficulty: string;
  steps: string;
  common_mistakes: string;
  tips: string;
  suggested_sets: string;
  suggested_reps: string;
  suitable_for: string;
  precautions: string;
  demo_media_url: string;
};

export type UserSettings = {
  id: number;
  height_cm: number;
  weight_kg: number;
  age: number;
  gender: string;
  goal: GoalType;
  goal_detail: string;
  target_weight_kg: number;
  activity_level: ActivityLevel;
  training_experience: TrainingExperience;
  training_days_per_week: number;
  dietary_preference: string;
  injury_note: string;
  target_calories: number;
  target_protein: number;
  created_at: string;
  updated_at: string;
};

export type WeightLog = {
  id: number;
  user_id: number;
  date: string;
  weight_kg: number;
  created_at: string;
};

export type AiSettings = {
  id: number;
  mode: AiMode;
  base_url: string;
  model: string;
  api_key_configured: boolean;
  text_mode: AiMode;
  text_base_url: string;
  text_model: string;
  text_api_key_configured: boolean;
  text_updated_at: string;
  updated_at: string;
};

export type PublicUser = {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  status: string;
  created_at: string;
};

export type QuotaSummary = {
  plan: "guest" | "free" | "pro";
  daily_quota: number;
  used_today: number;
  remaining_today: number;
  entitlement_expires_at: string | null;
};

export type InviteCode = {
  id: number;
  label: string;
  intended_email: string;
  max_redemptions: number;
  redeemed_count: number;
  pro_days: number;
  expires_at: string | null;
  status: string;
  created_at: string;
  revoked_at: string | null;
};

export type Entitlement = {
  id: number;
  user_id: number;
  plan: "pro";
  source: EntitlementSource;
  status: string;
  daily_ai_quota: number;
  starts_at: string;
  expires_at: string | null;
  created_at: string;
  revoked_at: string | null;
};

export type AdminUser = PublicUser & {
  quota: QuotaSummary;
  entitlements: Entitlement[];
};

export type PasswordResetRequest = {
  id: number;
  user_id: number;
  email: string;
  user_name: string;
  status: "pending" | "link_issued" | "completed";
  requested_at: string;
  handled_at: string | null;
  token_expires_at: string | null;
};

export type AiUsageLog = {
  id: number;
  user_id: number;
  user_email: string;
  date: string;
  task_type: "image" | "text" | "advice" | "training_plan";
  image_path: string | null;
  mode: AiMode;
  model: string;
  status: AiUsageStatus;
  quota_charged: number;
  error_message: string;
  created_at: string;
};

export type AdminOverview = {
  users: {
    total: number;
    active_today: number;
    registered_7d: number;
    pro_active: number;
  };
  records: {
    food_today: number;
    training_today: number;
    food_7d: number;
    training_7d: number;
  };
  ai: {
    today_total: number;
    today_charged: number;
    today_success: number;
    today_fallback: number;
    today_failed: number;
    today_quota_denied: number;
    cost_per_recognition_cny: number;
    estimated_cost_cny_today: number;
    estimated_cost_cny_7d: number;
    last_7d: Array<{
      date: string;
      total: number;
      charged: number;
      success: number;
      fallback: number;
      failed: number;
      quota_denied: number;
    }>;
  };
  system: {
    database_ok: boolean;
    latest_backup_at: string | null;
    latest_backup_status: string | null;
  };
};

export type SystemBackup = {
  id: number;
  file_name: string;
  file_size: number;
  status: string;
  error_message: string;
  created_at: string;
};

export type DashboardData = {
  settings: UserSettings;
  quota: QuotaSummary;
  today: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    meals: Array<{
      meal_type: MealType;
      calories: number;
      protein: number;
      logged: boolean;
    }>;
    /** QA2 #6: training sessions today (0 or 1 — one training day), not exercise rows. */
    training_count: number;
    /** Number of exercise rows logged today. */
    exercise_count: number;
    training_minutes: number;
    workout_seconds: number;
    muscles: string[];
  };
  energy_balance: {
    bmr: number;
    activity_multiplier: number;
    lifestyle_activity_calories: number;
    non_exercise_burn: number;
    daily_activity_calories: number;
    exercise_calories: number;
    total_burn: number;
    total_burn_low: number;
    total_burn_high: number;
    burn_so_far: number;
    day_progress: number;
    calorie_balance: number;
    calorie_deficit: number;
    calorie_balance_low: number;
    calorie_balance_high: number;
    assessment_status: "incomplete" | "complete";
    logged_main_meals: number;
    expected_main_meals: number;
    meal_completion_percent: number;
    remaining_to_target: number;
    protein_gap: number;
    goal_tip: string;
    formula_note: string;
  };
  weight_trend: Array<{ date: string; weight_kg: number }>;
  calorie_trend: Array<{ date: string; calories: number }>;
  weekly_training: Array<{ muscle_group: string; count: number }>;
  /** QA2 #6: distinct training days in the last 7 days. */
  weekly_training_sessions: number;
  recent_food_logs: FoodLog[];
  recent_training_logs: TrainingLog[];
  instant_advice: CoachAdvice;
};

export type CoachAdvice = {
  title: string;
  summary: string;
  priority_action: string;
  next_meal: string;
  training_focus: string;
  diet_actions: string[];
  training_actions: string[];
  watchouts: string[];
  generated_at: string;
  mode: AiMode;
  model: string;
  used_fallback: boolean;
};

export type TrainingPlanExercise = {
  name: string;
  muscle_group: string;
  training_type: TrainingType;
  equipment: string;
  sets: number;
  reps: number;
  reps_label: string;
  duration_minutes: number;
  rest_seconds: number;
  note: string;
};

export type TrainingPlanDay = {
  day_index: number;
  day_label: string;
  focus: string;
  muscle_groups: string[];
  duration_minutes: number;
  intensity: string;
  exercises: TrainingPlanExercise[];
  cardio: string;
  tips: string[];
};

export type TrainingPlan = {
  id?: number;
  title: string;
  summary: string;
  goal: GoalType;
  activity_level: ActivityLevel;
  experience: TrainingExperience;
  training_days_per_week: number;
  recent_training_count: number;
  days: TrainingPlanDay[];
  watchouts: string[];
  settings_signature: string;
  generated_by: "rules" | "ai";
  model: string;
  used_fallback: boolean;
  generated_at: string;
  created_at?: string;
  updated_at?: string;
};

export type TrainingPlanDraft = {
  date: string;
  training_type: TrainingType;
  muscle_group: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  duration_minutes: number;
  note: string;
};

export const mealTypes: MealType[] = ["早餐", "午餐", "晚餐", "加餐"];
export const trainingTypes: TrainingType[] = ["力量训练", "有氧运动", "无氧运动", "拉伸"];
export const activityLevels: ActivityLevel[] = ["久坐", "轻度活动", "中等活动", "高活动"];
export const trainingExperiences: TrainingExperience[] = ["新手", "有基础", "进阶"];
export const aiModes: AiMode[] = ["mock", "openai", "openai-compatible"];
export const foodLibraryCategories = ["全部", "主食", "蛋奶豆肉", "蔬菜", "水果", "油脂调味", "饮品零食", "家常外卖"];
export const muscleGroups = ["胸", "背", "肩", "腿", "臀", "手臂", "二头", "三头", "核心", "全身"];
export const fixedMachineEquipmentTypes = [
  "固定器械",
  "胸推机",
  "蝴蝶机",
  "辅助引体机",
  "高位下拉机",
  "坐姿划船机",
  "胸托划船机",
  "T杠划船机",
  "反向蝴蝶机",
  "肩推机",
  "侧平举机",
  "史密斯机",
  "哈克深蹲机",
  "腿举机",
  "腿屈伸机",
  "腿弯举机",
  "髋外展机",
  "髋内收机",
  "臀推机",
  "小腿机",
  "牧师弯举机",
  "三头训练机",
  "罗马椅",
  "腹肌训练机"
];
export const equipmentTypes = [
  "杠铃",
  "哑铃",
  "固定器械",
  "绳索",
  "自重",
  "胸推机",
  "蝴蝶机",
  "辅助引体机",
  "高位下拉机",
  "坐姿划船机",
  "胸托划船机",
  "T杠划船机",
  "反向蝴蝶机",
  "肩推机",
  "侧平举机",
  "史密斯机",
  "哈克深蹲机",
  "腿举机",
  "腿屈伸机",
  "腿弯举机",
  "髋外展机",
  "髋内收机",
  "臀推机",
  "小腿机",
  "牧师弯举机",
  "三头训练机",
  "罗马椅",
  "腹肌训练机",
  "跑步机",
  "椭圆机",
  "划船机",
  "动感单车",
  "爬楼机",
  "风阻单车",
  "滑雪机"
];
