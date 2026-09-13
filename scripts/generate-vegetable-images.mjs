#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const outputDir = path.join(process.cwd(), "public", "food-media", "vegetables");

const vegetables = [
  ["佛手瓜", "chayote", "gourd", ["#91c86c", "#5fa640", "#dcefc5"]],
  ["冬笋", "winter-bamboo-shoot", "bamboo", ["#d2b078", "#9a7a42", "#f4e4b8"]],
  ["发菜", "fat-choy", "seaweed", ["#202423", "#4f5a54", "#9aa39a"]],
  ["口蘑", "button-mushroom", "mushroom", ["#f1ead9", "#c8b890", "#ffffff"]],
  ["圆白菜", "cabbage", "cabbage", ["#9fd27d", "#5eaa4a", "#dff1cf"]],
  ["平菇", "oyster-mushroom", "mushroom", ["#d7d2c4", "#9d9787", "#f3f0e8"]],
  ["彩虹胡萝卜", "rainbow-carrot", "roots", ["#ec6a35", "#7d3f98", "#f2c94c"]],
  ["樱桃萝卜", "cherry-radish", "radish", ["#e65364", "#a73346", "#ffffff"]],
  ["水芹", "water-celery", "leafy", ["#69bd59", "#2f8d44", "#d9f2c9"]],
  ["水芹菜", "water-celery-stalks", "stalk", ["#75bd5f", "#3f8c3f", "#dff4c8"]],
  ["油菜", "rapeseed-greens", "leafy", ["#72bd48", "#2c873b", "#d2efb7"]],
  ["牛蒡", "burdock-root", "root", ["#a9825c", "#6c4b32", "#e6d1bd"]],
  ["玉米笋", "baby-corn", "corn", ["#f4d66a", "#d9a632", "#fff0b2"]],
  ["球生菜", "iceberg-lettuce", "cabbage", ["#bfe68e", "#7cbf59", "#eff9dc"]],
  ["瓠瓜", "bottle-gourd", "gourd", ["#a7d17a", "#669c45", "#e1f0c8"]],
  ["甜菜根", "beetroot", "root", ["#8f244f", "#5b1630", "#f2aac8"]],
  ["甜豆", "snow-peas", "beans", ["#75bf4b", "#3e8f39", "#d7f1bd"]],
  ["白萝卜", "daikon", "radish", ["#f5f1df", "#79b85f", "#ffffff"]],
  ["百合", "lily-bulb", "bulb", ["#f4ead5", "#d7b984", "#fff8ec"]],
  ["竹笋", "bamboo-shoot", "bamboo", ["#d6b679", "#96763d", "#f6e7bf"]],
  ["紫甘蓝", "red-cabbage", "cabbage", ["#8d4aae", "#5b2a7e", "#d8b0ea"]],
  ["红菜头", "red-beet", "root", ["#b72b52", "#781a36", "#f0a3b8"]],
  ["绿豆芽", "mung-bean-sprouts", "sprout", ["#e9efd2", "#71b85a", "#ffffff"]],
  ["罗马生菜", "romaine-lettuce", "leafy", ["#76bd4e", "#2f8d40", "#d9f0b9"]],
  ["羽衣甘蓝", "kale", "leafy", ["#3f9d50", "#1f6735", "#b5e59a"]],
  ["芋苗", "taro-stems", "stalk", ["#67a85c", "#7d477e", "#d3e8c8"]],
  ["芝麻菜", "arugula", "leafy", ["#4fae55", "#23763a", "#c6edac"]],
  ["芥兰", "chinese-kale", "leafy", ["#54a64b", "#246b38", "#bfe6a0"]],
  ["芥菜", "mustard-greens", "leafy", ["#76aa3c", "#416f2b", "#d7eaae"]],
  ["芥蓝", "gai-lan", "leafy", ["#4fa24b", "#255f38", "#bfe8a5"]],
  ["苋菜", "amaranth-greens", "leafy", ["#7fbf54", "#87345d", "#dbefc2"]],
  ["茭白", "water-bamboo", "stalk", ["#e9e0b4", "#88a65d", "#fff6d2"]],
  ["茴香菜", "fennel-greens", "leafy", ["#82bd52", "#3f8d37", "#dff1c8"]],
  ["茶树菇", "tea-tree-mushroom", "mushroom", ["#b88752", "#67432b", "#e5c79d"]],
  ["茼蒿", "crown-daisy", "leafy", ["#60ad4e", "#2c7f3d", "#caeaa5"]],
  ["荷兰豆", "snap-peas", "beans", ["#76bf4e", "#348a3b", "#ddf3bd"]],
  ["菊苣", "chicory", "leafy", ["#96c85e", "#4d8a36", "#edf3c8"]],
  ["菜心", "choy-sum", "leafy", ["#68af42", "#2d7533", "#d4ebb1"]],
  ["蒜苗", "garlic-sprouts", "stalk", ["#8bc760", "#3b913f", "#e2f2c5"]],
  ["蒜薹", "garlic-scapes", "stalk", ["#8fc66a", "#478e44", "#e4f0ca"]],
  ["蚕豆", "fava-beans", "beans", ["#89bf5a", "#507f36", "#e2f1bf"]],
  ["裙带菜", "wakame", "seaweed", ["#375c45", "#1f3f31", "#94b596"]],
  ["西洋菜", "watercress", "leafy", ["#55aa52", "#237445", "#d1efb5"]],
  ["西芹", "western-celery", "stalk", ["#92c96a", "#4a9741", "#e4f2c7"]],
  ["豆苗", "pea-shoots", "sprout", ["#76bb57", "#2f8c40", "#dff1bd"]],
  ["豇豆", "yardlong-beans", "beans", ["#70ad47", "#2d7134", "#d7ecb3"]],
  ["银耳", "snow-fungus", "fungus", ["#efe9dc", "#cbbf9f", "#fffdf5"]],
  ["青萝卜", "green-radish", "radish", ["#cde5a4", "#6fa852", "#f7f7e6"]],
  ["韭菜", "garlic-chives", "stalk", ["#5ca63e", "#2e7130", "#cbe8a6"]],
  ["魔芋", "konjac", "bulb", ["#d1b59c", "#8f6d55", "#ede0d2"]],
  ["魔芋丝", "konjac-noodles", "noodles", ["#e7dfd0", "#b8a88e", "#fff9ee"]],
  ["黄豆芽", "soybean-sprouts", "sprout", ["#eadfaf", "#6fb656", "#fff7da"]]
];

fs.mkdirSync(outputDir, { recursive: true });

function leaf(x, y, w, h, rotate, fill, stroke = "#236f37") {
  return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}" stroke="${stroke}" stroke-width="4" transform="rotate(${rotate} ${x} ${y})"/>
  <path d="M ${x - w * 0.7} ${y + h * 0.2} C ${x - w * 0.1} ${y - h * 0.1}, ${x + w * 0.4} ${y - h * 0.2}, ${x + w * 0.8} ${y - h * 0.45}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="4" stroke-linecap="round" transform="rotate(${rotate} ${x} ${y})"/>`;
}

function baseScene(_name, body) {
  return `<svg width="960" height="540" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#22402a" flood-opacity=".18"/>
      </filter>
      <radialGradient id="plate" cx="50%" cy="48%" r="62%">
        <stop offset="0%" stop-color="#fffaf2"/>
        <stop offset="100%" stop-color="#f4eadb"/>
      </radialGradient>
    </defs>
    <rect width="960" height="540" fill="#fbf5eb"/>
    <ellipse cx="480" cy="430" rx="310" ry="52" fill="#eadfce" opacity=".45"/>
    <g filter="url(#shadow)">${body}</g>
  </svg>`;
}

function renderLeafy(name, colors) {
  const [main, dark, light] = colors;
  let leaves = "";
  const coords = [
    [360, 300, 78, 34, -42], [420, 245, 90, 38, -28], [500, 230, 96, 40, 12],
    [580, 265, 84, 36, 38], [610, 330, 80, 34, 60], [500, 342, 100, 42, 8],
    [405, 345, 92, 38, -22], [480, 290, 102, 42, 0]
  ];
  coords.forEach((item, index) => {
    leaves += leaf(...item, index % 2 ? main : light, dark);
  });
  return baseScene(name, `<path d="M480 365 C470 325 472 280 486 230" stroke="${dark}" stroke-width="18" stroke-linecap="round" fill="none"/>${leaves}`);
}

function renderCabbage(name, colors) {
  const [main, dark, light] = colors;
  let parts = "";
  [
    [480, 300, 185, 128, 0, light], [410, 310, 140, 112, -22, main], [550, 310, 140, 112, 22, main],
    [480, 292, 124, 104, 0, "#f5f6cf"], [480, 292, 82, 78, 0, light]
  ].forEach(([x, y, w, h, r, fill]) => {
    parts += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}" stroke="${dark}" stroke-width="5" transform="rotate(${r} ${x} ${y})"/>`;
  });
  parts += `<path d="M365 302 C430 260 520 260 595 305 M392 350 C455 318 525 320 570 352" stroke="rgba(255,255,255,.5)" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  return baseScene(name, parts);
}

function renderRoot(name, colors) {
  const [main, dark, light] = colors;
  const roots = [360, 450, 540].map((x, i) => {
    const rotate = [-18, 4, 18][i];
    return `<g transform="rotate(${rotate} ${x} 315)">
      <path d="M${x - 36} 250 C${x - 68} 330 ${x - 38} 410 ${x + 5} 440 C${x + 48} 398 ${x + 63} 312 ${x + 36} 250 Z" fill="${i === 1 ? main : light}" stroke="${dark}" stroke-width="5"/>
      ${leaf(x - 18, 226, 48, 20, -45, "#6fba55", "#2d7334")}
      ${leaf(x + 20, 226, 48, 20, 42, "#83c766", "#2d7334")}
    </g>`;
  }).join("");
  return baseScene(name, roots);
}

function renderRadish(name, colors) {
  const [main, dark, light] = colors;
  return baseScene(name, `
    ${leaf(430, 205, 80, 28, -36, "#74bd58", "#2d7334")}
    ${leaf(500, 194, 88, 30, 6, "#82c767", "#2d7334")}
    ${leaf(560, 205, 76, 27, 40, "#63ad4d", "#2d7334")}
    <path d="M390 245 C382 330 424 407 502 426 C585 378 610 300 572 242 C530 220 440 220 390 245Z" fill="${main}" stroke="${dark}" stroke-width="6"/>
    <path d="M455 264 C475 326 505 370 552 398" stroke="${light}" stroke-width="8" stroke-linecap="round" opacity=".55"/>
  `);
}

function renderMushroom(name, colors) {
  const [main, dark, light] = colors;
  const caps = [390, 485, 580].map((x, i) => `<g>
    <path d="M${x - 85} 284 C${x - 60} 210 ${x + 58} 208 ${x + 84} 284 Z" fill="${i === 1 ? main : light}" stroke="${dark}" stroke-width="5"/>
    <path d="M${x - 35} 282 C${x - 42} 338 ${x - 30} 392 ${x + 28} 392 C${x + 42} 340 ${x + 36} 305 ${x + 24} 282 Z" fill="#f8f0dd" stroke="${dark}" stroke-width="5"/>
    <path d="M${x - 50} 292 C${x - 18} 306 ${x + 18} 306 ${x + 52} 292" stroke="rgba(255,255,255,.6)" stroke-width="6" fill="none"/>
  </g>`).join("");
  return baseScene(name, caps);
}

function renderSprout(name, colors) {
  const [main, dark, light] = colors;
  let sprouts = "";
  for (let i = 0; i < 12; i += 1) {
    const x = 300 + i * 32;
    const h = 90 + (i % 4) * 16;
    sprouts += `<path d="M${x} 390 C${x - 12} ${340 - h * 0.12} ${x + 18} ${315 - h * 0.18} ${x + 6} ${390 - h}" stroke="${i % 2 ? "#d9dfbd" : "#f2ebc4"}" stroke-width="10" stroke-linecap="round" fill="none"/>
      <circle cx="${x + 8}" cy="${390 - h}" r="15" fill="${i % 2 ? main : light}" stroke="${dark}" stroke-width="4"/>`;
  }
  return baseScene(name, sprouts);
}

function renderStalk(name, colors) {
  const [main, dark, light] = colors;
  let stalks = "";
  for (let i = 0; i < 8; i += 1) {
    const x = 360 + i * 34;
    const top = 220 + (i % 3) * 18;
    stalks += `<path d="M${x} 410 C${x - 18} 345 ${x - 10} 280 ${x + 5} ${top}" stroke="${i % 2 ? main : light}" stroke-width="22" stroke-linecap="round" fill="none"/>
      ${leaf(x + 10, top - 12, 52, 22, i % 2 ? 32 : -28, main, dark)}`;
  }
  return baseScene(name, stalks);
}

function renderBeans(name, colors) {
  const [main, dark, light] = colors;
  const pods = [
    [480, 296, 190, 34, -18], [455, 344, 220, 34, 10], [515, 246, 180, 32, 22]
  ].map(([x, y, w, h, r], i) => `<g transform="rotate(${r} ${x} ${y})">
      <rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${i === 1 ? main : light}" stroke="${dark}" stroke-width="5"/>
      <circle cx="${x - 55}" cy="${y}" r="10" fill="#e7f3bf"/><circle cx="${x}" cy="${y}" r="10" fill="#e7f3bf"/><circle cx="${x + 55}" cy="${y}" r="10" fill="#e7f3bf"/>
    </g>`).join("");
  return baseScene(name, pods);
}

function renderBamboo(name, colors) {
  const [main, dark, light] = colors;
  const shoots = [405, 490, 575].map((x, i) => `<path d="M${x - 44} 405 C${x - 34} 330 ${x - 20} 265 ${x + 18} 210 C${x + 55} 285 ${x + 48} 352 ${x + 30} 412 Z" fill="${i === 1 ? main : light}" stroke="${dark}" stroke-width="5"/>
    <path d="M${x - 25} 315 L${x + 35} 290 M${x - 35} 358 L${x + 34} 336" stroke="rgba(255,255,255,.55)" stroke-width="6" stroke-linecap="round"/>`).join("");
  return baseScene(name, shoots);
}

function renderSeaweed(name, colors) {
  const [main, dark, light] = colors;
  let ribbons = "";
  for (let i = 0; i < 6; i += 1) {
    const x = 350 + i * 52;
    ribbons += `<path d="M${x} 400 C${x - 44} 350 ${x + 35} 310 ${x - 8} 260 C${x - 46} 216 ${x + 36} 190 ${x} 150" stroke="${i % 2 ? main : light}" stroke-width="28" stroke-linecap="round" fill="none"/>
      <path d="M${x + 6} 390 C${x - 20} 330 ${x + 30} 285 ${x + 4} 235" stroke="${dark}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".45"/>`;
  }
  return baseScene(name, ribbons);
}

function renderBulb(name, colors) {
  const [main, dark, light] = colors;
  return baseScene(name, `
    <ellipse cx="470" cy="320" rx="150" ry="105" fill="${main}" stroke="${dark}" stroke-width="6"/>
    <ellipse cx="515" cy="300" rx="70" ry="56" fill="${light}" opacity=".75"/>
    <path d="M350 330 C425 292 515 292 610 332 M390 375 C450 350 520 350 570 374" stroke="rgba(255,255,255,.5)" stroke-width="7" fill="none" stroke-linecap="round"/>
  `);
}

function renderCorn(name, colors) {
  const [main, dark, light] = colors;
  let kernels = "";
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      kernels += `<ellipse cx="${405 + col * 25 + row * 10}" cy="${250 + row * 27}" rx="12" ry="14" fill="${col % 2 ? main : light}" stroke="${dark}" stroke-width="2"/>`;
    }
  }
  return baseScene(name, `${leaf(390, 330, 130, 30, -25, "#8bbb4f", "#537a37")}${leaf(585, 330, 130, 30, 25, "#8bbb4f", "#537a37")}<g>${kernels}</g>`);
}

function renderNoodles(name, colors) {
  const [main, dark, light] = colors;
  let lines = "";
  for (let i = 0; i < 10; i += 1) {
    const y = 240 + i * 18;
    lines += `<path d="M330 ${y} C400 ${y - 28} 470 ${y + 32} 545 ${y} C585 ${y - 18} 620 ${y - 8} 645 ${y + 18}" fill="none" stroke="${i % 2 ? main : light}" stroke-width="13" stroke-linecap="round"/>`;
  }
  return baseScene(name, `<ellipse cx="490" cy="346" rx="230" ry="76" fill="#f2e8d9" stroke="${dark}" stroke-width="5" opacity=".75"/>${lines}`);
}

function renderGourd(name, colors) {
  const [main, dark, light] = colors;
  return baseScene(name, `
    <path d="M395 260 C420 190 530 188 565 250 C632 276 625 383 548 418 C470 454 368 412 350 338 C340 300 360 275 395 260Z" fill="${main}" stroke="${dark}" stroke-width="6"/>
    <ellipse cx="500" cy="300" rx="78" ry="55" fill="${light}" opacity=".62"/>
    ${leaf(465, 220, 72, 25, -25, "#75b954", "#2d7334")}
  `);
}

function renderFungus(name, colors) {
  const [main, dark, light] = colors;
  let lobes = "";
  [[430, 292, 90, 65], [500, 260, 105, 75], [575, 300, 86, 62], [470, 350, 118, 72], [555, 370, 96, 58]].forEach(([x, y, w, h], i) => {
    lobes += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${i % 2 ? main : light}" stroke="${dark}" stroke-width="5"/>`;
  });
  return baseScene(name, lobes);
}

const renderers = {
  leafy: renderLeafy,
  cabbage: renderCabbage,
  root: renderRoot,
  roots: renderRoot,
  radish: renderRadish,
  mushroom: renderMushroom,
  sprout: renderSprout,
  stalk: renderStalk,
  beans: renderBeans,
  bamboo: renderBamboo,
  seaweed: renderSeaweed,
  bulb: renderBulb,
  corn: renderCorn,
  noodles: renderNoodles,
  gourd: renderGourd,
  fungus: renderFungus
};

for (const [name, slug, kind, colors] of vegetables) {
  const svg = (renderers[kind] || renderLeafy)(name, colors);
  const filePath = path.join(outputDir, `${slug}.webp`);
  await sharp(Buffer.from(svg)).webp({ quality: 90 }).toFile(filePath);
  console.log(`${name}\t/food-media/vegetables/${slug}.webp`);
}
