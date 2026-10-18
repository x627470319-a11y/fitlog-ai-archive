# 动作图生成规范

## 原则

- 优先使用 image2/GPT Image 生成原创图，不直接抓取 ACE Exercise Library 或其他站点图片放进项目，避免后续发布或商业化时产生版权风险。
- ACE Exercise Library 可以作为动作名称、动作路径和安全要点参考，但图片只建议跳转查看或人工参考，不建议下载后内置。
- 图片模型只生成“无文字底图”：人物、器械、动作方向箭头、肌肉示意。中文标题、目标肌肉、发力轨迹、注意要点由 `scripts/build_exercise_media_cards.py` 后期叠加，避免 AI 生成错字。
- 文件放在 `public/exercise-media/machines/`，文件名和下面清单一致。应用启动时会自动把存在的图片匹配到对应动作。
- 当前测试结果：`gemini-3.1-flash-image` 质量可用；`picsart-sana-sprint-v1` 虽然免费，但器械动作结构不稳定，不建议批量用于动作库。

## GPT 批量生图流程

当前推荐流程是：GPT 只生成“无文字底图”，本地脚本统一叠加中文标题、目标肌肉、发力轨迹、注意要点。

先在本机配置 OpenAI 图片 API Key，不要把 Key 写进代码：

```bash
export OPENAI_API_KEY="你的 OpenAI API Key"
```

如果要指定图片模型或尺寸：

```bash
export OPENAI_IMAGE_MODEL="gpt-image-1"
export OPENAI_IMAGE_SIZE="1536x1024"
```

先小批量试 1 张：

```bash
npm run exercise:generate-images -- --only 器械胸推 --overwrite
npm run exercise:build-cards -- --only machine-chest-press.png
```

确认风格满意后再批量生成：

```bash
npm run exercise:generate-images -- --overwrite
npm run exercise:build-cards
```

生成路径：

- GPT 原始底图：`tmp/exercise-media-raw/`
- 应用展示成品：`public/exercise-media/machines/`

## 通用提示词模板

```text
Use case: scientific-educational
Asset type: exercise library instruction card for a fitness app
Primary request: Create an original no-text raw illustration for “{动作名}”.
Style reference: Chinese gym education card with a numbered title area, target-muscle area, two movement positions, force trajectory arrows, safety-note area, and a small target muscle anatomy diagram.
Style/medium: clean premium fitness textbook poster, semi-realistic athletic male, warm natural skin tone, defined muscles, black sleeveless top, black shorts, white training shoes, accurate gym machine, white background, light grey rounded card boundary.
Composition/framing: landscape 16:9 card. Leave the top-left title strip blank. Leave a clear blank panel on the left for target-muscle information. Put the main exercise action in the center/right, showing start and finish positions of the same athlete. Put red and green curved/dashed arrows on the movement path, without covering face, hands, or key joints.
Text: no text, no letters, no numbers, no labels, no watermark.
Constraints: original artwork, no brand logos, no copied ACE Fitness imagery, no photographic source reuse, mechanically coherent equipment, correct hand placement, no floating handles, no duplicated limbs.
Avoid: distorted hands, impossible machine geometry, extra people, English text, Chinese text, copyrighted logos, cluttered background.
```

生成底图后运行：

```bash
python3 scripts/build_exercise_media_cards.py --only <filename.png>
```

## 新增器械动作清单

| 动作 | 保存文件 | 目标肌肉 | 发力轨迹 | 注意要点 |
| --- | --- | --- | --- | --- |
| 器械胸推 | `machine-chest-press.png` | 胸大肌、三头肌、肩前束 | 向前推起，控制还原 | 肩胛后收，背部贴垫，不要耸肩 |
| 上斜器械胸推 | `incline-machine-chest-press.png` | 上胸、三头肌、肩前束 | 沿斜上方推起，慢速下放 | 座椅对准上胸，避免腰部反弓 |
| 蝴蝶机夹胸 | `pec-deck-fly.png` | 胸大肌中缝、胸肌内侧 | 双臂向胸前合拢，控制打开 | 肘部微屈固定，不要身体离垫 |
| 辅助引体向上 | `assisted-pull-up.png` | 背阔肌、二头肌、核心 | 身体向上拉起，控制下放 | 先沉肩再拉，逐步减少辅助重量 |
| 胸托划船机 | `chest-supported-row.png` | 中背、背阔肌、肩后束 | 肘部向后拉，肩胛夹紧 | 胸部贴垫，不要用腰甩动 |
| T杠划船机 | `t-bar-row-machine.png` | 背阔肌、中背、竖脊肌 | 把手拉向下胸或腹部 | 背部中立，避免圆背借力 |
| 反向蝴蝶机飞鸟 | `reverse-pec-deck.png` | 肩后束、上背 | 双臂向两侧打开，控制回收 | 不耸肩，重量不宜过大 |
| 器械肩推 | `machine-shoulder-press.png` | 三角肌、三头肌 | 向上推起，控制下放 | 背部贴垫，肘部不要过度向后 |
| 器械侧平举 | `machine-lateral-raise.png` | 三角肌中束 | 上臂向外抬到肩高附近 | 不耸肩，不借身体晃动 |
| 史密斯深蹲 | `smith-machine-squat.png` | 股四头肌、臀、核心 | 垂直下蹲，再站起 | 膝盖跟脚尖同向，先设安全限位 |
| 哈克深蹲 | `hack-squat.png` | 股四头肌、臀 | 沿机器轨道下放和推起 | 脚跟踩实，避免膝盖内扣 |
| 髋外展机 | `hip-abduction-machine.png` | 臀中肌、臀小肌 | 双腿向外打开，控制回收 | 顶端停顿，不要身体晃动 |
| 髋内收机 | `hip-adduction-machine.png` | 大腿内侧、内收肌 | 双腿向内夹合，控制打开 | 动作慢，避免拉伸过猛 |
| 器械臀推 | `machine-hip-thrust.png` | 臀大肌、腿后侧 | 髋部向上伸展，控制下放 | 顶端夹臀，不要腰部代偿 |
| 坐姿小腿提踵 | `seated-calf-raise.png` | 小腿 | 脚跟下放拉伸，踮脚顶起 | 全程控制，避免弹震借力 |
| 牧师凳弯举机 | `preacher-curl-machine.png` | 肱二头肌、前臂 | 弯举到收缩位，慢速下放 | 上臂贴垫，手腕保持中立 |
| 三头臂屈伸机 | `triceps-dip-machine.png` | 肱三头肌、胸、肩前束 | 向下压把手，控制回程 | 不耸肩，肘部轨迹稳定 |
| 辅助双杠臂屈伸 | `assisted-dip.png` | 肱三头肌、胸、肩前束 | 屈肘下放，再推起 | 下放不过深，肩不适时停止 |
| 腹肌卷腹机 | `ab-crunch-machine.png` | 腹直肌 | 腹部发力卷起躯干，慢速还原 | 不用手臂硬拉，腰部不舒服就减重 |
| 罗马椅背伸 | `roman-chair-back-extension.png` | 竖脊肌、臀、腿后侧 | 髋部折叠下放，再伸髋起身 | 保持背部中立，不要过度反弓 |
| 爬楼机 | `stair-climber.png` | 臀腿、心肺 | 稳定踩踏台阶，逐步降速 | 不把身体压在扶手上 |
| 风阻单车间歇 | `air-bike-interval.png` | 全身、心肺 | 手脚同步冲刺，再低强度恢复 | 先热身，冲刺时间不要过长 |
| 滑雪机 | `ski-erg.png` | 背、核心、三头、心肺 | 手柄向下拉，控制回到头顶 | 髋部参与，不要只用手臂拉 |
| 雪橇推拉 | `sled-push-pull.png` | 腿、臀、核心、心肺 | 身体前倾向前推，转身握绳拉回 | 低重心小步蹬地，背部保持中立 |
| 沙袋弓步走 | `sandbag-lunges.png` | 股四头肌、臀大肌、核心 | 向前迈步下蹲，前脚蹬地站起 | 沙袋放肩后，膝盖跟脚尖同向 |
| 药球墙球 | `wall-ball.png` | 股四头肌、臀、三角肌、心肺 | 下蹲后起身，把球推向墙上目标 | 蹲到位再起，接球后顺势下蹲 |
| 地雷架单臂推举 | `landmine-press.png` | 三角肌前束、上胸、三头肌 | 沿斜上方推出，控制下放 | 核心收紧，不要腰部后仰 |
| 腰带深蹲 | `belt-squat.png` | 股四头肌、臀大肌、内收肌 | 垂直下蹲，再站起 | 膝盖跟脚尖同向，腰带固定在髋部 |
| 钟摆深蹲 | `pendulum-squat.png` | 股四头肌、臀大肌 | 沿弧形轨迹下蹲，再推起 | 背部贴垫，膝盖不要内扣 |
| 双杠臂屈伸自重 | `bodyweight-dips-station.png` | 肱三头肌、胸大肌、肩前束 | 屈肘下放，再推起 | 沉肩不耸肩，下放不过深 |
| GHD背伸 | `ghd-back-extension.png` | 竖脊肌、臀大肌、腿后侧 | 髋部折叠下放，再伸髋起身 | 背部中立，起身到水平即可 |
