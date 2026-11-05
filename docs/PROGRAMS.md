# 燃记教练计划（内测）

整个功能只在内测可见：管理员 + 后台「内测名单」里的账号。其他人访问页面和 `/api/programs*` 会得到 404，访问 `/api/admin/*` 会得到 403。设置 `FITLOG_PROGRAMS=off` 可以对所有人关闭。

## 数据表（`src/lib/server/programsDb.ts`，启动时由 `initializeDb()` 创建，可重复执行）
- `coaches`：slug、展示名（内测期间用「燃记教练」这类占位名）、头衔、头像、简介、`is_editorial`、`license_status`（original/authorized/pending/revoked）、`license_note`、`visibility`（hidden/internal/public）、排序。
- `programs`：coach_id、标题和简介、goal/level/days_per_week/duration_weeks/session_minutes、tags、`schedule_json`（周一到周日 → day_index 或 null）、`phases_json`（按周的阶段）、规则、来源、署名、`license_status`、`visibility`、`status`（draft/published/archived）、`is_builtin`、`admin_locked`、`content_hash`、`version`。
- `program_days`：每个训练日一行。`program_exercises`：动作行，`exercise_name` 指向动作库里的名字（数据库之间 id 不稳定，所以用名字关联），`match_level` 取 exact/variant/approx/none（none 表示动作库里还没有），另有组次、RPE、要点、退阶动作和来源。
- `user_programs`：用户的独立副本（`data_json`），记录 customized 和 gym_imported_at。
- `feature_access`：内测名单，主键是 (feature, user_id)。

发布规则（`publishProblem`）：授权状态为 pending 或 revoked 的不能发布；署名燃记教练的计划必须燃记教练本人和计划都已授权。燃记教练失去授权时，他已发布的计划会自动退回草稿。用户端只显示满足以下条件的计划：已发布、可见性为 internal 或 public、计划和燃记教练都已获授权、燃记教练没有被隐藏。

## 种子数据
- `programSeedEditorial.ts`：燃记编辑部原创的 6 套通用结构计划，license_status 为 original。
- `programSeedCoach.ts`：由 `scripts/programs/build_coach_seed.py` 从知识库 JSON 生成（来源是目录#058 白板，以及 #047/#056 等视频），license_status 为 authorized。生成时会去掉真名，原版直接发布，新手版是燃记改编的，保留为草稿。
- 后台修改过的计划会被锁定，种子数据不会再覆盖它。

## 一键加入场馆
`src/features/programs/gymImport.ts` 用 `buildGymCatalog()` 找出每个动作对应的器材，再用 `autoPlace()` 计算缺的器材放在哪里，用户确认后才写入。场馆的读写通过 `GymLayoutStore` 适配器完成。现在用的是 `localGymLayoutStore`，和场馆页共用同一个 localStorage key。场馆服务端存储上线后，只需要换成一个服务端实现，调用 `setGymLayoutStore(...)` 即可。

## 测试
`npm run test:programs`
