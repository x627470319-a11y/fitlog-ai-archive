export const EQUIPMENT_KINDS = {
  '自重':'bodyweight', '腿举机':'leg-press', '腿屈伸机':'leg-extension', '腿弯举机':'leg-curl',
  '胸推机':'chest-press', '蝴蝶机':'pec-deck', '辅助引体机':'assisted-pullup',
  '胸托划船机':'chest-row', 'T杠划船机':'tbar-row', '反向蝴蝶机':'rear-delt',
  '肩推机':'shoulder-press', '侧平举机':'lateral-raise', '哈克深蹲机':'hack-squat',
  '髋外展机':'hip-abduction', '髋内收机':'hip-adduction', '臀推机':'hip-thrust',
  '小腿机':'calf', '牧师弯举机':'preacher', '三头训练机':'triceps', '腹肌训练机':'ab',
  '罗马椅':'roman-chair', '椭圆机':'elliptical', '划船机':'rower', '动感单车':'bike',
  '爬楼机':'stairs', '滑雪机':'ski', '风阻单车':'air-bike'
} as const;
export type DetailedKind = typeof EQUIPMENT_KINDS[keyof typeof EQUIPMENT_KINDS];
// Newer library equipment that is structurally close to an existing model.
const ALIASES: Record<string, DetailedKind> = { 'GHD臀腿训练器':'roman-chair', '双杠/引体站':'bodyweight', '钟摆深蹲机':'hack-squat', '腰带深蹲机':'hack-squat' };
export function detailedKind(name: string): DetailedKind | undefined {
  return EQUIPMENT_KINDS[name as keyof typeof EQUIPMENT_KINDS] ?? ALIASES[name];
}
export const DETAILED_SIZES: Record<DetailedKind, {width:number;height:number;depth:number}> = {
  bodyweight:{width:2.4,height:2.3,depth:2.2},
  'leg-press':{width:1.5,height:1.65,depth:2.25}, 'leg-extension':{width:1.15,height:1.55,depth:1.55},
  'leg-curl':{width:1.15,height:1.5,depth:1.85}, 'chest-press':{width:1.55,height:1.85,depth:1.5},
  'pec-deck':{width:1.7,height:2.05,depth:1.4}, 'assisted-pullup':{width:1.45,height:2.4,depth:1.5},
  'chest-row':{width:1.3,height:1.6,depth:1.8}, 'tbar-row':{width:1.15,height:1.25,depth:2.1},
  'rear-delt':{width:1.85,height:2.05,depth:1.4}, 'shoulder-press':{width:1.6,height:2.05,depth:1.5},
  'lateral-raise':{width:1.45,height:1.65,depth:1.4}, 'hack-squat':{width:1.6,height:2.05,depth:2.2},
  'hip-abduction':{width:1.7,height:1.6,depth:1.6}, 'hip-adduction':{width:1.7,height:1.6,depth:1.6},
  'hip-thrust':{width:1.6,height:1.05,depth:1.8}, calf:{width:1.15,height:1.35,depth:1.4},
  preacher:{width:1.1,height:1.4,depth:1.4}, triceps:{width:1.2,height:1.6,depth:1.4},
  ab:{width:1.25,height:1.7,depth:1.5}, 'roman-chair':{width:0.85,height:1.05,depth:1.4},
  elliptical:{width:0.85,height:1.75,depth:1.95}, rower:{width:0.65,height:1.1,depth:2.35},
  bike:{width:0.65,height:1.3,depth:1.25}, stairs:{width:0.95,height:1.95,depth:1.65},
  ski:{width:0.9,height:2.2,depth:1.25}, 'air-bike':{width:0.75,height:1.35,depth:1.35}
};
