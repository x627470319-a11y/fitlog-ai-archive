/**
 * 居家动作 B 风格（深色底 #1E1812 + 浅色人体 + 目标肌群橙色发光 #FF5414）标准示范。
 * 全部为燃记自有 AI 生成素材（GenerateVideo，未使用任何第三方参考图），见 docs/media-sources.md。
 * 文件位于 public/exercise-media/standard-demo/<slug>.{mp4,webp,gif}
 */
export const HOME_DEMO_BADGE = "AI 生成示范 · 自有";

export const HOME_DEMO_VIDEOS: Array<{
  slug: string;
  title: string;
  durationSec: number;
  aliases: string[];
  summary: string;
  badgeLabel?: string;
}> = [
  { slug: "incline-push-up", title: "上斜俯卧撑", durationSec: 6, aliases: ["上斜俯卧撑", "手扶高处俯卧撑"], summary: "居家动作「上斜俯卧撑」自有 AI 生成示范，深色底目标肌群（胸、三头、肩前束、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "half-squat", title: "半程深蹲", durationSec: 6, aliases: ["半程深蹲", "半蹲"], summary: "居家动作「半程深蹲」自有 AI 生成示范，深色底目标肌群（腿、臀、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "close-grip-push-up", title: "窄距俯卧撑", durationSec: 6, aliases: ["窄距俯卧撑", "钻石俯卧撑", "窄手俯卧撑"], summary: "居家动作「窄距俯卧撑」自有 AI 生成示范，深色底目标肌群（胸、三头、肩前束）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "inverted-row", title: "斜身引体", durationSec: 6, aliases: ["斜身引体", "澳式引体", "反向划船"], summary: "居家动作「斜身引体」自有 AI 生成示范，深色底目标肌群（背、二头、肩后束、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "lying-bent-knee-raise", title: "仰卧屈膝举腿", durationSec: 6, aliases: ["仰卧屈膝举腿", "仰卧收腿", "仰卧屈膝抬腿"], summary: "居家动作「仰卧屈膝举腿」自有 AI 生成示范，深色底目标肌群（核心、髋屈肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "pike-push-up", title: "屈体俯卧撑", durationSec: 6, aliases: ["屈体俯卧撑", "派克俯卧撑"], summary: "居家动作「屈体俯卧撑」自有 AI 生成示范，深色底目标肌群（肩、三头、上胸）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-squat", title: "弹力带深蹲", durationSec: 6, aliases: ["弹力带深蹲", "弹力带负重深蹲"], summary: "居家动作「弹力带深蹲」自有 AI 生成示范，深色底目标肌群（腿、臀、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-chest-press", title: "弹力带胸推", durationSec: 6, aliases: ["弹力带胸推", "弹力带推胸"], summary: "居家动作「弹力带胸推」自有 AI 生成示范，深色底目标肌群（胸、三头、肩前束）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-shoulder-press", title: "弹力带肩推", durationSec: 6, aliases: ["弹力带肩推", "弹力带推举"], summary: "居家动作「弹力带肩推」自有 AI 生成示范，深色底目标肌群（肩、三头、上胸）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-glute-bridge-abduction", title: "弹力带臀桥外展", durationSec: 6, aliases: ["弹力带臀桥外展", "弹力带臀桥开合"], summary: "居家动作「弹力带臀桥外展」自有 AI 生成示范，深色底目标肌群（臀、臀中肌、腘绳肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-triceps-pushdown", title: "弹力带三头下压", durationSec: 6, aliases: ["弹力带三头下压", "弹力带下压"], summary: "居家动作「弹力带三头下压」自有 AI 生成示范，深色底目标肌群（三头、前臂）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-shoulder-dislocate", title: "弹力带肩部拉伸", durationSec: 6, aliases: ["弹力带肩部拉伸", "弹力带绕肩", "弹力带转肩"], summary: "居家动作「弹力带肩部拉伸」自有 AI 生成示范，深色底目标肌群（拉伸、肩、胸）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-row", title: "弹力带划船", durationSec: 6, aliases: ["弹力带划船", "弹力带坐姿划船"], summary: "居家动作「弹力带划船」自有 AI 生成示范，深色底目标肌群（背、二头、肩后束）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-face-pull", title: "弹力带面拉", durationSec: 6, aliases: ["弹力带面拉", "弹力带脸拉"], summary: "居家动作「弹力带面拉」自有 AI 生成示范，深色底目标肌群（肩、上背、肩后束）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-lateral-walk", title: "弹力带侧向行走", durationSec: 6, aliases: ["弹力带侧向行走", "弹力带侧走", "怪兽步"], summary: "居家动作「弹力带侧向行走」自有 AI 生成示范，深色底目标肌群（臀、臀中肌、腿）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-lateral-raise", title: "弹力带侧平举", durationSec: 6, aliases: ["弹力带侧平举", "弹力带平举"], summary: "居家动作「弹力带侧平举」自有 AI 生成示范，深色底目标肌群（肩、斜方肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-biceps-curl", title: "弹力带二头弯举", durationSec: 6, aliases: ["弹力带二头弯举", "弹力带弯举"], summary: "居家动作「弹力带二头弯举」自有 AI 生成示范，深色底目标肌群（二头、前臂）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-swing", title: "壶铃摆荡", durationSec: 6, aliases: ["壶铃摆荡", "双手壶铃摆荡", "壶铃甩摆"], summary: "居家动作「壶铃摆荡」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌、核心、背）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-press", title: "壶铃推举", durationSec: 6, aliases: ["壶铃推举", "壶铃单臂推举"], summary: "居家动作「壶铃推举」自有 AI 生成示范，深色底目标肌群（肩、三头、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-farmer-carry", title: "壶铃农夫行走", durationSec: 6, aliases: ["壶铃农夫行走", "农夫走", "负重行走"], summary: "居家动作「壶铃农夫行走」自有 AI 生成示范，深色底目标肌群（核心、前臂、斜方肌、腿）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-sumo-deadlift", title: "壶铃相扑硬拉", durationSec: 6, aliases: ["壶铃相扑硬拉", "相扑硬拉"], summary: "居家动作「壶铃相扑硬拉」自有 AI 生成示范，深色底目标肌群（臀、腿、背、内收肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-single-arm-row", title: "壶铃单臂划船", durationSec: 6, aliases: ["壶铃单臂划船", "壶铃单手划船"], summary: "居家动作「壶铃单臂划船」自有 AI 生成示范，深色底目标肌群（背、二头、肩后束）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "turkish-get-up", title: "土耳其起立", durationSec: 8, aliases: ["土耳其起立", "TGU", "壶铃起立"], summary: "居家动作「土耳其起立」自有 AI 生成示范，深色底目标肌群（核心、肩、臀、腿）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "wall-push-up", title: "墙壁俯卧撑", durationSec: 6, aliases: ["墙壁俯卧撑", "扶墙俯卧撑"], summary: "居家动作「墙壁俯卧撑」自有 AI 生成示范，深色底目标肌群（胸、肩前束、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "knee-push-up", title: "跪姿俯卧撑", durationSec: 6, aliases: ["跪姿俯卧撑", "跪式俯卧撑"], summary: "居家动作「跪姿俯卧撑」自有 AI 生成示范，深色底目标肌群（胸、肩前束、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "assisted-squat", title: "扶物深蹲", durationSec: 6, aliases: ["扶物深蹲", "扶椅深蹲"], summary: "居家动作「扶物深蹲」自有 AI 生成示范，深色底目标肌群（股四头肌、臀）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "narrow-squat", title: "窄距深蹲", durationSec: 6, aliases: ["窄距深蹲", "窄站距深蹲"], summary: "居家动作「窄距深蹲」自有 AI 生成示范，深色底目标肌群（股四头肌、臀）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "assisted-pistol-squat", title: "辅助单腿深蹲", durationSec: 6, aliases: ["辅助单腿深蹲", "辅助手枪蹲"], summary: "居家动作「辅助单腿深蹲」自有 AI 生成示范，深色底目标肌群（股四头肌、臀）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "eccentric-pull-up", title: "离心引体向上", durationSec: 6, aliases: ["离心引体向上", "负向引体"], summary: "居家动作「离心引体向上」自有 AI 生成示范，深色底目标肌群（背阔肌、菱形肌、二头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "half-pull-up", title: "半程引体向上", durationSec: 6, aliases: ["半程引体向上"], summary: "居家动作「半程引体向上」自有 AI 生成示范，深色底目标肌群（背阔肌、菱形肌、二头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "close-grip-pull-up", title: "窄握引体向上", durationSec: 6, aliases: ["窄握引体向上", "窄距引体"], summary: "居家动作「窄握引体向上」自有 AI 生成示范，深色底目标肌群（背阔肌、二头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "band-assisted-pull-up", title: "弹力带助力引体", durationSec: 6, aliases: ["弹力带助力引体", "弹力带辅助引体向上"], summary: "居家动作「弹力带助力引体」自有 AI 生成示范，深色底目标肌群（背阔肌、菱形肌、二头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "lying-straight-leg-raise", title: "仰卧直腿举腿", durationSec: 6, aliases: ["仰卧直腿举腿", "仰卧举腿"], summary: "居家动作「仰卧直腿举腿」自有 AI 生成示范，深色底目标肌群（腹直肌、髂腰肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "hanging-knee-raise", title: "悬垂屈膝举腿", durationSec: 6, aliases: ["悬垂屈膝举腿", "悬垂提膝"], summary: "居家动作「悬垂屈膝举腿」自有 AI 生成示范，深色底目标肌群（腹肌、髂腰肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "toes-to-bar", title: "悬垂举腿触杆", durationSec: 6, aliases: ["悬垂举腿触杆", "脚尖触杠"], summary: "居家动作「悬垂举腿触杆」自有 AI 生成示范，深色底目标肌群（腹肌、腹斜肌、髂腰肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "single-leg-glute-bridge", title: "单腿臀桥", durationSec: 6, aliases: ["单腿臀桥"], summary: "居家动作「单腿臀桥」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "table-bridge", title: "桌式桥", durationSec: 6, aliases: ["桌式桥", "反向桌式"], summary: "居家动作「桌式桥」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌、肩后束、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "incline-bridge", title: "斜面全桥", durationSec: 6, aliases: ["斜面全桥", "斜面桥"], summary: "居家动作「斜面全桥」自有 AI 生成示范，深色底目标肌群（臀、竖脊肌、肩、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "full-bridge", title: "全桥", durationSec: 6, aliases: ["全桥", "轮式桥"], summary: "居家动作「全桥」自有 AI 生成示范，深色底目标肌群（臀、竖脊肌、肩、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "elevated-pike-push-up", title: "抬脚屈体俯卧撑", durationSec: 6, aliases: ["抬脚屈体俯卧撑", "垫脚屈体俯卧撑"], summary: "居家动作「抬脚屈体俯卧撑」自有 AI 生成示范，深色底目标肌群（肩、三头）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "wall-handstand-hold", title: "靠墙倒立支撑", durationSec: 6, aliases: ["靠墙倒立支撑", "靠墙倒立"], summary: "居家动作「靠墙倒立支撑」自有 AI 生成示范，深色底目标肌群（肩、三头、斜方肌、核心）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "wall-handstand-push-up", title: "靠墙倒立撑", durationSec: 6, aliases: ["靠墙倒立撑", "靠墙倒立俯卧撑"], summary: "居家动作「靠墙倒立撑」自有 AI 生成示范，深色底目标肌群（肩、三头、斜方肌）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-deadlift", title: "壶铃硬拉", durationSec: 6, aliases: ["壶铃硬拉", "壶铃直腿硬拉"], summary: "居家动作「壶铃硬拉」自有 AI 生成示范，深色底目标肌群（臀、腘绳肌、下背）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-windmill", title: "壶铃风车", durationSec: 8, aliases: ["壶铃风车", "风车式"], summary: "居家动作「壶铃风车」自有 AI 生成示范，深色底目标肌群（腹斜肌、核心、肩）橙色发光", badgeLabel: HOME_DEMO_BADGE },
  { slug: "kettlebell-clean", title: "壶铃高翻", durationSec: 6, aliases: ["壶铃高翻", "壶铃上搏", "壶铃翻铃"], summary: "居家动作「壶铃高翻」自有 AI 生成示范，深色底目标肌群（臀、背、前臂）橙色发光", badgeLabel: HOME_DEMO_BADGE }
];
