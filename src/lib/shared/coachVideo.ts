import { HOME_DEMO_VIDEOS } from "./homeDemoVideos";
/**
 * Shared exercise video metadata:
 * 1) 46 Coach A (燃记教练 实拍 · 原声教学) full uncropped 9:16 HD MP4 videos (38–46s) + 9s WebP/GIF loops
 * 2) 21 Standard Demonstration（+ 2026-10 新增 热身/拉伸/放松 14 套） (标准动作示范 · 肌群高亮 / 标准动作示范) 16:9 HD MP4 videos (11–16s) + WebP/GIF loops
 * Together covering 100% (87 / 87) of exercises in exerciseSeed.ts and 100% (44 / 44) of 3D gym machines.
 */

export type CoachVideoSourceType = "coach-a" | "standard-demo";

export type CoachVideoMeta = {
  slug: string;
  title: string;
  durationSec: number;
  mp4Url: string;
  gifUrl: string;
  webpUrl: string;
  aliases: string[];
  summary: string;
  sourceType: CoachVideoSourceType;
  badgeLabel: string;
  hasAudio: boolean;
  aspect: "9:16" | "16:9";
};

export type CoachVideoClip = CoachVideoMeta;

const RAW_COACH_A_VIDEOS: Array<{
  slug: string;
  /** File name under /exercise-media/coach-a/ when it differs from slug (re-pointed clips). */
  mediaSlug?: string;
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
    aliases: ["罗马尼亚硬拉", "哑铃罗马尼亚硬拉", "杠铃罗马尼亚硬拉"],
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
    aliases: ["反向蝴蝶机飞鸟", "反向飞鸟", "后束飞鸟"],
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
    aliases: ["侧平举", "哑铃侧平举", "站姿侧平举", "器械侧平举"],
    summary: "肩胛下沉锁定、肘部微屈以远端引领向两侧抬至肩高、离心慢放保张力，42 秒完整无裁切示范"
  },
  {
    slug: "lat-pulldown",
    title: "高位下拉",
    durationSec: 44,
    aliases: ["高位下拉", "宽握高位下拉", "器械高位下拉", "史密斯下拉"],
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
    aliases: ["二头弯举", "牧师凳弯举机", "牧师凳弯举", "杠铃弯举", "哑铃弯举"],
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
    aliases: ["器械臀推", "杠铃臀推", "绳索后踢"],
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
    aliases: ["俯卧撑", "标准俯卧撑"],
    summary: "双手略宽于肩、大臂与躯干呈 45° 夹角、身体成一直线整体下放推起，42 秒完整无裁切示范"
  },
  {
    slug: "triceps-pushdown",
    title: "绳索下压",
    durationSec: 42,
    aliases: ["绳索下压", "直杆下压", "三头下压"],
    summary: "大臂夹紧身体两侧固定肘关节、以肱三头肌发力向下压到底并顶峰停顿，42 秒完整无裁切示范"
  },
  {
    slug: "machine-shoulder-press",
    title: "器械肩推",
    durationSec: 44,
    aliases: ["器械肩推", "史密斯肩推", "坐姿推举"],
    summary: "坐姿靠背稳定、握距略宽于肩、下放至下巴高度再垂直向上推起不耸肩，44 秒完整无裁切示范"
  },
  {
    slug: "crunch",
    title: "卷腹",
    durationSec: 44,
    aliases: ["卷腹", "腹肌卷腹机", "仰卧卷腹"],
    summary: "下背贴地、呼气收缩腹直肌将胸廓卷向骨盆、避免抱头拉扯颈椎，44 秒完整无裁切指导示范"
  },
  {
    slug: "plank",
    title: "平板支撑",
    durationSec: 42,
    aliases: ["平板支撑", "核心支撑"],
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
  // 2026-10 校正：原 coach-a/hamstring-stretch.mp4 实拍为「仰卧交叉抱腿（4 字）」偏臀肌拉伸，与「腘绳肌拉伸」不符，
  // 动作库暂无对应条目，故「腘绳肌拉伸」改为仅用标准示范（见 RAW_STANDARD_DEMO_VIDEOS）；原视频文件保留未引用。
  {
    // 实拍内容为「单膝跪姿后抓脚背」= 跪姿股四头肌拉伸。2026-11-04 文件由 coach-a/calf-stretch.* 改名为 quad-stretch.*（原名误导）。
    slug: "quad-stretch",
    title: "股四头肌拉伸",
    durationSec: 42,
    aliases: ["股四头肌拉伸", "跪姿股四头肌拉伸", "大腿前侧拉伸"],
    summary: "扶稳器械单膝跪姿后抓脚背向臀部牵拉，深度放松股四头肌与髋前侧，42 秒完整示范"
  }
];

const AI_STANDARD_BADGE = "AI 生成示范 · 自有";
const EVERKINETIC_BADGE = "动作图解 · Everkinetic CC BY-SA 3.0";
/** coach-a 派生的标准示范中，文件已换成自有 AI 版本的 slug（免费用户看到这些） */
const AI_DERIVED_STANDARD_SLUGS = new Set(["lat-pulldown", "barbell-bench-press", "incline-dumbbell-press", "parallel-bar-dips", "lying-triceps-extension", "y-lateral-raise", "single-arm-cable-pulldown", "neutral-grip-lat-pulldown", "single-arm-machine-row", "wide-elbow-seated-row", "cable-biceps-curl", "single-leg-deadlift", "bulgarian-split-squat", "goblet-squat", "romanian-deadlift", "roman-chair-back-extension", "pec-deck-fly", "front-squat", "rear-delt-fly", "leg-extension", "dumbbell-bench-press", "dumbbell-shoulder-press", "lateral-raise", "seated-row", "barbell-back-squat", "incline-machine-press", "leg-press", "biceps-curl", "machine-chest-press", "leg-curl", "hack-squat", "lunge", "machine-hip-thrust", "pull-up", "push-up", "triceps-pushdown", "machine-shoulder-press", "crunch", "plank", "treadmill-run", "back-stretch", "hip-flexor-stretch", "hanging-leg-raise", "quad-stretch", "chest-shoulder-stretch"]);

const RAW_STANDARD_DEMO_VIDEOS: Array<{
  slug: string;
  title: string;
  durationSec: number;
  aliases: string[];
  summary: string;
  badgeLabel?: string;
}> = [
  ...HOME_DEMO_VIDEOS,
  {
    slug: "barbell-bent-over-row",
    title: "杠铃划船",
    durationSec: 5,
    aliases: ["杠铃划船", "俯身杠铃划船"],
    summary: "「杠铃划船」自有 AI 生成示范，深色底目标肌群（背阔肌、菱形肌、三角肌后束）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "t-bar-row",
    title: "T杠划船机",
    durationSec: 5,
    aliases: ["T杠划船机", "T杠划船", "俯身T杠划船"],
    summary: "「T杠划船机」自有 AI 生成示范，深色底目标肌群（背阔肌、菱形肌、斜方肌中束）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "seated-calf-raise",
    title: "坐姿小腿提踵",
    durationSec: 6,
    aliases: ["坐姿小腿提踵", "站姿提踵", "器械提踵", "小腿提踵"],
    summary: "「坐姿小腿提踵」自有 AI 生成示范，深色底目标肌群（小腿三头肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "barbell-overhead-press",
    title: "杠铃推举",
    durationSec: 5,
    aliases: ["杠铃推举", "站姿杠铃推举", "坐姿杠铃推举", "实力举"],
    summary: "「杠铃推举」自有 AI 生成示范，深色底目标肌群（三角肌前中束、三头）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "hammer-curl",
    title: "锤式弯举",
    durationSec: 5,
    aliases: ["锤式弯举", "哑铃锤式弯举", "站姿锤式弯举"],
    summary: "「锤式弯举」自有 AI 生成示范，深色底目标肌群（肱二头、肱肌、前臂）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "face-pull",
    title: "面拉",
    durationSec: 5,
    aliases: ["面拉", "绳索面拉", "高位绳索面拉"],
    summary: "「面拉」自有 AI 生成示范，深色底目标肌群（三角肌后束、菱形肌、肩袖）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "front-raise",
    title: "前平举",
    durationSec: 5,
    aliases: ["前平举", "哑铃前平举", "交替前平举", "杠铃前平举"],
    summary: "「前平举」自有 AI 生成示范，深色底目标肌群（三角肌前束）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "conventional-deadlift",
    title: "传统硬拉",
    durationSec: 5,
    aliases: ["硬拉", "传统硬拉", "杠铃硬拉"],
    summary: "「传统硬拉」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌、竖脊肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "glute-bridge",
    title: "臀桥",
    durationSec: 5,
    aliases: ["臀桥", "徒手臀桥", "仰卧臀桥", "弹力带臀桥"],
    summary: "「臀桥」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "elliptical-trainer",
    title: "椭圆机",
    durationSec: 5,
    aliases: ["椭圆机", "椭圆机有氧", "太空漫步机"],
    summary: "「椭圆机」自有 AI 生成示范，深色底目标肌群（股四头肌、臀、小腿）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "stationary-bike",
    title: "动感单车",
    durationSec: 5,
    aliases: ["动感单车", "健身车", "固定单车"],
    summary: "「动感单车」自有 AI 生成示范，深色底目标肌群（股四头肌、腘绳肌、臀、小腿）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "air-bike-sprint",
    title: "风阻单车间歇",
    durationSec: 5,
    aliases: ["风阻单车间歇", "风阻单车", "风阻车冲刺"],
    summary: "「风阻单车间歇」自有 AI 生成示范，深色底目标肌群（股四头肌、臀、肩、胸）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "stair-climber",
    title: "爬楼机",
    durationSec: 5,
    aliases: ["爬楼机", "登山机", "台阶机"],
    summary: "「爬楼机」自有 AI 生成示范，深色底目标肌群（臀、股四头肌、小腿）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "burpee",
    title: "波比跳",
    durationSec: 5,
    aliases: ["波比跳", "立卧撑跳", "标准波比跳"],
    summary: "「波比跳」自有 AI 生成示范，深色底目标肌群（胸、股四头肌、臀、肩）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "jumping-jack",
    title: "开合跳",
    durationSec: 5,
    aliases: ["开合跳", "热身开合跳"],
    summary: "「开合跳」自有 AI 生成示范，深色底目标肌群（小腿、臀、三角肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "rowing-machine",
    title: "划船机",
    durationSec: 5,
    aliases: ["划船机", "风阻划船机", "水阻划船机", "室内划船"],
    summary: "「划船机」自有 AI 生成示范，深色底目标肌群（背阔肌、股四头肌、臀）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "farmer-walk",
    title: "农夫行走",
    durationSec: 5,
    aliases: ["农夫行走", "六角杠农夫走", "哑铃农夫行走", "壶铃农夫行走"],
    summary: "「农夫行走」自有 AI 生成示范，深色底目标肌群（前臂、斜方肌、核心）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "sled-push-pull",
    title: "雪橇推拉",
    durationSec: 5,
    aliases: ["雪橇推拉", "雪橇推", "雪橇拉", "负重雪橇"],
    summary: "「雪橇推拉」自有 AI 生成示范，深色底目标肌群（股四头肌、臀、小腿）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "skierg",
    title: "滑雪机",
    durationSec: 5,
    aliases: ["滑雪机", "越野滑雪机", "SkiErg"],
    summary: "「滑雪机」自有 AI 生成示范，深色底目标肌群（背阔肌、肱三头肌、核心）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "wall-ball",
    title: "药球墙球",
    durationSec: 2,
    aliases: ["药球墙球", "墙球投掷", "药球深蹲推掷", "skierg-wall-ball"],
    summary: "「药球墙球」自有 AI 生成示范，深色底目标肌群（股四头肌、臀大肌、三角肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "russian-twist",
    title: "俄罗斯转体",
    durationSec: 5,
    aliases: ["俄罗斯转体", "坐姿俄罗斯转体", "负重俄罗斯转体"],
    summary: "「俄罗斯转体」自有 AI 生成示范，深色底目标肌群（腹斜肌、腹直肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "hamstring-stretch",
    title: "腘绳肌拉伸",
    durationSec: 5,
    aliases: ["腘绳肌拉伸", "大腿后侧拉伸"],
    summary: "「腘绳肌拉伸」自有 AI 生成示范，深色底目标肌群（腘绳肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "calf-stretch",
    title: "小腿拉伸",
    durationSec: 5,
    aliases: ["小腿拉伸", "下肢拉伸"],
    summary: "「小腿拉伸」自有 AI 生成示范，深色底目标肌群（腓肠肌、比目鱼肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  // --- 热身 / 拉伸 / 放松（2026-10 新增，3D 肌群高亮动态示范）---
  {
    slug: "thoracic-rotation-quadruped",
    title: "四足胸椎旋转",
    durationSec: 5,
    aliases: ["四足胸椎旋转", "四足跪姿胸椎旋转", "跪姿胸椎旋转", "胸椎旋转"],
    summary: "「四足胸椎旋转」自有 AI 生成示范，深色底目标肌群（上背、腹斜肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "quad-stretch",
    title: "股四头肌拉伸",
    durationSec: 13,
    aliases: ["股四头肌拉伸", "跪姿股四头肌拉伸", "大腿前侧拉伸"],
    summary: "单膝跪地、同侧手后抓脚背拉向臀部，收紧臀部骨盆微后倾，拉伸股四头肌与髋前侧，3D 解剖肌群高亮标准示范"
  },
  {
    slug: "lying-quad-stretch",
    title: "俯卧股四头肌拉伸",
    durationSec: 5,
    aliases: ["俯卧股四头肌拉伸", "趴姿股四头肌拉伸"],
    summary: "「俯卧股四头肌拉伸」自有 AI 生成示范，深色底目标肌群（股四头肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "butterfly-stretch",
    title: "蝴蝶式拉伸",
    durationSec: 5,
    aliases: ["蝴蝶式拉伸", "蝴蝶式", "束角式", "蝴蝶式内收肌拉伸", "坐姿内收肌拉伸"],
    summary: "「蝴蝶式拉伸」自有 AI 生成示范，深色底目标肌群（大腿内收肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "kneeling-lat-stretch",
    title: "跪姿背阔肌拉伸",
    durationSec: 5,
    aliases: ["跪姿背阔肌拉伸", "跪姿侧向伸展"],
    summary: "「跪姿背阔肌拉伸」自有 AI 生成示范，深色底目标肌群（背阔肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "neck-side-stretch",
    title: "颈侧拉伸",
    durationSec: 5,
    aliases: ["颈侧拉伸", "颈部侧屈拉伸", "斜方肌上束拉伸"],
    summary: "「颈侧拉伸」自有 AI 生成示范，深色底目标肌群（斜方肌上束、斜角肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "wrist-circles",
    title: "手腕绕环",
    durationSec: 5,
    aliases: ["手腕绕环", "腕关节绕环", "手腕热身"],
    summary: "「手腕绕环」自有 AI 生成示范：屈肘贴身、前臂不动，双拳绕腕关节画圈，深色底腕关节与前臂橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "forearm-stretch",
    title: "前臂拉伸",
    durationSec: 5,
    aliases: ["前臂拉伸", "手腕拉伸", "前臂屈肌拉伸"],
    summary: "「前臂拉伸」自有 AI 生成示范，深色底目标肌群（前臂屈肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "ankle-circles",
    title: "踝关节绕环",
    durationSec: 5,
    aliases: ["踝关节绕环", "脚踝绕环", "踝关节热身"],
    summary: "「踝关节绕环」自有 AI 生成示范，深色底目标肌群（胫骨前肌、小腿）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "seated-forward-bend",
    title: "坐姿前屈",
    durationSec: 5,
    aliases: ["坐姿前屈", "坐位体前屈", "背部伸展式", "坐姿体前屈"],
    summary: "「坐姿前屈」自有 AI 生成示范，深色底目标肌群（腘绳肌、下背）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "yoga-bridge-pose",
    title: "瑜伽桥式",
    durationSec: 5,
    aliases: ["瑜伽桥式", "桥式", "桥式体式", "Setu Bandhasana"],
    summary: "「瑜伽桥式」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌、下背）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "pilates-hundred",
    title: "普拉提百次拍击",
    durationSec: 5,
    aliases: ["普拉提百次拍击", "百次拍击", "Hundred", "普拉提 Hundred"],
    summary: "「普拉提百次拍击」自有 AI 生成示范，深色底目标肌群（腹肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "pilates-single-leg-stretch",
    title: "普拉提单腿伸展",
    durationSec: 5,
    aliases: ["普拉提单腿伸展", "单腿伸展", "Single Leg Stretch"],
    summary: "「普拉提单腿伸展」自有 AI 生成示范，深色底目标肌群（腹肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "pilates-scissors",
    title: "普拉提剪刀腿",
    durationSec: 5,
    aliases: ["普拉提剪刀腿", "单直腿伸展", "剪刀腿", "Scissors", "Single Straight Leg Stretch"],
    summary: "「普拉提剪刀腿」自有 AI 生成示范，深色底目标肌群（腹肌、腘绳肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  // 2026-11-03：以下 6 条替换原先借用的视频（登山跑借平板支撑、髋外展/内收借器械臀推、三头臂屈伸机借绳索下压、地雷架单臂推举借器械肩推）。来源见 docs/media-sources.md。
  {
    slug: "mountain-climber",
    title: "登山跑",
    durationSec: 5,
    aliases: ["登山跑", "Mountain Climber"],
    summary: "「登山跑」自有 AI 生成示范，深色底目标肌群（核心、髋屈肌、肩）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "hip-abduction-machine",
    title: "髋外展机",
    durationSec: 5,
    aliases: ["髋外展机", "坐姿髋外展", "Hip Abduction Machine"],
    summary: "「髋外展机」自有 AI 生成示范，深色底目标肌群（臀中肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "hip-adduction-machine",
    title: "髋内收机",
    durationSec: 5,
    aliases: ["髋内收机", "坐姿髋内收", "Hip Adduction Machine"],
    summary: "「髋内收机」自有 AI 生成示范，深色底目标肌群（大腿内收肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "landmine-single-arm-press",
    title: "地雷架单臂推举",
    durationSec: 6,
    aliases: ["地雷架单臂推举", "地雷架推举", "Landmine Press"],
    summary: "单手握杠铃末端于肩前，核心收紧沿斜上方推出至手臂伸直，控制回到肩前，AI 生成标准动作示范",
    badgeLabel: AI_STANDARD_BADGE
  },
  {
    slug: "triceps-dip-machine",
    title: "三头臂屈伸机",
    durationSec: 5,
    aliases: ["三头臂屈伸机", "坐姿臂屈伸", "器械臂屈伸", "Seated Dip Machine"],
    summary: "「三头臂屈伸机」自有 AI 生成示范，深色底目标肌群（肱三头肌）橙色发光",
    badgeLabel: AI_STANDARD_BADGE
  }
];

export const COACH_VIDEOS: CoachVideoMeta[] = [
  ...RAW_COACH_A_VIDEOS.map(({ mediaSlug, ...item }): CoachVideoMeta => ({
    ...item,
    mp4Url: `/exercise-media/coach-a/${mediaSlug ?? item.slug}.mp4`,
    gifUrl: `/exercise-media/coach-a/${mediaSlug ?? item.slug}.gif`,
    webpUrl: `/exercise-media/coach-a/${mediaSlug ?? item.slug}.webp`,
    sourceType: "coach-a",
    badgeLabel: "教练实拍 · 原声教学",
    hasAudio: true,
    aspect: "9:16"
  })),
  ...RAW_STANDARD_DEMO_VIDEOS.map((item): CoachVideoMeta => ({
    slug: item.slug,
    title: item.title,
    durationSec: item.durationSec,
    aliases: item.aliases,
    summary: item.summary,
    mp4Url: `/exercise-media/standard-demo/${item.slug}.mp4`,
    gifUrl: `/exercise-media/standard-demo/${item.slug}.gif`,
    webpUrl: `/exercise-media/standard-demo/${item.slug}.webp`,
    sourceType: "standard-demo",
    badgeLabel: item.badgeLabel ?? "标准动作示范 · 肌群高亮",
    hasAudio: false,
    aspect: "16:9"
  }))
];

/**
 * Universal Standard Demonstration Videos for ALL 67 slugs (covering 100% of 87 exercises & 44 gym stations).
 * Regular users (!canViewCoachRealVideo) always see these 3D anatomical muscle-highlight videos,
 * while Internal Beta / Invited users & Admins unlock the 46 Coach A real-person videos.
 */
const RAW_STANDARD_SLUGS = new Set(RAW_STANDARD_DEMO_VIDEOS.map((item) => item.slug));

export const STANDARD_DEMO_VIDEOS: CoachVideoMeta[] = [
  ...RAW_COACH_A_VIDEOS.filter((item) => !RAW_STANDARD_SLUGS.has(item.slug)).map((item): CoachVideoMeta => ({
    slug: item.slug,
    title: item.title,
    durationSec: 13,
    aliases: item.aliases,
    summary: item.summary.replace(/，\d+\s*秒[^，]*$/, AI_DERIVED_STANDARD_SLUGS.has(item.slug) ? "，AI 生成标准动作示范" : "，3D 解剖目标肌群高亮标准动作示范"),
    mp4Url: `/exercise-media/standard-demo/${item.slug}.mp4`,
    gifUrl: `/exercise-media/standard-demo/${item.slug}.gif`,
    webpUrl: `/exercise-media/standard-demo/${item.slug}.webp`,
    sourceType: "standard-demo",
    badgeLabel: AI_DERIVED_STANDARD_SLUGS.has(item.slug) ? AI_STANDARD_BADGE : "标准动作示范 · 肌群高亮",
    hasAudio: false,
    aspect: "16:9"
  })),
  ...RAW_STANDARD_DEMO_VIDEOS.map((item): CoachVideoMeta => ({
    slug: item.slug,
    title: item.title,
    durationSec: item.durationSec,
    aliases: item.aliases,
    summary: item.summary,
    mp4Url: `/exercise-media/standard-demo/${item.slug}.mp4`,
    gifUrl: `/exercise-media/standard-demo/${item.slug}.gif`,
    webpUrl: `/exercise-media/standard-demo/${item.slug}.webp`,
    sourceType: "standard-demo",
    badgeLabel: item.badgeLabel ?? "标准动作示范 · 肌群高亮",
    hasAudio: false,
    aspect: "16:9"
  }))
];

export const COACH_A_VIDEOS: CoachVideoMeta[] = COACH_VIDEOS.filter((v) => v.sourceType === "coach-a");

const BY_SLUG = new Map<string, CoachVideoMeta>(
  COACH_VIDEOS.map((v) => [v.slug, v])
);
const STANDARD_BY_SLUG = new Map<string, CoachVideoMeta>(
  STANDARD_DEMO_VIDEOS.map((v) => [v.slug, v])
);
const COACH_A_BY_SLUG = new Map<string, CoachVideoMeta>(
  COACH_A_VIDEOS.map((v) => [v.slug, v])
);

// Support combined slug "skierg-wall-ball"
const wallBallVideo = BY_SLUG.get("wall-ball");
if (wallBallVideo) {
  BY_SLUG.set("skierg-wall-ball", wallBallVideo);
}
const stdWallBall = STANDARD_BY_SLUG.get("wall-ball");
if (stdWallBall) {
  STANDARD_BY_SLUG.set("skierg-wall-ball", stdWallBall);
}

const BY_NAME = new Map<string, CoachVideoMeta>();
for (const v of COACH_VIDEOS) {
  BY_NAME.set(v.title, v);
  for (const alias of v.aliases) {
    if (!BY_NAME.has(alias)) BY_NAME.set(alias, v);
  }
}

const STANDARD_BY_NAME = new Map<string, CoachVideoMeta>();
for (const v of STANDARD_DEMO_VIDEOS) {
  STANDARD_BY_NAME.set(v.title, v);
  for (const alias of v.aliases) {
    if (!STANDARD_BY_NAME.has(alias)) STANDARD_BY_NAME.set(alias, v);
  }
}

/** Convert any CoachVideoMeta (including a "coach-a" clip) to its "standard-demo" counterpart */
export function toStandardDemoVideo(video: CoachVideoMeta): CoachVideoMeta {
  if (video.sourceType === "standard-demo") return video;
  return STANDARD_BY_SLUG.get(video.slug) ?? video;
}

/** Return the "coach-a" real-person video for a slug if one exists */
export function getCoachAVideoBySlug(slug: string): CoachVideoMeta | null {
  return COACH_A_BY_SLUG.get(slug) ?? null;
}

/** Extract slug from `/exercise-media/(coach-a|standard-demo)/<slug>.(gif|webp|mp4)` */
export function coachSlugFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/\/exercise-media\/(?:coach-a|standard-demo)\/([a-z0-9-]+)\.(?:gif|webp|mp4)/i);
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

/** Always resolve the Standard Demonstration ("standard-demo") video for any exercise */
export function resolveStandardDemoVideo(
  ...candidates: Array<string | null | undefined>
): CoachVideoMeta | null {
  for (const c of candidates) {
    if (!c) continue;
    const slug = coachSlugFromUrl(c);
    if (slug && STANDARD_BY_SLUG.has(slug)) return STANDARD_BY_SLUG.get(slug)!;
    const trimmed = c.trim();
    if (STANDARD_BY_NAME.has(trimmed)) return STANDARD_BY_NAME.get(trimmed)!;
  }
  return null;
}

/** Resolve video according to user's tier access (true = Coach A where available, false = Standard Demo only) */
export function resolveCoachVideoForTier(
  canViewCoachRealVideo: boolean,
  ...candidates: Array<string | null | undefined>
): CoachVideoMeta | null {
  return canViewCoachRealVideo
    ? resolveCoachVideo(...candidates)
    : resolveStandardDemoVideo(...candidates);
}

export const findCoachVideoForExercise = resolveCoachVideo;

/** Return all distinct CoachVideoMeta items available for a list of action names */
export function resolveCoachVideosForActions(
  actionNames: readonly string[],
  canViewCoachRealVideo = true
): CoachVideoMeta[] {
  const seen = new Set<string>();
  const out: CoachVideoMeta[] = [];
  for (const name of actionNames) {
    const meta = resolveCoachVideoForTier(canViewCoachRealVideo, name);
    if (meta && !seen.has(meta.slug)) {
      seen.add(meta.slug);
      out.push(meta);
    }
  }
  return out;
}

/** Static first-second still for a clip (≤32KB webp), used as <video poster> and small previews
 *  instead of the 0.1–1.3MB animated webp. Generated next to every mp4 (docs/media-sources.md). */
export function posterUrlFor(video: Pick<CoachVideoMeta, "mp4Url">): string {
  return video.mp4Url.replace(/\.mp4$/, ".poster.webp");
}
