// Pre-renders public/gym-assets/library/{thumb,top}/<kind>.png from the 3D models.
// QA2 #27: only the .webp twins are shipped — convert the rendered PNGs to WebP (q≈82) and delete the PNGs before committing.
// Dev-only tool (not a project dependency). Needs `esbuild` and `playwright-core` installed in
// some directory plus a local Chrome:
//   GYM_TOOLS=/path/to/tools node scripts/gym-assets/render-gym-assets.mjs [kind ...]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const toolsRequire = createRequire(join(process.env.GYM_TOOLS || process.cwd(), "package.json"));
const { build } = toolsRequire("esbuild");
const { chromium } = toolsRequire("playwright-core");
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..", "..");
const bundle = join("/tmp", `gym-assets-render-${process.pid}.js`);
await build({ entryPoints: [join(here, "render-entry.ts")], bundle: true, format: "iife", outfile: bundle, absWorkingDir: root, logLevel: "warning" });
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("console", m => { if (m.type() === "error") console.error("[page]", m.text()); });
await page.setContent("<!doctype html><html><body></body></html>");
await page.addScriptTag({ path: bundle });
const result = await page.evaluate(kinds => window.renderGymAssets(kinds), process.argv.slice(2));
for (const [kind, { thumb, top }] of Object.entries(result)) {
  for (const [dir, url] of [["thumb", thumb], ["top", top]]) {
    const file = join(root, "public", "gym-assets", "library", dir, `${kind}.png`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
  }
  console.log("rendered", kind);
}
await browser.close();
