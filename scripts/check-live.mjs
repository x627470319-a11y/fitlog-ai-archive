const baseUrl = normalizeBaseUrl(process.argv[2] || process.env.FITLOG_BASE_URL || "http://127.0.0.1:3000");

const clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const checks = [];
const cookieJar = new Map();

await checkJson("/api/health", "health");
const loginHtml = await checkText("/login", "login");
await checkStaticAssets(loginHtml);
await checkStaleSessionRedirect();
await checkGuestCoreFlow();
if (process.env.FITLOG_CHECK_ADMIN_EMAIL && process.env.FITLOG_CHECK_ADMIN_PASSWORD) {
  await checkAdminFoodCalibrationFlow();
}

console.log(`FitLog live check passed: ${baseUrl}`);
for (const check of checks) {
  console.log(`- ${check}`);
}

function normalizeBaseUrl(value) {
  return String(value).replace(/\/+$/, "");
}

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = {
    "cache-control": "no-cache",
    pragma: "no-cache",
    ...(options.headers ?? {})
  };
  const cookie = serializeCookies();
  if (cookie) headers.cookie = cookie;

  const response = await fetch(url, {
    ...options,
    headers
  });

  if (!response.ok) {
    throw new Error(`${path} returned HTTP ${response.status}`);
  }

  storeCookies(response);
  return response;
}

async function checkJson(path, label, options = {}) {
  const response = await request(path, options);
  const body = await response.json();
  if (body.ok !== true) {
    throw new Error(`${path} returned unexpected JSON: ${JSON.stringify(body).slice(0, 300)}`);
  }
  checks.push(`${label}: HTTP ${response.status}`);
  return body;
}

async function readJson(path, label, options = {}) {
  const response = await request(path, options);
  const body = await response.json();
  checks.push(`${label}: HTTP ${response.status}`);
  return body;
}

async function checkText(path, label) {
  const response = await request(path);
  const text = await response.text();
  if (!text.includes("FitLog")) {
    throw new Error(`${path} does not look like the FitLog app shell`);
  }
  checks.push(`${label}: HTTP ${response.status}, ${text.length} bytes`);
  return text;
}

async function checkStaticAssets(html) {
  const assets = Array.from(new Set(html.match(/\/_next\/[^"'\s<>]+/g) || []))
    .map((asset) => asset.replace(/\\$/, ""))
    .filter((asset) => asset.includes(".js") || asset.includes(".css"));

  if (!assets.length) {
    throw new Error("No Next.js static assets found in /login HTML");
  }

  for (const asset of assets) {
    const response = await request(asset);
    checks.push(`asset: HTTP ${response.status} ${asset}`);
  }
}

async function checkStaleSessionRedirect() {
  const response = await fetch(baseUrl, {
    headers: {
      cookie: "fitlog_session=stale-check-token",
      "cache-control": "no-cache",
      pragma: "no-cache"
    },
    redirect: "manual"
  });

  const location = response.headers.get("location") || "";
  const setCookie = response.headers.get("set-cookie") || "";
  if (response.status === 307 && (location.includes("/welcome") || location.includes("/login"))) {
    if (!setCookie.includes("fitlog_session=") || !/Max-Age=0/i.test(setCookie)) {
      throw new Error(`stale session redirect did not clear cookie: ${setCookie.slice(0, 200)}`);
    }

    checks.push(`stale session redirect: HTTP ${response.status}`);
    return;
  }

  if (response.status !== 200) {
    throw new Error(`stale session returned unexpected shell response: HTTP ${response.status}, location=${location}`);
  }

  const authResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      cookie: "fitlog_session=stale-check-token",
      "cache-control": "no-cache",
      pragma: "no-cache"
    }
  });
  const authBody = await authResponse.json();
  if (authBody.user !== null) {
    throw new Error(`stale session still authenticated: ${JSON.stringify(authBody).slice(0, 300)}`);
  }

  const loginResponse = await fetch(`${baseUrl}/login`, {
    headers: {
      cookie: "fitlog_session=stale-check-token",
      "cache-control": "no-cache",
      pragma: "no-cache"
    },
    redirect: "manual"
  });
  const loginSetCookie = loginResponse.headers.get("set-cookie") || "";
  if (!loginSetCookie.includes("fitlog_session=") || !/Max-Age=0/i.test(loginSetCookie)) {
    throw new Error(`login page did not clear stale cookie: ${loginSetCookie.slice(0, 200)}`);
  }

  checks.push(`stale session guard: shell HTTP ${response.status}, auth user null`);
}

async function checkGuestCoreFlow() {
  const guestResponse = await request("/api/auth/guest", { method: "POST" });
  const guestBody = await guestResponse.json();
  if (guestBody.user?.role !== "guest") {
    throw new Error(`/api/auth/guest returned unexpected user: ${JSON.stringify(guestBody).slice(0, 300)}`);
  }
  const guestUserId = guestBody.user.id;
  checks.push(`guest auth: user ${guestUserId}`);

  const me = await readJson("/api/auth/me", "auth me");
  if (me.user?.role !== "guest") {
    throw new Error(`/api/auth/me did not keep guest session: ${JSON.stringify(me).slice(0, 300)}`);
  }

  const dashboard = await readJson(`/api/dashboard?timeZone=${encodeURIComponent(clientTimeZone)}`, "dashboard");
  if (!dashboard.today || !dashboard.settings || !dashboard.energy_balance || !dashboard.quota) {
    throw new Error(`/api/dashboard missing core fields: ${JSON.stringify(dashboard).slice(0, 300)}`);
  }
  if (
    !Array.isArray(dashboard.today.meals) ||
    dashboard.today.meals.length !== 4 ||
    !dashboard.today.meals.every((meal) => typeof meal.meal_type === "string" && typeof meal.logged === "boolean")
  ) {
    throw new Error(`/api/dashboard missing meal progress fields: ${JSON.stringify(dashboard.today).slice(0, 300)}`);
  }
  if (!dashboard.instant_advice?.priority_action || !dashboard.instant_advice?.next_meal || !dashboard.instant_advice?.training_focus) {
    throw new Error(`/api/dashboard missing upgraded coach advice fields: ${JSON.stringify(dashboard.instant_advice).slice(0, 300)}`);
  }

  const quota = await readJson("/api/quota", "quota");
  if (quota.quota?.plan !== "guest" || quota.quota?.daily_quota !== 2) {
    throw new Error(`/api/quota returned unexpected guest quota: ${JSON.stringify(quota).slice(0, 300)}`);
  }

  const libraryResponse = await request("/api/foods/library?limit=800");
  const library = await libraryResponse.json();
  if (!Array.isArray(library.foods) || library.foods.length < 570) {
    throw new Error(`/api/foods/library returned no foods: ${JSON.stringify(library).slice(0, 300)}`);
  }
  if (!Number.isFinite(library.total) || library.total < library.foods.length) {
    throw new Error(`/api/foods/library returned invalid total: ${JSON.stringify(library).slice(0, 300)}`);
  }
  if (!library.foods.every((food) => typeof food.source === "string" && food.source.length > 0 && typeof food.data_quality_label === "string" && typeof food.calibration_hint === "string")) {
    throw new Error(`/api/foods/library returned foods without source or quality labels: ${JSON.stringify(library.foods.slice(0, 5)).slice(0, 300)}`);
  }
  checks.push(`food library: HTTP ${libraryResponse.status}, ${library.foods.length}/${library.total} foods`);
  await checkFoodLibraryQualityFilter("high");
  await checkFoodLibraryQualityFilter("medium");
  await checkFoodLibraryQualityFilter("low");
  await checkPackagedFoodSource("酸奶");
  await checkPackagedFoodSource("蛋白粉");
  await checkPackagedFoodSource("罐头");
  await checkPackagedFoodSource("火腿肠");

  await checkFoodLogs();
  const settings = await readJson("/api/settings", "settings");
  const trainingPlan = await readJson("/api/training/plan", "training plan");
  if (!isValidTrainingPlan(trainingPlan.plan)) {
    throw new Error(`/api/training/plan returned no plan days: ${JSON.stringify(trainingPlan).slice(0, 300)}`);
  }

  const regeneratedPlan = await readJson("/api/training/plan", "training plan regenerate", { method: "POST" });
  if (!isValidTrainingPlan(regeneratedPlan.plan)) {
    throw new Error(`/api/training/plan POST returned invalid plan: ${JSON.stringify(regeneratedPlan).slice(0, 300)}`);
  }

  if (regeneratedPlan.plan.generated_by === "ai" && regeneratedPlan.quota?.plan === "guest" && regeneratedPlan.quota.used_today < 1) {
    throw new Error(`/api/training/plan POST did not charge successful guest AI generation: ${JSON.stringify(regeneratedPlan.quota).slice(0, 300)}`);
  }

  const nextTrainingDays = regeneratedPlan.plan.training_days_per_week === 2 ? 4 : 2;
  await readJson("/api/settings", "settings update for plan refresh", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...settings.settings,
      training_days_per_week: nextTrainingDays,
      goal_detail: `live check plan refresh ${Date.now()}`
    })
  });
  const refreshedPlan = await readJson("/api/training/plan", "training plan after settings change");
  if (!isValidTrainingPlan(refreshedPlan.plan) || refreshedPlan.refreshed_due_to_settings_change !== true || refreshedPlan.plan.training_days_per_week !== nextTrainingDays) {
    throw new Error(`/api/training/plan did not refresh after settings change: ${JSON.stringify(refreshedPlan).slice(0, 300)}`);
  }

  await checkWeightLogs();
  await checkJson("/api/auth/logout", "logout", { method: "POST" });

  const resumedResponse = await request("/api/auth/guest", { method: "POST" });
  const resumedBody = await resumedResponse.json();
  if (resumedBody.user?.id !== guestUserId || resumedBody.resumed !== true) {
    throw new Error(`/api/auth/guest did not resume the same browser guest: ${JSON.stringify(resumedBody).slice(0, 300)}`);
  }
  checks.push(`guest resume: user ${resumedBody.user.id}`);
  await checkJson("/api/auth/logout", "resumed guest logout", { method: "POST" });
}

async function checkFoodLibraryQualityFilter(quality) {
  const response = await request(`/api/foods/library?quality=${quality}&limit=50`);
  const body = await response.json();
  if (!Array.isArray(body.foods) || !body.foods.length) {
    throw new Error(`/api/foods/library quality=${quality} returned no foods: ${JSON.stringify(body).slice(0, 300)}`);
  }
  if (!Number.isFinite(body.total) || body.total < body.foods.length) {
    throw new Error(`/api/foods/library quality=${quality} returned invalid total: ${JSON.stringify(body).slice(0, 300)}`);
  }
  if (!body.foods.every((food) => food.data_quality_level === quality)) {
    throw new Error(`/api/foods/library quality=${quality} returned wrong quality: ${JSON.stringify(body.foods.slice(0, 5)).slice(0, 300)}`);
  }
  checks.push(`food quality ${quality}: HTTP ${response.status}, ${body.foods.length}/${body.total} foods`);
}

async function checkPackagedFoodSource(query) {
  const response = await request(`/api/foods/library?q=${encodeURIComponent(query)}&limit=20`);
  const body = await response.json();
  if (!Array.isArray(body.foods) || !body.foods.length) {
    throw new Error(`/api/foods/library q=${query} returned no foods: ${JSON.stringify(body).slice(0, 300)}`);
  }
  const packaged = body.foods.filter((food) => food.source === "packaged_average");
  // Search now also returns sourced USDA entries. Check packaged labels without rejecting valid references.
  if (!packaged.length || !packaged.every((food) => food.data_quality_label === "包装优先") || !body.foods.every((food) => food.source === "packaged_average" || (["reference_food_database", "usda_fdc"].includes(food.source) && food.source_ref))) {
    throw new Error(`/api/foods/library q=${query} returned non-packaged source: ${JSON.stringify(body.foods.slice(0, 8)).slice(0, 500)}`);
  }
  checks.push(`food packaged ${query}: HTTP ${response.status}, ${body.foods.length}/${body.total} foods`);
}

function isValidTrainingPlan(plan) {
  return (
    plan &&
    typeof plan.title === "string" &&
    typeof plan.model === "string" &&
    typeof plan.settings_signature === "string" &&
    (plan.generated_by === "rules" || plan.generated_by === "ai") &&
    typeof plan.used_fallback === "boolean" &&
    Array.isArray(plan.days) &&
    plan.days.length > 0 &&
    Array.isArray(plan.days[0].exercises) &&
    plan.days[0].exercises.length > 0
  );
}

async function checkWeightLogs() {
  const today = localToday();
  const created = await readJson("/api/weight/logs", "weight log save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date: today, weight_kg: 88.8, timeZone: clientTimeZone })
  });
  if (created.log?.date !== today || Number(created.log?.weight_kg) !== 88.8) {
    throw new Error(`/api/weight/logs returned unexpected log: ${JSON.stringify(created).slice(0, 300)}`);
  }

  const listed = await readJson("/api/weight/logs?limit=3", "weight logs");
  if (!Array.isArray(listed.logs) || !listed.logs.some((log) => log.date === today)) {
    throw new Error(`/api/weight/logs did not include saved log: ${JSON.stringify(listed).slice(0, 300)}`);
  }

  await checkJson(`/api/weight/logs/${today}`, "weight log delete", { method: "DELETE" });
}

async function checkFoodLogs() {
  const today = localToday();
  const created = await readJson("/api/food/logs", "food log save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      date: today,
      meal_type: "加餐",
      image_path: null,
      confidence: "medium",
      note: "live check temp",
      items: [
        {
          name: "测试鸡胸肉",
          estimated_weight_g: 100,
          calories: 165,
          protein: 31,
          carbs: 0,
          fat: 3.6
        }
      ]
    })
  });
  if (!created.log?.id || created.log?.date !== today || Number(created.log?.total_calories) !== 165) {
    throw new Error(`/api/food/logs returned unexpected log: ${JSON.stringify(created).slice(0, 300)}`);
  }

  const dashboard = await readJson(`/api/dashboard?timeZone=${encodeURIComponent(clientTimeZone)}`, "dashboard after food");
  if (Number(dashboard.today?.calories) < 165 || typeof dashboard.energy_balance?.calorie_balance !== "number") {
    throw new Error(`/api/dashboard did not reflect saved food log: ${JSON.stringify(dashboard).slice(0, 300)}`);
  }

  const favoriteName = `LiveCheck常用-${Date.now()}`;
  const favorite = await readJson("/api/foods/favorites", "favorite food save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: favoriteName,
      estimated_weight_g: 120,
      calories: 198,
      protein: 37.2,
      carbs: 0,
      fat: 4.3
    })
  });
  if (!favorite.food?.id || favorite.food?.name !== favoriteName) {
    throw new Error(`/api/foods/favorites did not save corrected favorite: ${JSON.stringify(favorite).slice(0, 300)}`);
  }

  const favorites = await readJson("/api/foods/favorites", "favorite foods");
  if (!Array.isArray(favorites.foods) || !favorites.foods.some((food) => food.name === favoriteName)) {
    throw new Error(`/api/foods/favorites did not list saved favorite: ${JSON.stringify(favorites).slice(0, 300)}`);
  }

  await checkJson(`/api/foods/favorites/${favorite.food.id}`, "favorite food delete", { method: "DELETE" });
  const favoritesAfterDelete = await readJson("/api/foods/favorites", "favorite foods after delete");
  if (Array.isArray(favoritesAfterDelete.foods) && favoritesAfterDelete.foods.some((food) => food.name === favoriteName)) {
    throw new Error(`/api/foods/favorites did not delete saved favorite: ${JSON.stringify(favoritesAfterDelete).slice(0, 300)}`);
  }

  await checkJson(`/api/food/logs/${created.log.id}`, "food log delete", { method: "DELETE" });
}

async function checkAdminFoodCalibrationFlow() {
  const login = await readJson("/api/auth/login", "admin login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.FITLOG_CHECK_ADMIN_EMAIL,
      password: process.env.FITLOG_CHECK_ADMIN_PASSWORD
    })
  });
  if (login.user?.role !== "admin") {
    throw new Error(`/api/auth/login did not return admin user: ${JSON.stringify(login).slice(0, 300)}`);
  }

  const list = await readJson("/api/admin/foods?q=米饭&limit=5", "admin food library");
  const food = Array.isArray(list.foods) ? list.foods.find((item) => item.name === "米饭") || list.foods[0] : null;
  if (!food?.id) {
    throw new Error(`/api/admin/foods did not return editable food: ${JSON.stringify(list).slice(0, 300)}`);
  }

  const priorityList = await readJson("/api/admin/foods?calibration=priority&limit=10", "admin food calibration priority");
  if (!Array.isArray(priorityList.foods) || !priorityList.foods.length || !priorityList.foods.every((item) => item.should_prioritize_calibration)) {
    throw new Error(`/api/admin/foods priority filter did not return calibration candidates: ${JSON.stringify(priorityList).slice(0, 300)}`);
  }
  const condimentPriority = await readJson("/api/admin/foods?calibration=priority&category=%E6%B2%B9%E8%84%82%E8%B0%83%E5%91%B3&limit=10", "admin condiment calibration priority");
  if (
    !Array.isArray(condimentPriority.foods) ||
    !condimentPriority.foods.length ||
    !condimentPriority.foods.every((item) => item.category === "油脂调味" && item.should_prioritize_calibration)
  ) {
    throw new Error(`/api/admin/foods priority filter did not include high-impact condiments: ${JSON.stringify(condimentPriority).slice(0, 300)}`);
  }

  const tempName = `LiveCheck临时食物-${Date.now()}`;
  const created = await readJson("/api/admin/foods", "admin food create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: tempName,
      category: "饮品零食",
      aliases: "live-check-temp",
      image_url: "",
      default_weight_g: 100,
      calories_per_100g: 123,
      protein_per_100g: 4.5,
      carbs_per_100g: 20,
      fat_per_100g: 2,
      source: "builtin_estimate"
    })
  });
  if (!created.food?.id || created.food.name !== tempName) {
    throw new Error(`/api/admin/foods create did not return created food: ${JSON.stringify(created).slice(0, 300)}`);
  }
  if (!created.food.admin_locked || !created.food.is_custom) {
    throw new Error(`/api/admin/foods create did not mark custom food as protected: ${JSON.stringify(created).slice(0, 300)}`);
  }

  const marker = `live-check-${Date.now()}`;
  const updated = await readJson(`/api/admin/foods/${created.food.id}`, "admin food update", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(foodPayload(created.food, marker))
  });
  if (!updated.food?.aliases?.includes(marker) || !updated.food.admin_locked || !updated.food.is_custom) {
    throw new Error(`/api/admin/foods update did not persist protected custom food: ${JSON.stringify(updated).slice(0, 300)}`);
  }

  const createdList = await readJson(`/api/admin/foods?q=${encodeURIComponent(tempName)}&limit=5`, "admin food created search");
  if (!Array.isArray(createdList.foods) || !createdList.foods.some((item) => item.id === created.food.id)) {
    throw new Error(`/api/admin/foods did not list created food: ${JSON.stringify(createdList).slice(0, 300)}`);
  }

  await checkJson(`/api/admin/foods/${created.food.id}`, "admin food delete", { method: "DELETE" });

  await checkJson("/api/auth/logout", "admin logout", { method: "POST" });
}

function foodPayload(food, aliases) {
  return {
    name: food.name,
    category: food.category,
    aliases,
    image_url: typeof food.image_url === "string" && food.image_url.startsWith("/api/food-library/image") ? "" : food.image_url || "",
    default_weight_g: food.default_weight_g,
    calories_per_100g: food.calories_per_100g,
    protein_per_100g: food.protein_per_100g,
    carbs_per_100g: food.carbs_per_100g,
    fat_per_100g: food.fat_per_100g,
    source: food.source
  };
}

function storeCookies(response) {
  const raw = response.headers.get("set-cookie");
  if (!raw) return;

  for (const cookie of splitSetCookie(raw)) {
    const [nameValue] = cookie.split(";");
    const separator = nameValue.indexOf("=");
    if (separator === -1) continue;

    const name = nameValue.slice(0, separator).trim();
    const value = nameValue.slice(separator + 1).trim();
    if (!name) continue;

    if (!value) {
      cookieJar.delete(name);
    } else {
      cookieJar.set(name, value);
    }
  }
}

function serializeCookies() {
  return Array.from(cookieJar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

function splitSetCookie(value) {
  return value.split(/,(?=\s*[^;,]+=)/g);
}
