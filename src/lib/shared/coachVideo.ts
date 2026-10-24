/**
 * Shared Coach A (名师 A) long demonstration video & multi-rep loop metadata.
 * Maps exercise names, program display names, and /exercise-media/coach-a/ URLs
 * to 20–22s HD MP4 videos (with coaching audio) + 9s smooth WebP/GIF loops.
 */

export type CoachVideoMeta = {
  slug: string;
  title: string;
  durationSec: number;
  mp4Url: string;
  gifUrl: string;
  webpUrl: string;
  aliases: string[];
  summary: string;
};

const RAW_COACH_VIDEOS: Array<{
  slug: string;
  title: string;
  durationSec: number;
  aliases: string[];
  summary: string;
}> = [
  {
    slug: "barbell-bench-press",
    title: "杠铃卧推",
    durationSec: 22,
    aliases: ["杠铃卧推", "平板杠铃卧推", "史密斯卧推"],
    summary: "沉肩收胛、握距与下放落点实拍讲解，22 秒完整多组次推起示范"
  },
  {
    slug: "incline-dumbbell-press",
    title: "哑铃上斜卧推",
    durationSec: 22,
    aliases: ["哑铃上斜卧推", "上斜哑铃卧推", "上斜卧推", "上斜杠铃卧推"],
    summary: "上斜凳角度设置、翻举上膝与胸肌上沿发力轨迹 22 秒实拍讲解"
  },
  {
    slug: "parallel-bar-dips",
    title: "双杠臂屈伸",
    durationSec: 22,
    aliases: ["双杠臂屈伸", "臂屈伸", "双杠臂屈伸自重", "辅助双杠臂屈伸"],
    summary: "躯干前倾角度、肩胛稳定与胸/三头协同发力 22 秒实拍示范"
  },
  {
    slug: "lying-triceps-extension",
    title: "仰卧臂屈伸",
    durationSec: 22,
    aliases: ["仰卧臂屈伸", "哑铃仰卧臂屈伸", "杠铃仰卧臂屈伸"],
    summary: "大臂固定微后倾、肘关节铰链伸展刺激三头肌长头 22 秒实拍讲解"
  },
  {
    slug: "y-lateral-raise",
    title: "Y字侧平举",
    durationSec: 22,
    aliases: ["Y字侧平举", "侧平举", "哑铃侧平举", "绳索侧平举"],
    summary: "肩胛平面 30° 前倾 Y 字轨迹、避免斜方肌代偿 22 秒实拍讲解"
  },
  {
    slug: "single-arm-cable-pulldown",
    title: "单手钢线下拉",
    durationSec: 22,
    aliases: ["单手钢线下拉", "单臂绳索下拉", "直臂下拉"],
    summary: "单侧背阔肌充分拉伸与肘部向髋侧下压收缩 22 秒实拍讲解"
  },
  {
    slug: "neutral-grip-lat-pulldown",
    title: "对握下拉",
    durationSec: 22,
    aliases: ["对握下拉", "对握高位下拉", "高位下拉", "反手高位下拉"],
    summary: "对握把手先沉肩再拉肘、胸口迎向把手 22 秒实拍示范"
  },
  {
    slug: "single-arm-machine-row",
    title: "单手器械划船",
    durationSec: 22,
    aliases: ["单手器械划船", "单臂器械划船", "单臂哑铃划船", "胸托划船机", "坐姿划船"],
    summary: "单侧固定器械划船核心抗旋与背阔肌下沿顶峰收缩 22 秒实拍示范"
  },
  {
    slug: "wide-elbow-seated-row",
    title: "坐姿划船开肘",
    durationSec: 22,
    aliases: ["坐姿划船开肘", "开肘坐姿划船", "坐姿绳索划船"],
    summary: "开肘轨迹针对中上背、菱形肌与后束挤压 22 秒实拍讲解"
  },
  {
    slug: "cable-biceps-curl",
    title: "钢线弯举",
    durationSec: 22,
    aliases: ["钢线弯举", "绳索弯举", "二头弯举", "杠铃弯举", "哑铃交替弯举"],
    summary: "绳索恒定张力下大臂贴肋、全程控制二头肌离心与顶峰收缩 22 秒示范"
  },
  {
    slug: "single-leg-deadlift",
    title: "单腿硬拉",
    durationSec: 22,
    aliases: ["单腿硬拉", "哑铃单腿硬拉"],
    summary: "单腿髋铰链重心稳定、臀腿后链拉长与回正 22 秒实拍讲解"
  },
  {
    slug: "bulgarian-split-squat",
    title: "保加利亚深蹲",
    durationSec: 22,
    aliases: ["保加利亚深蹲", "保加利亚分腿蹲", "哑铃箭步蹲"],
    summary: "后脚架高站距测量、前腿臀大肌与股四头肌发力 22 秒实拍讲解"
  },
  {
    slug: "front-squat",
    title: "颈前深蹲",
    durationSec: 20,
    aliases: ["颈前深蹲", "杠铃深蹲", "史密斯深蹲"],
    summary: "前架杠铃架肘高度、躯干直立下蹲轨迹 20 秒实拍示范"
  },
  {
    slug: "goblet-squat",
    title: "高脚杯深蹲",
    durationSec: 22,
    aliases: ["高脚杯深蹲", "徒手深蹲"],
    summary: "胸前捧铃保持核心刚性、髋膝同步下蹲退阶示范 22 秒实拍讲解"
  },
  {
    slug: "romanian-deadlift",
    title: "罗马尼亚硬拉",
    durationSec: 22,
    aliases: ["罗马尼亚硬拉", "硬拉", "六角杠硬拉"],
    summary: "杠铃贴腿屈髋后推、腘绳肌拉伸极限感知 22 秒实拍示范"
  },
  {
    slug: "roman-chair-back-extension",
    title: "山羊挺身",
    durationSec: 22,
    aliases: ["山羊挺身", "罗马椅背伸", "GHD背伸"],
    summary: "罗马椅卡垫高度调节、以髋为轴臀肌与竖脊肌协同伸髋 22 秒实拍示范"
  }
];

export const COACH_VIDEOS: CoachVideoMeta[] = RAW_COACH_VIDEOS.map((item) => ({
  ...item,
  mp4Url: `/exercise-media/coach-a/${item.slug}.mp4`,
  gifUrl: `/exercise-media/coach-a/${item.slug}.gif`,
  webpUrl: `/exercise-media/coach-a/${item.slug}.webp`
}));

const BY_SLUG = new Map<string, CoachVideoMeta>(
  COACH_VIDEOS.map((v) => [v.slug, v])
);

const BY_NAME = new Map<string, CoachVideoMeta>();
for (const v of COACH_VIDEOS) {
  BY_NAME.set(v.title, v);
  for (const alias of v.aliases) {
    if (!BY_NAME.has(alias)) BY_NAME.set(alias, v);
  }
}

/** Extract slug from `/exercise-media/coach-a/<slug>.(gif|webp|mp4)` */
export function coachSlugFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/\/exercise-media\/coach-a\/([a-z0-9-]+)\.(?:gif|webp|mp4)/i);
  return m ? m[1] : null;
}

/** Resolve CoachVideoMeta by exercise name, display name, or existing media URL */
export function resolveCoachVideo(
  ...candidates: Array<string | null | undefined>
): CoachVideoMeta | null {
  for (const c of candidates) {
    if (!c) continue;
    const slug = coachSlugFromUrl(c);
    if (slug && BY_SLUG.has(slug)) return BY_SLUG.get(slug)!;
    const trimmed = c.trim();
    if (BY_NAME.has(trimmed)) return BY_NAME.get(trimmed)!;
  }
  return null;
}

/** Return all distinct CoachVideoMeta items available for a list of action names */
export function resolveCoachVideosForActions(actionNames: readonly string[]): CoachVideoMeta[] {
  const seen = new Set<string>();
  const out: CoachVideoMeta[] = [];
  for (const name of actionNames) {
    const meta = resolveCoachVideo(name);
    if (meta && !seen.has(meta.slug)) {
      seen.add(meta.slug);
      out.push(meta);
    }
  }
  return out;
}
