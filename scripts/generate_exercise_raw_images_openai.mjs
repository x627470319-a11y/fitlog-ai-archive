#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "..");

loadLocalEnv([".env.local", ".env"]);

const OUT_DIR = path.join(ROOT, "tmp", "exercise-media-raw");
const API_URL = process.env.OPENAI_IMAGE_BASE_URL || "https://api.openai.com/v1/images/generations";
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
const SIZE = process.env.OPENAI_IMAGE_SIZE || "1536x1024";

function loadLocalEnv(files) {
  for (const file of files) {
    const filePath = path.join(ROOT, file);
    if (!existsSync(filePath)) continue;

    const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const equalIndex = trimmed.indexOf("=");
      if (equalIndex === -1) continue;

      const key = trimmed.slice(0, equalIndex).trim();
      let value = trimmed.slice(equalIndex + 1).trim();
      if (!key || process.env[key]) continue;

      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

const TARGETS = [
  {
    name: "器械胸推",
    filename: "machine-chest-press.png",
    hint: "seated chest press machine, start with handles near chest, finish with arms pressing forward, neutral wrists, back against pad"
  },
  {
    name: "上斜器械胸推",
    filename: "incline-machine-chest-press.png",
    hint: "incline chest press machine, handles travel upward and forward toward upper chest line, bench angled about 30 to 45 degrees"
  },
  {
    name: "蝴蝶机夹胸",
    filename: "pec-deck-fly.png",
    hint: "pec deck fly machine, seated athlete brings forearms or handles together in front of chest, elbows slightly bent"
  },
  {
    name: "辅助引体向上",
    filename: "assisted-pull-up.png",
    hint: "assisted pull-up machine with knee platform, athlete pulls body upward to bar, then lowers under control"
  },
  {
    name: "胸托划船机",
    filename: "chest-supported-row.png",
    hint: "chest-supported seated row machine, chest on pad, elbows pull backward, shoulder blades retract"
  },
  {
    name: "T杠划船机",
    filename: "t-bar-row-machine.png",
    hint: "T-bar row machine with chest support or landmine platform, athlete rows handle toward lower chest, back neutral"
  },
  {
    name: "反向蝴蝶机飞鸟",
    filename: "reverse-pec-deck.png",
    hint: "reverse pec deck rear delt fly machine, seated facing pad, arms open outward to sides, rear shoulders engaged"
  },
  {
    name: "器械肩推",
    filename: "machine-shoulder-press.png",
    hint: "seated shoulder press machine, handles start near shoulder height and press straight upward, back supported"
  },
  {
    name: "器械侧平举",
    filename: "machine-lateral-raise.png",
    hint: "lateral raise machine with elbow pads, upper arms lift outward to shoulder height, torso stable"
  },
  {
    name: "史密斯深蹲",
    filename: "smith-machine-squat.png",
    hint: "Smith machine squat, bar on upper back, athlete descends and stands, knees track with toes"
  },
  {
    name: "哈克深蹲",
    filename: "hack-squat.png",
    hint: "hack squat machine, back against angled pad, feet on platform, athlete lowers and presses sled upward"
  },
  {
    name: "髋外展机",
    filename: "hip-abduction-machine.png",
    hint: "seated hip abduction machine, knees push outward against pads, controlled return"
  },
  {
    name: "髋内收机",
    filename: "hip-adduction-machine.png",
    hint: "seated hip adduction machine, thighs squeeze inward against pads, controlled opening"
  },
  {
    name: "器械臀推",
    filename: "machine-hip-thrust.png",
    hint: "hip thrust machine, upper back supported, belt or pad across hips, athlete extends hips upward and squeezes glutes"
  },
  {
    name: "坐姿小腿提踵",
    filename: "seated-calf-raise.png",
    hint: "seated calf raise machine, knees under pads, heels lower then raise high on toes"
  },
  {
    name: "牧师凳弯举机",
    filename: "preacher-curl-machine.png",
    hint: "machine preacher curl, upper arms on angled pad, athlete curls handle upward, wrists neutral"
  },
  {
    name: "三头臂屈伸机",
    filename: "triceps-dip-machine.png",
    hint: "seated triceps dip machine, hands press handles downward beside hips, shoulders depressed"
  },
  {
    name: "辅助双杠臂屈伸",
    filename: "assisted-dip.png",
    hint: "assisted dip machine with knee platform and parallel bars, athlete bends elbows down then presses up"
  },
  {
    name: "腹肌卷腹机",
    filename: "ab-crunch-machine.png",
    hint: "seated abdominal crunch machine, athlete curls torso forward using abs, hips fixed"
  },
  {
    name: "罗马椅背伸",
    filename: "roman-chair-back-extension.png",
    hint: "roman chair back extension, hips on pad, athlete hinges down then extends to neutral spine"
  },
  {
    name: "爬楼机",
    filename: "stair-climber.png",
    hint: "stair climber cardio machine, athlete steps rhythmically, upright posture, hands lightly on rails"
  },
  {
    name: "风阻单车间歇",
    filename: "air-bike-interval.png",
    hint: "air bike assault bike, athlete pedals and pushes-pulls handles, interval cardio motion"
  },
  {
    name: "滑雪机",
    filename: "ski-erg.png",
    hint: "ski erg machine, athlete pulls two handles downward from overhead using lats and hips, controlled return"
  },
  {
    name: "雪橇推拉",
    filename: "sled-push-pull.png",
    hint: "weighted sled push and pull on gym turf, left: athlete leaning about 45 degrees pushing sled poles with arms extended, right: athlete pulling sled toward him with a rope hand over hand, low hips"
  },
  {
    name: "沙袋弓步走",
    filename: "sandbag-lunges.png",
    hint: "sandbag walking lunges, heavy fabric sandbag resting across upper back behind neck, left: tall standing start, right: deep lunge with back knee near floor, torso upright"
  },
  {
    name: "药球墙球",
    filename: "wall-ball.png",
    hint: "wall ball shot, athlete facing a plain wall with a high target ring (no markings), left: deep front squat holding medicine ball at chest, right: standing tall throwing ball upward to wall target, ball in air"
  },
  {
    name: "地雷架单臂推举",
    filename: "landmine-press.png",
    hint: "landmine single-arm press, barbell end anchored in a floor landmine pivot, athlete in staggered stance, left: bar end at front of shoulder, right: arm extended pressing bar up and forward diagonally"
  },
  {
    name: "腰带深蹲",
    filename: "belt-squat.png",
    hint: "belt squat machine, athlete standing on platform with a hip belt attached by chain to the machine lever below, hands lightly on front handles, left: standing tall, right: deep squat, torso upright"
  },
  {
    name: "钟摆深蹲",
    filename: "pendulum-squat.png",
    hint: "pendulum squat machine with shoulder pads on a swinging arm pivoting from the rear, athlete on angled foot platform, left: standing near top, right: deep squat with arm swung down along an arc"
  },
  {
    name: "双杠臂屈伸自重",
    filename: "bodyweight-dips-station.png",
    hint: "free-standing dip and pull-up power tower station, athlete on parallel dip bars, left: arms locked out supporting body, right: elbows bent lowered with upper arms near parallel, legs crossed behind"
  },
  {
    name: "GHD背伸",
    filename: "ghd-back-extension.png",
    hint: "glute ham developer GHD machine, ankles locked under foot rollers, hips on large pad, left: torso folded down toward floor, right: body horizontal in a straight line, arms crossed on chest"
  }
];

function parseArgs(argv) {
  const args = {
    only: [],
    limit: 0,
    overwrite: false,
    dryRun: false,
    delayMs: 1200,
    model: MODEL,
    size: SIZE
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--only") {
      while (argv[index + 1] && !argv[index + 1].startsWith("--")) {
        args.only.push(argv[index + 1]);
        index += 1;
      }
    } else if (arg === "--limit") {
      args.limit = Number(argv[index + 1] || 0);
      index += 1;
    } else if (arg === "--overwrite") {
      args.overwrite = true;
    } else if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (arg === "--delay-ms") {
      args.delayMs = Number(argv[index + 1] || 0);
      index += 1;
    } else if (arg === "--model") {
      args.model = argv[index + 1] || args.model;
      index += 1;
    } else if (arg === "--size") {
      args.size = argv[index + 1] || args.size;
      index += 1;
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    }
  }

  return args;
}

function printHelp() {
  console.log(`Usage:
  node scripts/generate_exercise_raw_images_openai.mjs [options]

Options:
  --only <name-or-file>...    Generate selected exercises only
  --limit <n>                 Generate the first n selected exercises
  --overwrite                 Replace existing raw files
  --dry-run                   Print planned prompts without calling the API
  --model <model>             Defaults to OPENAI_IMAGE_MODEL or gpt-image-1
  --size <size>               Defaults to OPENAI_IMAGE_SIZE or 1536x1024
  --delay-ms <ms>             Delay between API calls, default 1200

Examples:
  OPENAI_API_KEY=... npm run exercise:generate-images -- --only 器械胸推
  npm run exercise:generate-images -- --limit 3 --overwrite
`);
}

function getTargets(only, limit) {
  const selected = only.length
    ? TARGETS.filter((target) => only.includes(target.name) || only.includes(target.filename))
    : TARGETS;

  return limit > 0 ? selected.slice(0, limit) : selected;
}

function buildPrompt(target) {
  return [
    `Create an original no-text raw illustration for a fitness app exercise instruction card: ${target.name}.`,
    `Exercise mechanics: ${target.hint}.`,
    "Reference structure: Chinese gym education card with a numbered title area, target-muscle area, two movement positions, force trajectory arrows, safety-note area, and a small anatomy diagram. Only create the visual artwork and blank layout areas; do not generate any readable text.",
    "Visual style: clean premium fitness textbook poster, semi-realistic athletic male, warm natural skin tone, defined muscles, black sleeveless top, black shorts, white training shoes, accurate commercial gym machine, white background, light grey rounded card boundary, crisp but not cartoonish.",
    "Layout: landscape 16:9. Leave the top-left title strip blank. Leave a clear blank panel on the left for target-muscle information. Put a small target-muscle anatomy diagram near the left panel or lower-right corner. Put the main exercise action in the center and right, showing start and finish positions of the same athlete. Keep all instructional text zones empty.",
    "Motion: include red and green curved or dashed arrows showing the movement path. Arrows must not cover the face, hands, or main joint positions. Show the machine handles, pads, cables, rails, and weight stack in mechanically plausible positions.",
    "Quality requirements: correct hand placement, correct joint angles, stable posture, neutral wrists, shoulders not shrugged unless the exercise requires it, no impossible machine geometry, no floating handles, no distorted fingers, no duplicated limbs, no extra people, no brand logos, no watermarks.",
    "Strict text rules: absolutely no text, no letters, no numbers, no Chinese characters, no captions, no labels, no symbols that look like text."
  ].join("\n");
}

async function fileExists(filePath) {
  try {
    const fs = await import("node:fs/promises");
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateImage({ apiKey, model, size, prompt }) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      prompt,
      size,
      n: 1
    })
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`OpenAI Images API returned non-JSON response: ${text.slice(0, 500)}`);
  }

  if (!response.ok) {
    throw new Error(`OpenAI Images API ${response.status}: ${JSON.stringify(data).slice(0, 1000)}`);
  }

  const first = data?.data?.[0];
  if (first?.b64_json) {
    return Buffer.from(first.b64_json, "base64");
  }

  if (first?.url) {
    const imageResponse = await fetch(first.url);
    if (!imageResponse.ok) {
      throw new Error(`Image download ${imageResponse.status}: ${await imageResponse.text()}`);
    }
    return Buffer.from(await imageResponse.arrayBuffer());
  }

  throw new Error(`No image payload returned: ${JSON.stringify(data).slice(0, 1000)}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const targets = getTargets(args.only, args.limit);

  if (!targets.length) {
    throw new Error("No matching exercise targets.");
  }

  await mkdir(OUT_DIR, { recursive: true });

  if (!args.dryRun && !process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set. Set it locally before generating images.");
  }

  for (const target of targets) {
    const outPath = path.join(OUT_DIR, target.filename);
    const prompt = buildPrompt(target);

    if (!args.overwrite && await fileExists(outPath)) {
      console.log(`skip existing: ${target.name} -> ${path.relative(ROOT, outPath)}`);
      continue;
    }

    if (args.dryRun) {
      console.log(`\n# ${target.name} -> ${path.relative(ROOT, outPath)}\n${prompt}`);
      continue;
    }

    console.log(`generating: ${target.name} -> ${path.relative(ROOT, outPath)}`);
    const image = await generateImage({
      apiKey: process.env.OPENAI_API_KEY,
      model: args.model,
      size: args.size,
      prompt
    });
    await writeFile(outPath, image);
    console.log(`saved: ${path.relative(ROOT, outPath)}`);

    if (args.delayMs > 0) {
      await sleep(args.delayMs);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
