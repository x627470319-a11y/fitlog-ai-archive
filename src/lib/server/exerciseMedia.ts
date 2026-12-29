import fs from "node:fs";
import path from "node:path";
import {
  coachMediaFileExists, coachMediaFileFromUrl, isCoachRealMediaUrl, toGatedCoachMediaUrl
} from "@/lib/server/coachMedia";

export type ExerciseMediaTarget = {
  name: string;
  url: string;
};

export const generatedExerciseMediaTargets: ExerciseMediaTarget[] = [
  { name: "器械胸推", url: "/exercise-media/machines/machine-chest-press.png" },
  { name: "上斜器械胸推", url: "/exercise-media/machines/incline-machine-chest-press.png" },
  { name: "蝴蝶机夹胸", url: "/exercise-media/machines/pec-deck-fly.png" },
  { name: "辅助引体向上", url: "/exercise-media/machines/assisted-pull-up.png" },
  { name: "胸托划船机", url: "/exercise-media/machines/chest-supported-row.png" },
  { name: "T杠划船机", url: "/exercise-media/machines/t-bar-row-machine.png" },
  { name: "反向蝴蝶机飞鸟", url: "/exercise-media/machines/reverse-pec-deck.png" },
  { name: "器械肩推", url: "/exercise-media/machines/machine-shoulder-press.png" },
  { name: "器械侧平举", url: "/exercise-media/machines/machine-lateral-raise.png" },
  { name: "史密斯深蹲", url: "/exercise-media/machines/smith-machine-squat.png" },
  { name: "哈克深蹲", url: "/exercise-media/machines/hack-squat.png" },
  { name: "髋外展机", url: "/exercise-media/machines/hip-abduction-machine.png" },
  { name: "髋内收机", url: "/exercise-media/machines/hip-adduction-machine.png" },
  { name: "器械臀推", url: "/exercise-media/machines/machine-hip-thrust.png" },
  { name: "坐姿小腿提踵", url: "/exercise-media/machines/seated-calf-raise.png" },
  { name: "牧师凳弯举机", url: "/exercise-media/machines/preacher-curl-machine.png" },
  { name: "三头臂屈伸机", url: "/exercise-media/machines/triceps-dip-machine.png" },
  { name: "辅助双杠臂屈伸", url: "/exercise-media/machines/assisted-dip.png" },
  { name: "腹肌卷腹机", url: "/exercise-media/machines/ab-crunch-machine.png" },
  { name: "罗马椅背伸", url: "/exercise-media/machines/roman-chair-back-extension.png" },
  { name: "爬楼机", url: "/exercise-media/machines/stair-climber.png" },
  { name: "风阻单车间歇", url: "/exercise-media/machines/air-bike-interval.png" },
  { name: "滑雪机", url: "/exercise-media/machines/ski-erg.png" },
  { name: "雪橇推拉", url: "/exercise-media/machines/sled-push-pull.png" },
  { name: "沙袋弓步走", url: "/exercise-media/machines/sandbag-lunges.png" },
  { name: "药球墙球", url: "/exercise-media/machines/wall-ball.png" },
  { name: "地雷架单臂推举", url: "/exercise-media/machines/landmine-press.png" },
  { name: "腰带深蹲", url: "/exercise-media/machines/belt-squat.png" },
  { name: "钟摆深蹲", url: "/exercise-media/machines/pendulum-squat.png" },
  { name: "双杠臂屈伸自重", url: "/exercise-media/machines/bodyweight-dips-station.png" },
  { name: "GHD背伸", url: "/exercise-media/machines/ghd-back-extension.png" },
  { name: "臀桥", url: "/exercise-media/machines/barbell-glute-bridge.png" },
  { name: "仰卧臂屈伸", url: "/exercise-media/machines/lying-triceps-extension.png" },
  { name: "单腿硬拉", url: "/exercise-media/machines/single-leg-deadlift.png" },
  { name: "保加利亚深蹲", url: "/exercise-media/machines/bulgarian-split-squat.png" },
  { name: "徒手深蹲", url: "/exercise-media/machines/bodyweight-squat.png" },
  { name: "罗马尼亚硬拉", url: "/exercise-media/machines/romanian-deadlift.png" },
  { name: "颈前深蹲", url: "/exercise-media/machines/front-squat.png" },
  { name: "哑铃上斜卧推", url: "/exercise-media/machines/incline-dumbbell-press.png" },
  { name: "单臂绳索下拉", url: "/exercise-media/machines/single-arm-cable-pulldown.png" },
  { name: "对握高位下拉", url: "/exercise-media/machines/neutral-grip-lat-pulldown.png" },
  { name: "单臂器械划船", url: "/exercise-media/machines/single-arm-machine-row.png" },
  { name: "开肘坐姿划船", url: "/exercise-media/machines/wide-elbow-seated-row.png" },
  { name: "绳索弯举", url: "/exercise-media/machines/cable-biceps-curl.png" },
  { name: "Y字侧平举", url: "/exercise-media/machines/y-lateral-raise.png" },
  { name: "高脚杯深蹲", url: "/exercise-media/machines/goblet-squat.png" }
];

export const coachADemoTargets: ExerciseMediaTarget[] = [
  { name: "杠铃卧推", url: "/api/coach-media/barbell-bench-press.gif" },
  { name: "哑铃上斜卧推", url: "/api/coach-media/incline-dumbbell-press.gif" },
  { name: "双杠臂屈伸", url: "/api/coach-media/parallel-bar-dips.gif" },
  { name: "臂屈伸", url: "/api/coach-media/parallel-bar-dips.gif" },
  { name: "双杠臂屈伸自重", url: "/api/coach-media/parallel-bar-dips.gif" },
  { name: "仰卧臂屈伸", url: "/api/coach-media/lying-triceps-extension.gif" },
  { name: "Y字侧平举", url: "/api/coach-media/y-lateral-raise.gif" },
  { name: "单手钢线下拉", url: "/api/coach-media/single-arm-cable-pulldown.gif" },
  { name: "单臂绳索下拉", url: "/api/coach-media/single-arm-cable-pulldown.gif" },
  { name: "对握下拉", url: "/api/coach-media/neutral-grip-lat-pulldown.gif" },
  { name: "对握高位下拉", url: "/api/coach-media/neutral-grip-lat-pulldown.gif" },
  { name: "单手器械划船", url: "/api/coach-media/single-arm-machine-row.gif" },
  { name: "单臂器械划船", url: "/api/coach-media/single-arm-machine-row.gif" },
  { name: "坐姿划船开肘", url: "/api/coach-media/wide-elbow-seated-row.gif" },
  { name: "开肘坐姿划船", url: "/api/coach-media/wide-elbow-seated-row.gif" },
  { name: "钢线弯举", url: "/api/coach-media/cable-biceps-curl.gif" },
  { name: "绳索弯举", url: "/api/coach-media/cable-biceps-curl.gif" },
  { name: "单腿硬拉", url: "/api/coach-media/single-leg-deadlift.gif" },
  { name: "保加利亚深蹲", url: "/api/coach-media/bulgarian-split-squat.gif" },
  { name: "颈前深蹲", url: "/api/coach-media/front-squat.gif" },
  { name: "高脚杯深蹲", url: "/api/coach-media/goblet-squat.gif" },
  { name: "罗马尼亚硬拉", url: "/api/coach-media/romanian-deadlift.gif" },
  { name: "山羊挺身", url: "/api/coach-media/roman-chair-back-extension.gif" },
  { name: "罗马椅背伸", url: "/api/coach-media/roman-chair-back-extension.gif" }
];

const mediaByName = new Map(generatedExerciseMediaTargets.map((target) => [target.name, target.url]));
const coachADemoByName = new Map(coachADemoTargets.map((target) => [target.name, target.url]));

export function getGeneratedExerciseMediaUrl(name: string) {
  return mediaByName.get(name) ?? "";
}

export function getAvailableGeneratedExerciseMediaUrl(name: string) {
  const url = getGeneratedExerciseMediaUrl(name);
  if (!url) return "";

  const coachFile = coachMediaFileFromUrl(url);
  if (coachFile !== null) return coachMediaFileExists(coachFile) ? url : "";

  const filePath = path.join(process.cwd(), "public", ...url.split("/").filter(Boolean));
  return fs.existsSync(filePath) ? url : "";
}

export function sanitizeMediaUrlForTier(url: string, allowCoachRealVideo: boolean): string {
  if (!url) return "";
  if (!isCoachRealMediaUrl(url)) return url;
  if (allowCoachRealVideo) return toGatedCoachMediaUrl(url);
  const file = coachMediaFileFromUrl(url) ?? "";
  const stdUrl = "/exercise-media/standard-demo/" + file;
  const filePath = path.join(process.cwd(), "public", ...stdUrl.split("/").filter(Boolean));
  return fs.existsSync(filePath) ? stdUrl : "";
}

export function getAvailableCoachDemoUrl(
  displayName: string,
  exerciseName = "",
  allowCoachRealVideo = true
) {
  const rawUrl = coachADemoByName.get(displayName.trim()) ?? coachADemoByName.get(exerciseName.trim()) ?? "";
  if (!rawUrl) return "";

  const url = sanitizeMediaUrlForTier(rawUrl, allowCoachRealVideo);
  if (!url) return "";

  const coachFile = coachMediaFileFromUrl(url);
  if (coachFile !== null) return coachMediaFileExists(coachFile) ? url : "";

  const filePath = path.join(process.cwd(), "public", ...url.split("/").filter(Boolean));
  return fs.existsSync(filePath) ? url : "";
}
