# USDA FoodData Central 扩展食物库

数据来源：USDA FoodData Central（SR Legacy 2018-04 + Foundation Foods 2026-04），CC0 1.0 公共领域。
产物：`src/lib/server/data/usdaFoods.json`（只提交这个精简文件，原始 CSV 不入库）。

## 重新生成

```bash
mkdir -p /tmp/usda && cd /tmp/usda
curl -LO https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
curl -LO https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-04-30.zip
unzip -q -d sr FoodData_Central_sr_legacy_food_csv_2018-04.zip
unzip -q -d ff FoodData_Central_foundation_food_csv_2026-04-30.zip
cd -
node scripts/foods/build-usda-foods.mjs --sr /tmp/usda/sr/<目录> --ff /tmp/usda/ff/<目录> --report /tmp/usda/report.txt
rm -rf /tmp/usda   # 用完删掉原始数据
```

## 规则文件 `usda-rules.txt`

每行：`USDA 描述正则 | 中文名 | 分类(主/肉/菜/果/油/饮/家) | 默认克重 | 别名 | 类型 | 排除正则 | 偏好正则`，第一条命中的规则生效。

- 类型：`veg`（生/水煮）、`veg2`（生/水煮/烤）、`meat`/`fish`（生/熟）、`grain`（生/熟）、`one`（只取一条最合适的）、`skip`（明确不要）。
- 名称里标「（美式）」的条目表示「现有食物的 USDA 版本」：如果基础名已在内置库里，就跳过（现有优先）。
- 与现有 575 条同名或同别名的直接跳过；别名撞现有名字的会被去掉。

## 入库规则（`src/lib/server/db.ts` → `seedUsdaFoods`）

- source = `usda_fdc`，source_ref = `fdc:<fdcId>`；每次启动幂等 upsert。
- 名称已存在且不是 usda_fdc（内置 / 自定义 / 管理员改过）→ 不动。
- usda_fdc 行只在 `admin_locked = 0 AND is_custom = 0` 且数值有变化时刷新。

## 食物图标（风格① 极简扁平）

- 生成：`python3 scripts/foods/build-food-icons.py` → `public/food-media/icons/<slug>.svg`（156 个，手写 96×96 SVG，2–3 平涂色）+ `src/lib/shared/foodIconRules.json`（关键词 / 分类兜底）。
- 匹配：`src/lib/shared/foodIcons.ts` → `resolveFoodIcon()`。先去掉括号注释，按「命中位置最靠后 → 关键词更长 → 分类更贴近」挑图标（中文中心词在后）；名称没命中时依次试别名、括号内注释，最后用分类兜底图标，不会出现空白。
- 开关：`FOOD_ICONS_ENABLED`（默认 `true`，所有食物统一显示图标）。改成 `false` 就恢复旧逻辑（库里的照片 → `/api/food-library/image` 插画）。旧照片文件没删，库里的 `image_url` 也没改，只是另外放在 `photo_url` 字段供后台编辑。
