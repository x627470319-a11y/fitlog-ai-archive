export interface NfcBindingOption {
  id: string;
  label: string;
  stationId?: string;
  exerciseSlug: string;
  exerciseName: string;
  defaultWeightKg?: number;
  defaultReps?: number;
  defaultDurationMin?: number;
  queryPatch: Record<string, string>;
}

export interface NfcStickerSpec {
  code: string;
  key: string;
  icon: string;
  title: string;
  category: "力量器械" | "有氧 & 计划" | "营养补给";
  placement: string;
  triggerDesc: string;
  antiMetalTip: string;
  baseRoute: "/training/gym" | "/training" | "/food";
  defaultOptionId: string;
  options: NfcBindingOption[];
}

export const NFC_PROD_ORIGIN = "https://prompttomotion.com.cn/fitlog";
export const NFC_CUSTOM_BINDINGS_KEY = "fitlog:nfc:custom_bindings_v1";

export const NFC_STICKER_KIT: NfcStickerSpec[] = [
  {
    code: "#01",
    key: "bench_press",
    icon: "🏋️",
    title: "胸部主项 · 杠铃卧推架",
    category: "力量器械",
    placement: "卧推架主立柱外侧（视线齐平处，距地面约 1.3m）",
    triggerDesc: "直达 3D 场馆【卧推架】，自动打开顶部记组面板并预填上次卧推重量×次数",
    antiMetalTip: "内置铁氧体吸波层，可直接贴在卧推架方管金属表面",
    baseRoute: "/training/gym",
    defaultOptionId: "barbell-bench-press",
    options: [
      {
        id: "barbell-bench-press",
        label: "杠铃平板卧推（胸部主项）",
        stationId: "bench",
        exerciseSlug: "barbell-bench-press",
        exerciseName: "杠铃卧推",
        defaultWeightKg: 60,
        defaultReps: 10,
        queryPatch: { nfc: "bench_press", ex: "barbell-bench-press", auto: "1" }
      },
      {
        id: "incline-bench-press",
        label: "上斜杠铃卧推（上胸强化）",
        stationId: "bench",
        exerciseSlug: "incline-bench-press",
        exerciseName: "上斜杠铃卧推",
        defaultWeightKg: 50,
        defaultReps: 10,
        queryPatch: { nfc: "bench_press", ex: "incline-bench-press", auto: "1" }
      },
      {
        id: "dumbbell-bench-press",
        label: "平板哑铃卧推（胸大肌拉伸）",
        stationId: "bench",
        exerciseSlug: "dumbbell-bench-press",
        exerciseName: "哑铃卧推",
        defaultWeightKg: 24,
        defaultReps: 10,
        queryPatch: { nfc: "bench_press", ex: "dumbbell-bench-press", auto: "1" }
      }
    ]
  },
  {
    code: "#02",
    key: "lat_pulldown",
    icon: "🦅",
    title: "背部主项 · 高位下拉机",
    category: "力量器械",
    placement: "高位下拉机配重片护罩正前方（插销上方平坦区）",
    triggerDesc: "直达 3D 场馆【高位下拉机】，自动定位背部动作并填入上次配重与次数",
    antiMetalTip: "贴于金属护罩或亚克力面板均可稳定感应",
    baseRoute: "/training/gym",
    defaultOptionId: "lat-pulldown",
    options: [
      {
        id: "lat-pulldown",
        label: "宽握高位下拉（背阔肌宽度）",
        stationId: "lat",
        exerciseSlug: "lat-pulldown",
        exerciseName: "高位下拉",
        defaultWeightKg: 50,
        defaultReps: 12,
        queryPatch: { nfc: "lat_pulldown", ex: "lat-pulldown", auto: "1" }
      },
      {
        id: "seated-cable-row",
        label: "坐姿划船机（中背部厚度）",
        stationId: "row",
        exerciseSlug: "seated-cable-row",
        exerciseName: "坐姿划船",
        defaultWeightKg: 55,
        defaultReps: 12,
        queryPatch: { nfc: "lat_pulldown", ex: "seated-cable-row", auto: "1" }
      }
    ]
  },
  {
    code: "#03",
    key: "squat_rack",
    icon: "🦵",
    title: "下肢之王 · 深蹲架/史密斯",
    category: "力量器械",
    placement: "深蹲架 J 钩立柱外侧或史密斯机滑轨立柱中段",
    triggerDesc: "直达 3D 场馆【深蹲架/史密斯】，自动选中下肢复合主项并预填上次负重",
    antiMetalTip: "抗金属涂层耐汗防刮，避开杠铃杆碰撞区贴放",
    baseRoute: "/training/gym",
    defaultOptionId: "barbell-squat",
    options: [
      {
        id: "barbell-squat",
        label: "颈后杠铃深蹲（下肢力量之王）",
        stationId: "squat",
        exerciseSlug: "barbell-squat",
        exerciseName: "杠铃深蹲",
        defaultWeightKg: 80,
        defaultReps: 8,
        queryPatch: { nfc: "squat_rack", ex: "barbell-squat", auto: "1" }
      },
      {
        id: "smith-squat",
        label: "史密斯机深蹲（稳定轨迹下肢）",
        stationId: "smith",
        exerciseSlug: "smith-squat",
        exerciseName: "史密斯深蹲",
        defaultWeightKg: 70,
        defaultReps: 10,
        queryPatch: { nfc: "squat_rack", ex: "smith-squat", auto: "1" }
      },
      {
        id: "romanian-deadlift",
        label: "罗马尼亚硬拉（腘绳肌/臀部）",
        stationId: "squat",
        exerciseSlug: "romanian-deadlift",
        exerciseName: "罗马尼亚硬拉",
        defaultWeightKg: 75,
        defaultReps: 10,
        queryPatch: { nfc: "squat_rack", ex: "romanian-deadlift", auto: "1" }
      }
    ]
  },
  {
    code: "#04",
    key: "dumbbell_rack",
    icon: "💪",
    title: "肩部雕刻 · 哑铃区/推举椅",
    category: "力量器械",
    placement: "可调式推举椅靠背侧面金属框或哑铃架中段横梁",
    triggerDesc: "直达 3D 场馆【哑铃架】，自动定位肩部推举/侧平举并填入常用哑铃重量",
    antiMetalTip: "适合贴在哑铃架重量铭牌旁，拿取哑铃顺手碰一碰",
    baseRoute: "/training/gym",
    defaultOptionId: "dumbbell-shoulder-press",
    options: [
      {
        id: "dumbbell-shoulder-press",
        label: "坐姿哑铃推举（三角肌前中束）",
        stationId: "dumbbells",
        exerciseSlug: "dumbbell-shoulder-press",
        exerciseName: "哑铃推举",
        defaultWeightKg: 20,
        defaultReps: 10,
        queryPatch: { nfc: "dumbbell_rack", ex: "dumbbell-shoulder-press", auto: "1" }
      },
      {
        id: "dumbbell-lateral-raise",
        label: "哑铃侧平举（肩宽视觉打造）",
        stationId: "dumbbells",
        exerciseSlug: "dumbbell-lateral-raise",
        exerciseName: "哑铃侧平举",
        defaultWeightKg: 10,
        defaultReps: 15,
        queryPatch: { nfc: "dumbbell_rack", ex: "dumbbell-lateral-raise", auto: "1" }
      },
      {
        id: "dumbbell-curl",
        label: "哑铃交替弯举（肱二头肌）",
        stationId: "dumbbells",
        exerciseSlug: "dumbbell-curl",
        exerciseName: "哑铃弯举",
        defaultWeightKg: 12,
        defaultReps: 12,
        queryPatch: { nfc: "dumbbell_rack", ex: "dumbbell-curl", auto: "1" }
      }
    ]
  },
  {
    code: "#05",
    key: "leg_press",
    icon: "🔥",
    title: "臀腿轰炸 · 倒蹬机/哈克机",
    category: "力量器械",
    placement: "倒蹬机座椅扶手外侧或安全锁柄上方金属护板",
    triggerDesc: "直达 3D 场馆【腿举机】，坐上器械碰一碰即可记录大重量倒蹬组数",
    antiMetalTip: "坐姿伸手可及位置，组间休息无需翻找动作库",
    baseRoute: "/training/gym",
    defaultOptionId: "leg-press",
    options: [
      {
        id: "leg-press",
        label: "器械倒蹬 / 腿举（股四头/臀大肌）",
        stationId: "equipment:腿举机",
        exerciseSlug: "leg-press",
        exerciseName: "器械腿举",
        defaultWeightKg: 120,
        defaultReps: 12,
        queryPatch: { nfc: "leg_press", ex: "leg-press", auto: "1" }
      },
      {
        id: "pec-deck-fly",
        label: "蝴蝶机夹胸 / 反向飞鸟",
        stationId: "equipment:蝴蝶机",
        exerciseSlug: "pec-deck-fly",
        exerciseName: "蝴蝶机夹胸",
        defaultWeightKg: 45,
        defaultReps: 12,
        queryPatch: { nfc: "leg_press", ex: "pec-deck-fly", auto: "1" }
      }
    ]
  },
  {
    code: "#06",
    key: "cable_crossover",
    icon: "⚡",
    title: "万能雕刻 · 龙门架大飞鸟",
    category: "力量器械",
    placement: "龙门架滑轮立柱调节插销旁（约胸口高度）",
    triggerDesc: "直达 3D 场馆【龙门架】，支持绳索夹胸、三头下压、面拉一键记组",
    antiMetalTip: "贴在立柱外侧平面，不影响滑轮上下滑动",
    baseRoute: "/training/gym",
    defaultOptionId: "cable-crossover",
    options: [
      {
        id: "cable-crossover",
        label: "龙门架绳索夹胸（胸肌中缝雕刻）",
        stationId: "cable",
        exerciseSlug: "cable-crossover",
        exerciseName: "绳索夹胸",
        defaultWeightKg: 25,
        defaultReps: 12,
        queryPatch: { nfc: "cable_crossover", ex: "cable-crossover", auto: "1" }
      },
      {
        id: "tricep-pushdown",
        label: "绳索三头下压（手臂线条）",
        stationId: "cable",
        exerciseSlug: "tricep-pushdown",
        exerciseName: "绳索下压",
        defaultWeightKg: 25,
        defaultReps: 12,
        queryPatch: { nfc: "cable_crossover", ex: "tricep-pushdown", auto: "1" }
      },
      {
        id: "cable-face-pull",
        label: "绳索面拉（三角肌后束/体态）",
        stationId: "cable",
        exerciseSlug: "cable-face-pull",
        exerciseName: "绳索面拉",
        defaultWeightKg: 20,
        defaultReps: 15,
        queryPatch: { nfc: "cable_crossover", ex: "cable-face-pull", auto: "1" }
      }
    ]
  },
  {
    code: "#07",
    key: "cardio_treadmill",
    icon: "🏃",
    title: "有氧燃脂 · 跑步机/爬坡机",
    category: "有氧 & 计划",
    placement: "跑步机仪表盘手机托架右侧或心率扶手内侧",
    triggerDesc: "直达训练页并自动切换【有氧运动 · 坡度快走 30 分钟】，下机碰一碰秒存",
    antiMetalTip: "贴在手机支架旁，放上手机即可自动触发有氧打卡",
    baseRoute: "/training",
    defaultOptionId: "incline-walk",
    options: [
      {
        id: "incline-walk",
        label: "坡度快走（12 坡度 · 30 分钟燃脂）",
        exerciseSlug: "坡度快走",
        exerciseName: "坡度快走",
        defaultDurationMin: 30,
        queryPatch: { nfc: "cardio_treadmill", type: "有氧", ex: "坡度快走", auto: "1" }
      },
      {
        id: "treadmill-jog",
        label: "跑步机慢跑（有氧耐力 · 30 分钟）",
        exerciseSlug: "跑步机慢跑",
        exerciseName: "跑步机慢跑",
        defaultDurationMin: 30,
        queryPatch: { nfc: "cardio_treadmill", type: "有氧", ex: "跑步机慢跑", auto: "1" }
      },
      {
        id: "stationary-bike",
        label: "动感单车 / 椭圆机（30 分钟）",
        exerciseSlug: "动感单车",
        exerciseName: "动感单车",
        defaultDurationMin: 30,
        queryPatch: { nfc: "cardio_treadmill", type: "有氧", ex: "动感单车", auto: "1" }
      }
    ]
  },
  {
    code: "#08",
    key: "today_plan",
    icon: "📋",
    title: "今日计划 · 场馆跟练一键开练",
    category: "有氧 & 计划",
    placement: "健身包肩带卡扣、更衣室储物柜内侧或手机壳背面",
    triggerDesc: "进馆碰一碰直接打开【今日计划 · 紧凑列表跟练模式】并定位今日第 1 个未完成动作",
    antiMetalTip: "最推荐贴在随身健身包或水壶盖，到馆即开练",
    baseRoute: "/training/gym",
    defaultOptionId: "list-mode",
    options: [
      {
        id: "list-mode",
        label: "场馆紧凑列表跟练（老手省流模式）",
        exerciseSlug: "today-list",
        exerciseName: "今日计划列表跟练",
        queryPatch: { nfc: "today_plan", view: "list", auto: "1" }
      },
      {
        id: "3d-program-mode",
        label: "3D 场馆名师计划导引（高亮路线）",
        exerciseSlug: "today-3d",
        exerciseName: "3D 名师计划跟练",
        queryPatch: { nfc: "today_plan", view: "3d", mode: "program", auto: "1" }
      }
    ]
  },
  {
    code: "#09",
    key: "shaker_protein",
    icon: "🥤",
    title: "随身水杯 · 蛋白粉/补剂秒记",
    category: "营养补给",
    placement: "摇摇杯杯身侧面凹槽或蛋白粉桶盖顶部",
    triggerDesc: "练后喝完碰一碰水杯，自动往今日加餐添加【1 勺乳清蛋白粉 · 24g 蛋白质 / 120 kcal】",
    antiMetalTip: "防水 PET 封装耐冲洗，贴在不锈钢摇摇杯上同样灵敏",
    baseRoute: "/food",
    defaultOptionId: "whey_protein",
    options: [
      {
        id: "whey_protein",
        label: "乳清蛋白粉 1 勺（30g · 120 kcal · 蛋白 24g）",
        exerciseSlug: "whey_protein",
        exerciseName: "乳清蛋白粉（1勺）",
        queryPatch: { nfc: "shaker_protein", quick: "whey_protein", auto: "1" }
      },
      {
        id: "double_whey",
        label: "乳清蛋白粉 2 勺（60g · 240 kcal · 蛋白 48g）",
        exerciseSlug: "double_whey",
        exerciseName: "乳清蛋白粉（2勺）",
        queryPatch: { nfc: "shaker_protein", quick: "double_whey", auto: "1" }
      },
      {
        id: "creatine_bcaa",
        label: "蛋白粉 + 肌酸 5g 练后补剂组合",
        exerciseSlug: "creatine_bcaa",
        exerciseName: "乳清蛋白粉+一水肌酸",
        queryPatch: { nfc: "shaker_protein", quick: "creatine_bcaa", auto: "1" }
      }
    ]
  },
  {
    code: "#10",
    key: "kitchen_meal",
    icon: "📸",
    title: "厨房/餐桌 · 三餐拍照识别直达",
    category: "营养补给",
    placement: "家里餐桌边缘、冰箱门把手旁或工位桌面一角",
    triggerDesc: "开饭前手机碰一下桌面，直接唤醒【饮食拍照 AI 识别】，拍一张照自动算完热量与三大营养素",
    antiMetalTip: "贴在金属冰箱门或餐桌侧面，彻底告别手动打开 App 找入口",
    baseRoute: "/food",
    defaultOptionId: "camera",
    options: [
      {
        id: "camera",
        label: "AI 拍照识餐直达（自动聚焦拍照上传）",
        exerciseSlug: "camera",
        exerciseName: "三餐拍照 AI 识别",
        queryPatch: { nfc: "kitchen_meal", mode: "camera", auto: "1" }
      },
      {
        id: "text_quick",
        label: "一句话文字记餐直达（自动展开文字输入）",
        exerciseSlug: "text",
        exerciseName: "一句话 AI 记餐",
        queryPatch: { nfc: "kitchen_meal", mode: "text", auto: "1" }
      }
    ]
  }
];

export function resolveStickerOption(
  sticker: NfcStickerSpec,
  customBindings: Record<string, string>
): NfcBindingOption {
  const chosenId = customBindings[sticker.key] || sticker.defaultOptionId;
  return sticker.options.find((o) => o.id === chosenId) ?? sticker.options[0];
}

export function buildStickerRelativeUrl(
  sticker: NfcStickerSpec,
  customBindings: Record<string, string> = {}
): string {
  const opt = resolveStickerOption(sticker, customBindings);
  const sp = new URLSearchParams(opt.queryPatch);
  return `${sticker.baseRoute}?${sp.toString()}`;
}

export function buildStickerFullUrl(
  sticker: NfcStickerSpec,
  customBindings: Record<string, string> = {}
): string {
  return `${NFC_PROD_ORIGIN}${buildStickerRelativeUrl(sticker, customBindings)}`;
}

export function findNfcStickerByKey(nfcKey: string | null): NfcStickerSpec | undefined {
  if (!nfcKey) return undefined;
  return NFC_STICKER_KIT.find((s) => s.key === nfcKey);
}
