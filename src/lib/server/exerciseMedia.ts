import fs from "node:fs";
import path from "node:path";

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
  { name: "颈前深蹲", url: "/exercise-media/machines/front-squat.png" }
];

const mediaByName = new Map(generatedExerciseMediaTargets.map((target) => [target.name, target.url]));

export function getGeneratedExerciseMediaUrl(name: string) {
  return mediaByName.get(name) ?? "";
}

export function getAvailableGeneratedExerciseMediaUrl(name: string) {
  const url = getGeneratedExerciseMediaUrl(name);
  if (!url) return "";

  const filePath = path.join(process.cwd(), "public", ...url.split("/").filter(Boolean));
  return fs.existsSync(filePath) ? url : "";
}
