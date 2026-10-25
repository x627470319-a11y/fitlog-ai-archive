/**
 * Shared Coach A (名师 A) full uncropped 9:16 demonstration video & 9s loop metadata.
 * Maps exercise names, program display names, and /exercise-media/coach-a/ URLs
 * to 38–46s uncropped 9:16 HD MP4 videos (with coaching audio & subtitles) + 9s WebP/GIF loops.
 * Now covers 46 full uncropped Coach A videos across 60+ library exercises and 30+ 3D gym machines.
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
  // --- Original 16 Program Coach A Videos (Uncropped 9:16, 38–46s) ---
  {
    slug: "barbell-bench-press",
    title: "杠铃卧推",
    durationSec: 44,
    aliases: ["杠铃卧推", "平板杠铃卧推", "平板卧推"],
    summary: "握距穿过大小鱼际、挺胸收紧肩胛、臀部贴凳稳定，44 秒完整无裁切起杠下放与推起示范"
  },
  {
    slug: "incline-dumbbell-press",
    title: "哑铃上斜卧推",
    durationSec: 44,
    aliases: ["哑铃上斜卧推", "上斜哑铃卧推", "对握上斜哑铃卧推"],
    summary: "45° 上斜板设置、对握与正手轨迹对比及上胸内侧收紧要点，44 秒完整无裁切实拍讲解"
  },
  {
    slug: "parallel-bar-dips",
    title: "双杠臂屈伸",
    durationSec: 38,
    aliases: ["双杠臂屈伸", "双杠臂屈伸自重", "辅助双杠臂屈伸", "臂屈伸"],
    summary: "身体微前倾、下放至肩略低于肘、顶部不锁死防肘超伸，38 秒完整 10 次跟练示范"
  },
  {
    slug: "lying-triceps-extension",
    title: "仰卧臂屈伸",
    durationSec: 46,
    aliases: ["仰卧臂屈伸", "杠铃仰卧臂屈伸", "曲杆仰卧臂屈伸", "哑铃仰卧臂屈伸"],
    summary: "大臂微向斜后方维持张力、曲杆下放额头上方再伸直，46 秒完整无裁切三头肌长头示范"
  },
  {
    slug: "y-lateral-raise",
    title: "Y字侧平举",
    durationSec: 44,
    aliases: ["Y字侧平举", "绳索Y字侧平举", "绳索侧平举"],
    summary: "龙门架绳索外旋握法、向斜上方 Y 字轨迹打开、固定手腕不扬腕，44 秒完整跟练讲解"
  },
  {
    slug: "single-arm-cable-pulldown",
    title: "单手钢线下拉",
    durationSec: 38,
    aliases: ["单手钢线下拉", "单臂绳索下拉", "单臂高位下拉"],
    summary: "单膝跪姿核心抗侧屈与抗旋转、沿体前垂直向下拉紧背阔肌，38 秒完整无裁切示范"
  },
  {
    slug: "neutral-grip-lat-pulldown",
    title: "对握下拉",
    durationSec: 45,
    aliases: ["对握下拉", "对握高位下拉"],
    summary: "对握把位挺胸微后仰、避免向后拉改为垂直向下拉动募集背部肌纤维，45 秒完整实拍讲解"
  },
  {
    slug: "single-arm-machine-row",
    title: "单手器械划船",
    durationSec: 38,
    aliases: ["单手器械划船", "单臂器械划船", "器械划船", "胸托划船机"],
    summary: "胸口贴稳靠垫、单侧向后拉到底精准刺激下背阔肌，38 秒完整无裁切跟练示范"
  },
  {
    slug: "wide-elbow-seated-row",
    title: "坐姿划船开肘",
    durationSec: 42,
    aliases: ["坐姿划船开肘", "开肘坐姿划船", "宽握坐姿划船"],
    summary: "躯干稳定不前倾后仰、开肘轨迹重点刺激中下斜方肌与上背，42 秒完整无裁切讲解"
  },
  {
    slug: "cable-biceps-curl",
    title: "钢线弯举",
    durationSec: 40,
    aliases: ["钢线弯举", "绳索弯举", "龙门架绳索弯举"],
    summary: "站姿单臂绳索恒定张力、顶峰外旋强化二头肌收缩与离心控制，40 秒完整无裁切示范"
  },
  {
    slug: "single-leg-deadlift",
    title: "单腿硬拉",
    durationSec: 43,
    aliases: ["单腿硬拉", "哑铃单腿硬拉", "单腿罗马尼亚硬拉"],
    summary: "后抬腿保持内收劲防骨盆旋转、髋关节与胸腔对位纯折髋铰链，43 秒完整无裁切讲解"
  },
  {
    slug: "bulgarian-split-squat",
    title: "保加利亚深蹲",
    durationSec: 46,
    aliases: ["保加利亚深蹲", "保加利亚分腿蹲", "哑铃保加利亚分腿蹲"],
    summary: "前后脚距适中、躯干微俯身、后腿放松全靠前腿髋屈髋伸驱动，46 秒完整无裁切示范"
  },
  {
    slug: "front-squat",
    title: "颈前深蹲",
    durationSec: 44,
    aliases: ["颈前深蹲", "杠铃颈前深蹲"],
    summary: "杠铃架于锁骨与三角肌前束、全程刻意抬高双肘防掉肘，44 秒完整出杠深蹲与回杠示范"
  },
  {
    slug: "goblet-squat",
    title: "高脚杯深蹲",
    durationSec: 46,
    aliases: ["高脚杯深蹲", "哑铃高脚杯深蹲", "徒手深蹲"],
    summary: "胸前捧铃双肘内收、身体不后仰、膝盖驱动全幅度深蹲保持持续张力，46 秒完整示范"
  },
  {
    slug: "romanian-deadlift",
    title: "罗马尼亚硬拉",
    durationSec: 46,
    aliases: ["罗马尼亚硬拉", "哑铃罗马尼亚硬拉", "杠铃罗马尼亚硬拉", "硬拉"],
    summary: "负重顺大腿下放屈髋后推、膝微曲重心不动、髋伸膝伸同步发力，46 秒完整侧面标准示范"
  },
  {
    slug: "roman-chair-back-extension",
    title: "山羊挺身",
    durationSec: 40,
    aliases: ["山羊挺身", "罗马椅背伸", "罗马椅挺身", "GHD背伸"],
    summary: "骨盆卡稳靠垫、大腿后侧与臀部协同发力、躯干如整体绕髋铰链不折腰，40 秒完整示范"
  },

  // --- 30 Additional Library & Machine Videos (Uncropped 9:16, 40–44s) ---
  {
    slug: "pec-deck-fly",
    title: "蝴蝶机夹胸",
    durationSec: 42,
    aliases: ["蝴蝶机夹胸", "夹胸", "坐姿蝴蝶机夹胸", "绳索夹胸"],
    summary: "沉肩贴紧靠垫、手肘微屈固定角度、以胸大肌内收带动大臂向中线聚拢，42 秒完整无裁切示范"
  },
  {
    slug: "rear-delt-fly",
    title: "反向蝴蝶机飞鸟",
    durationSec: 42,
    aliases: ["反向蝴蝶机飞鸟", "反向飞鸟", "后束飞鸟", "面拉"],
    summary: "胸口贴靠垫、沉肩防斜方肌代偿、以手肘向外后方画弧孤立三角肌后束，42 秒完整无裁切示范"
  },
  {
    slug: "leg-extension",
    title: "腿屈伸",
    durationSec: 42,
    aliases: ["腿屈伸", "坐姿腿屈伸", "器械腿屈伸"],
    summary: "膝关节轴心对准器械转轴、勾脚尖向上伸膝至顶峰收缩股四头肌，42 秒完整无裁切实拍示范"
  },
  {
    slug: "dumbbell-bench-press",
    title: "哑铃卧推",
    durationSec: 44,
    aliases: ["哑铃卧推", "平板哑铃卧推"],
    summary: "肩胛后缩下沉贴稳平凳、小臂垂直地面下放充分拉伸胸大肌再向上推起，44 秒完整无裁切示范"
  },
  {
    slug: "dumbbell-shoulder-press",
    title: "哑铃推举",
    durationSec: 42,
    aliases: ["哑铃推举", "坐姿哑铃推举", "哑铃肩推"],
    summary: "靠背直立撑稳核心、双肘位于肩胛平面微前倾向上推举不耸肩，42 秒完整无裁切多角度示范"
  },
  {
    slug: "lateral-raise",
    title: "侧平举",
    durationSec: 42,
    aliases: ["侧平举", "哑铃侧平举", "站姿侧平举", "器械侧平举", "前平举"],
    summary: "肩胛下沉锁定、肘部微屈以远端引领向两侧抬至肩高、离心慢放保张力，42 秒完整无裁切示范"
  },
  {
    slug: "lat-pulldown",
    title: "高位下拉",
    durationSec: 44,
    aliases: ["高位下拉", "宽握高位下拉", "器械高位下拉"],
    summary: "宽握横杆先沉肩启动、大臂向身体两侧下方拉向锁骨、展现背部完整收缩，44 秒完整无裁切示范"
  },
  {
    slug: "seated-row",
    title: "坐姿划船",
    durationSec: 42,
    aliases: ["坐姿划船", "窄握坐姿划船", "绳索坐姿划船"],
    summary: "坐姿立腰挺胸、手肘贴近体侧向后拉至下腹、充分挤压背阔肌与菱形肌，42 秒完整无裁切示范"
  },
  {
    slug: "barbell-back-squat",
    title: "深蹲",
    durationSec: 42,
    aliases: ["深蹲", "杠铃深蹲", "颈后深蹲", "史密斯深蹲"],
    summary: "杠铃压稳斜方肌、核心腹压绷紧、屈髋屈膝同步下蹲至大腿平行地面以下，42 秒完整无裁切示范"
  },
  {
    slug: "biceps-curl",
    title: "二头弯举",
    durationSec: 40,
    aliases: ["二头弯举", "牧师凳弯举机", "牧师凳弯举", "杠铃弯举", "哑铃弯举", "锤式弯举"],
    summary: "大臂贴实斜托垫消除借力、全幅度下放拉伸二头肌长短头再弯举顶峰挤压，40 秒完整无裁切示范"
  },
  {
    slug: "machine-chest-press",
    title: "器械胸推",
    durationSec: 42,
    aliases: ["器械胸推", "坐姿器械推胸", "坐姿胸推"],
    summary: "调节座椅使握把与中下胸齐平、沉肩贴背沿固定轨迹推出并控制离心回放，42 秒完整无裁切示范"
  },
  {
    slug: "incline-machine-press",
    title: "上斜器械胸推",
    durationSec: 44,
    aliases: ["上斜器械胸推", "上斜卧推", "杠铃上斜卧推", "史密斯上斜卧推"],
    summary: "向斜上方推起轨迹精准贴合上胸肌纤维走向、顶峰充分内收挤压锁骨部，44 秒完整无裁切示范"
  },
  {
    slug: "leg-press",
    title: "腿举",
    durationSec: 44,
    aliases: ["腿举", "倒蹬", "45度腿举", "器械腿举"],
    summary: "臀部与下背紧贴靠垫不卷尾骨、双脚与肩同宽屈膝下放再发力蹬起膝不锁死，44 秒完整无裁切示范"
  },
  {
    slug: "hack-squat",
    title: "哈克深蹲",
    durationSec: 44,
    aliases: ["哈克深蹲", "器械哈克深蹲", "钟摆深蹲", "腰带深蹲"],
    summary: "肩垫压稳、背部全程贴紧滑轨靠垫、下蹲至深幅度强化股四头肌与臀腿力量，44 秒完整无裁切示范"
  },
  {
    slug: "leg-curl",
    title: "腿弯举",
    durationSec: 44,
    aliases: ["腿弯举", "俯卧腿弯举", "坐姿腿弯举"],
    summary: "耻骨贴紧俯卧垫防腰椎代偿、脚踝滚垫向臀部卷起充分收缩腘绳肌，44 秒完整无裁切示范"
  },
  {
    slug: "lunge",
    title: "箭步蹲",
    durationSec: 42,
    aliases: ["箭步蹲", "哑铃箭步蹲", "弓步蹲", "沙袋弓步走"],
    summary: "双手持铃迈步下蹲、前膝与脚尖同向、重心落于前脚掌与脚跟之间，42 秒完整无裁切示范"
  },
  {
    slug: "machine-hip-thrust",
    title: "器械臀推",
    durationSec: 44,
    aliases: ["器械臀推", "臀桥", "杠铃臀推", "髋外展机", "髋内收机", "绳索后踢"],
    summary: "核心收紧骨盆稳定、以髋部伸展与外展孤立驱动臀大肌与臀中肌收缩，44 秒完整无裁切示范"
  },
  {
    slug: "pull-up",
    title: "引体向上",
    durationSec: 44,
    aliases: ["引体向上", "辅助引体向上", "宽握引体向上"],
    summary: "宽握单杠先下沉肩胛骨、挺胸迎杠将身体拉至下巴过杠再控制下放，44 秒完整无裁切示范"
  },
  {
    slug: "push-up",
    title: "俯卧撑",
    durationSec: 42,
    aliases: ["俯卧撑", "标准俯卧撑", "跪姿俯卧撑"],
    summary: "双手略宽于肩、大臂与躯干呈 45° 夹角、身体成一直线整体下放推起，42 秒完整无裁切示范"
  },
  {
    slug: "triceps-pushdown",
    title: "绳索下压",
    durationSec: 42,
    aliases: ["绳索下压", "三头臂屈伸机", "直杆下压", "三头下压"],
    summary: "大臂夹紧身体两侧固定肘关节、以肱三头肌发力向下压到底并顶峰停顿，42 秒完整无裁切示范"
  },
  {
    slug: "machine-shoulder-press",
    title: "器械肩推",
    durationSec: 44,
    aliases: ["器械肩推", "杠铃推举", "史密斯肩推", "坐姿推举", "地雷架单臂推举"],
    summary: "坐姿靠背稳定、握距略宽于肩、下放至下巴高度再垂直向上推起不耸肩，44 秒完整无裁切示范"
  },
  {
    slug: "crunch",
    title: "卷腹",
    durationSec: 44,
    aliases: ["卷腹", "腹肌卷腹机", "仰卧卷腹", "俄罗斯转体"],
    summary: "下背贴地、呼气收缩腹直肌将胸廓卷向骨盆、避免抱头拉扯颈椎，44 秒完整无裁切指导示范"
  },
  {
    slug: "plank",
    title: "平板支撑",
    durationSec: 42,
    aliases: ["平板支撑", "核心支撑", "登山跑"],
    summary: "双肘位于肩正下方、收紧腹横肌与臀部维持头肩髋踝成一直线不塌腰，42 秒完整无裁切示范"
  },
  {
    slug: "hanging-leg-raise",
    title: "悬垂举腿",
    durationSec: 42,
    aliases: ["悬垂举腿", "悬垂提膝", "单杠举腿"],
    summary: "悬垂稳定肩带不晃动、通过骨盆后倾卷动下腹将双膝抬向胸口，42 秒完整无裁切示范"
  },
  {
    slug: "treadmill-run",
    title: "跑步机",
    durationSec: 40,
    aliases: ["跑步机", "冲刺跑", "跑步机慢跑", "跑步机冲刺"],
    summary: "保持躯干微前倾、核心稳定高频步幅摆臂、跑步机加速与跑姿背面侧面完整实拍，40 秒示范"
  },
  {
    slug: "chest-shoulder-stretch",
    title: "胸肩拉伸",
    durationSec: 42,
    aliases: ["胸肩拉伸", "胸部拉伸", "肩部拉伸"],
    summary: "小臂贴稳立柱、沉肩收腹缓慢向对侧转体，充分拉伸胸大肌、胸小肌与三角肌前束，42 秒完整示范"
  },
  {
    slug: "back-stretch",
    title: "背部拉伸",
    durationSec: 42,
    aliases: ["背部拉伸", "背阔肌拉伸"],
    summary: "单手抓握立柱、屈髋后坐并向对侧旋转胸椎，深度拉伸背阔肌与大圆肌，42 秒完整无裁切示范"
  },
  {
    slug: "hip-flexor-stretch",
    title: "髋屈肌拉伸",
    durationSec: 42,
    aliases: ["髋屈肌拉伸", "髂腰肌拉伸"],
    summary: "单膝跪垫、收紧后侧臀大肌保持骨盆后倾再向前推髋，精准拉伸髂腰肌，42 秒完整无裁切示范"
  },
  {
    slug: "hamstring-stretch",
    title: "腘绳肌拉伸",
    durationSec: 42,
    aliases: ["腘绳肌拉伸", "大腿后侧拉伸", "臀腿拉伸"],
    summary: "仰卧垫上交叉抱腿向胸口牵引，配合深长呼吸放松大腿后侧与臀部肌群，42 秒完整无裁切示范"
  },
  {
    slug: "calf-stretch",
    title: "小腿拉伸",
    durationSec: 42,
    aliases: ["小腿拉伸", "股四头肌拉伸", "下肢拉伸"],
    summary: "扶稳器械单膝跪姿后抓脚背向臀部牵拉，深度放松小腿前侧、踝关节与股四头肌，42 秒完整示范"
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
