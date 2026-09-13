import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const palette = {
  green: {
    bg1: "#e9f8ef",
    bg2: "#c8efd9",
    accent: "#18b875",
    text: "#0f3d2c"
  },
  yellow: {
    bg1: "#fff4df",
    bg2: "#ffe0ae",
    accent: "#f28b3c",
    text: "#4b3216"
  },
  red: {
    bg1: "#fff0ec",
    bg2: "#ffd2c8",
    accent: "#d94a3a",
    text: "#4a1f19"
  }
};

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const name = cleanText(params.get("name") || "食物", 14);
  const category = cleanText(params.get("category") || "食物", 10);
  const level = normalizeLevel(params.get("level"));
  const colors = palette[level];
  const icon = iconFor(category, name);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420" role="img" aria-label="${escapeXml(name)}">
  <defs>
    <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0%" stop-color="${colors.bg1}"/>
      <stop offset="100%" stop-color="${colors.bg2}"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="15" flood-color="#0a1712" flood-opacity="0.16"/>
    </filter>
  </defs>
  <rect width="640" height="420" rx="42" fill="url(#bg)"/>
  <circle cx="510" cy="78" r="96" fill="#fff" opacity="0.34"/>
  <circle cx="94" cy="350" r="122" fill="#fff" opacity="0.26"/>
  <g filter="url(#shadow)">
    <ellipse cx="320" cy="250" rx="184" ry="54" fill="#fff" opacity="0.94"/>
    <ellipse cx="320" cy="238" rx="145" ry="36" fill="${colors.accent}" opacity="0.16"/>
    <text x="320" y="232" text-anchor="middle" dominant-baseline="middle" font-size="94">${icon}</text>
  </g>
  <rect x="40" y="38" width="118" height="36" rx="18" fill="#fff" opacity="0.82"/>
  <text x="99" y="62" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif" font-size="18" font-weight="800" fill="${colors.text}">${escapeXml(category)}</text>
  <text x="320" y="338" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif" font-size="42" font-weight="900" fill="${colors.text}">${escapeXml(name)}</text>
  <path d="M492 316c38-14 72-8 96 18" fill="none" stroke="${colors.accent}" stroke-width="13" stroke-linecap="round" opacity="0.58"/>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=604800, stale-while-revalidate=604800"
    }
  });
}

function normalizeLevel(level: string | null): keyof typeof palette {
  if (level === "green" || level === "red") return level;
  return "yellow";
}

function cleanText(value: string, maxLength: number) {
  return value.trim().replace(/\s+/g, "").slice(0, maxLength) || "食物";
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function iconFor(category: string, name: string) {
  if (name.includes("咖啡")) return "☕";
  if (name.includes("奶茶") || name.includes("豆浆") || name.includes("牛奶") || name.includes("可乐") || name.includes("汁")) return "🥤";
  if (name.includes("鱼") || name.includes("虾") || name.includes("蟹")) return "🐟";
  if (name.includes("鸡") || name.includes("牛") || name.includes("猪") || name.includes("羊")) return "🍖";
  if (name.includes("饭") || name.includes("粥")) return "🍚";
  if (name.includes("面") || name.includes("粉")) return "🍜";
  if (name.includes("包") || name.includes("面包") || name.includes("吐司")) return "🥯";
  if (name.includes("苹果") || name.includes("梨") || name.includes("香蕉") || category === "水果") return "🍎";
  if (category === "蔬菜") return "🥦";
  if (category === "油脂调味") return "🧂";
  if (category === "饮品零食") return "🍫";
  if (category === "家常外卖") return "🍱";
  return "🍽️";
}
