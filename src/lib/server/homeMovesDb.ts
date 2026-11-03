// 2026-11-03 居家动作 + 居家计划的幂等迁移。每次启动都执行（不只在 seed 里）。
// - 新动作按名字插入，已存在的行不覆盖（管理员的修改保留）。
// - 图解存在时才写 demo_media_url，且只覆盖空值。
// - 已有的 5 个分级动作在 tips 末尾追加一次分级说明。
// - 3 套居家计划走 upsertProgram（按 content_hash，管理员锁定的不覆盖）。
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { EXISTING_LADDER_MOVES, HOME_MOVES, HOME_MOVE_MEDIA_DIR, ladderTip } from "@/lib/shared/homeMoves";
import { upsertProgram } from "@/lib/server/programsDb";
import { homeProgramSeed } from "@/lib/server/programSeedHome";

function mediaUrl(slug: string) {
  const rel = `${HOME_MOVE_MEDIA_DIR}/${slug}.webp`;
  try {
    return fs.existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", rel)) ? rel : "";
  } catch {
    return "";
  }
}

export function applyHomeMoves(db: Database.Database) {
  try {
    const has = db.prepare("SELECT id, demo_media_url FROM exercises WHERE name = ?");
    const insert = db.prepare(`INSERT INTO exercises (name, muscle_group, secondary_muscles, equipment, training_type, difficulty, steps, common_mistakes, tips,
      suggested_sets, suggested_reps, suitable_for, precautions, demo_media_url)
      VALUES (@name, @muscle_group, @secondary_muscles, @equipment, @training_type, @difficulty, @steps, @common_mistakes, @tips,
      @suggested_sets, @suggested_reps, @suitable_for, @precautions, @demo_media_url)`);
    const setMedia = db.prepare("UPDATE exercises SET demo_media_url = ? WHERE id = ? AND demo_media_url = ''");
    const appendTip = db.prepare("UPDATE exercises SET tips = tips || ? WHERE name = ? AND instr(tips, '自重进阶') = 0");
    db.transaction(() => {
      for (const m of HOME_MOVES) {
        const url = mediaUrl(m.slug);
        const row = has.get(m.name) as { id: number; demo_media_url: string } | undefined;
        if (!row) {
          const { slug: _slug, aliases: _aliases, ...fields } = m;
          insert.run({ ...fields, demo_media_url: url });
        } else if (url) setMedia.run(url, row.id);
      }
      for (const name of EXISTING_LADDER_MOVES) appendTip.run(` ${ladderTip(name)}`, name);
    })();
  } catch { /* exercises table missing */ }
  try {
    const hasPrograms = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'programs'").get();
    const hasEditorial = hasPrograms && db.prepare("SELECT 1 FROM coaches WHERE slug = 'ranji-editorial'").get();
    if (hasEditorial) for (const p of homeProgramSeed) upsertProgram(db, p, { builtin: true });
  } catch { /* programs tables missing */ }
}
