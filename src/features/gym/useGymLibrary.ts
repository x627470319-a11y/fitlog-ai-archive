"use client";
import { useCallback, useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCache, writeSwrCache } from "@/lib/client/swrCache";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "./demo";
import { buildGymCatalog } from "./catalog";
import { autoPlace, catalogMap, MIN_LENGTH_CELLS, readStoredLayout, serializeLayout, type GymLayout } from "./layout";

export type GymSlotIndex = 1 | 2 | 3;

export type GymPresetSlotMeta = {
  slot: GymSlotIndex;
  name: string;
  layoutJson: string | null;
  itemCount: number;
};

export const DEFAULT_PRESET_SLOTS: GymPresetSlotMeta[] = [
  { slot: 1, name: "常去健身房", layoutJson: null, itemCount: 0 },
  { slot: 2, name: "家用/工作室", layoutJson: null, itemCount: 0 },
  { slot: 3, name: "燃记教练专属房", layoutJson: null, itemCount: 0 },
];

const HOME_STUDIO_EQUIPMENT = ["db", "bench", "pull", "cable", "mat"];

const EMPTY: GymLayout = { length: MIN_LENGTH_CELLS, items: [] };
/** Legacy browser storage key of a user's gym layout (pre server storage; read once for migration). */
export function gymStorageKey(userId: number) { return `${apiPath("/exercises")}:gym:v1:${userId}`; }
function gymPresetsStorageKey(userId: number) { return `${apiPath("/exercises")}:gym:presets:v1:${userId}`; }
const SYNC_NOTE = "保存到你的账号，手机、电脑和 App 都能看到。";

async function putLayout(json: string, slot?: GymSlotIndex, name?: string) {
  const payload: Record<string, unknown> = { layout: JSON.parse(json) };
  if (slot) payload.slot = slot;
  if (name) payload.name = name;
  const response = await fetch(apiPath("/gym/layout"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "保存失败");
  return response.json().catch(() => null);
}

function defaultLayoutForSlot(slot: GymSlotIndex, catalog: GymEquipment[]): GymLayout {
  const map = catalogMap(catalog);
  if (slot === 2) {
    return autoPlace(HOME_STUDIO_EQUIPMENT, EMPTY, map);
  }
  return autoPlace(DEFAULT_EQUIPMENT, EMPTY, map);
}

function parseServerPresets(
  remote: Record<string, unknown> | null,
  fallbackLayoutJson: string,
  catalog: GymEquipment[]
): { activeSlot: GymSlotIndex; presets: GymPresetSlotMeta[] } {
  const rawActive = Number(remote?.activeSlot);
  const activeSlot: GymSlotIndex = rawActive === 2 || rawActive === 3 ? rawActive : 1;
  const rawList = Array.isArray(remote?.presets) ? (remote!.presets as Array<Record<string, unknown>>) : [];

  const presets: GymPresetSlotMeta[] = ([1, 2, 3] as const).map((slot) => {
    const found = rawList.find(p => Number(p?.slot) === slot);
    const defaultMeta = DEFAULT_PRESET_SLOTS[slot - 1];
    const name = typeof found?.name === "string" && found.name.trim() ? found.name.trim().slice(0, 24) : defaultMeta.name;
    let layoutJson: string | null = null;
    let itemCount = 0;
    if (found?.layout && typeof found.layout === "object") {
      try {
        const res = readStoredLayout(JSON.stringify(found.layout), catalog, DEFAULT_EQUIPMENT);
        layoutJson = serializeLayout(res.layout);
        itemCount = res.layout.items.length;
      } catch {
        layoutJson = null;
      }
    }
    if (!layoutJson && slot === activeSlot && fallbackLayoutJson) {
      layoutJson = fallbackLayoutJson;
      try {
        const parsed = JSON.parse(fallbackLayoutJson);
        itemCount = Array.isArray(parsed?.items) ? parsed.items.length : 0;
      } catch {
        itemCount = 0;
      }
    }
    return { slot, name, layoutJson, itemCount };
  });

  return { activeSlot, presets };
}

export function useGymLibrary() {
  const [userId, setUserId] = useState<number | null>(null);
  const [catalog, setCatalog] = useState<GymEquipment[]>([]);
  const [layout, setLayout] = useState<GymLayout>(EMPTY);
  const [saved, setSaved] = useState<string>("");
  const [activeSlot, setActiveSlot] = useState<GymSlotIndex>(1);
  const [presets, setPresets] = useState<GymPresetSlotMeta[]>(DEFAULT_PRESET_SLOTS);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  const persistLocalPresets = useCallback((uid: number | null, nextActive: GymSlotIndex, nextPresets: GymPresetSlotMeta[]) => {
    if (!uid) return;
    try {
      localStorage.setItem(gymPresetsStorageKey(uid), JSON.stringify({ activeSlot: nextActive, presets: nextPresets }));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    const cachedExercises = readSwrCache<Exercise[]>("exercises:all");
    const cachedUser = readSwrCache<{ id: number }>("auth:me");
    const cachedRemote = readSwrCache<Record<string, unknown>>("gym:layout");
    let hydratedFromCache = false;

    if (cachedExercises?.length && cachedUser?.id) {
      try {
        const uid = Number(cachedUser.id);
        const nextCatalog = buildGymCatalog(cachedExercises);
        const remoteJson = cachedRemote?.layout ? JSON.stringify(cachedRemote.layout) : null;
        let localJson: string | null = null;
        if (!remoteJson) { try { localJson = localStorage.getItem(gymStorageKey(uid)); } catch { localJson = null; } }
        const raw = remoteJson ?? localJson;
        const result = readStoredLayout(raw, nextCatalog, DEFAULT_EQUIPMENT);
        const savedJson = serializeLayout(result.layout);
        const parsedPresets = parseServerPresets(cachedRemote ?? null, savedJson, nextCatalog);
        setUserId(uid);
        setCatalog(nextCatalog);
        setLayout(result.layout);
        setSaved(savedJson);
        setActiveSlot(parsedPresets.activeSlot);
        setPresets(parsedPresets.presets);
        setLoading(false);
        hydratedFromCache = true;
      } catch {
        // fallback to network fetch
      }
    }

    if (!hydratedFromCache) {
      setLoading(true);
    }

    async function load() {
      try {
        const responses = await Promise.all([
          fetch(apiPath("/exercises"), { signal: controller.signal }),
          cachedUser?.id
            ? Promise.resolve(new Response(JSON.stringify({ user: cachedUser }), { status: 200 }))
            : fetch(apiPath("/auth/me"), { signal: controller.signal }),
          fetch(apiPath("/gym/layout"), { signal: controller.signal })
        ]);
        if (responses.slice(0, 2).some(r => !r.ok)) throw new Error("训练库暂时加载失败，请重试。");
        const [data, account, remote] = await Promise.all(responses.map(r => r.ok ? r.json() : Promise.resolve(null)));
        if (!account?.user?.id || !Array.isArray(data?.exercises)) throw new Error("无法读取当前账号的训练库，请重新登录后重试。");
        writeSwrCache("exercises:all", data.exercises);
        if (account.user) writeSwrCache("auth:me", account.user);
        if (remote) writeSwrCache("gym:layout", remote);
        const uid = Number(account.user.id);
        const nextCatalog = buildGymCatalog(data.exercises as Exercise[]);
        const localKey = gymStorageKey(uid);
        let initial: GymLayout, savedJson = "", message = "";
        let upload = false;
        try {
          const remoteJson = remote?.layout ? JSON.stringify(remote.layout) : null;
          let localJson: string | null = null;
          if (!remoteJson) { try { localJson = localStorage.getItem(localKey); } catch { localJson = null; } }
          const raw = remoteJson ?? localJson;
          const result = readStoredLayout(raw, nextCatalog, DEFAULT_EQUIPMENT);
          initial = result.layout;
          if (raw === null) {
            savedJson = serializeLayout(initial);
            message = `这是默认场馆。调整后点击保存场馆，${SYNC_NOTE}`;
          } else if (result.migrated) {
            message = "已把旧版场馆迁移到新的网格布局，确认无误后请点击保存场馆。";
          } else {
            savedJson = serializeLayout(initial);
            upload = !remoteJson;
            message = remoteJson ? `已读取你账号里的场馆。${SYNC_NOTE}` : "正在把本机保存的场馆同步到账号…";
          }
        } catch {
          initial = autoPlace(DEFAULT_EQUIPMENT, EMPTY, catalogMap(nextCatalog));
          savedJson = serializeLayout(initial);
          message = "保存的场馆无法读取，已显示默认布局；请点击保存场馆重试。";
        }
        if (controller.signal.aborted) return;

        const parsedPresets = parseServerPresets(remote, savedJson, nextCatalog);
        setUserId(uid);
        setCatalog(nextCatalog);
        setLayout(initial);
        setSaved(savedJson);
        setActiveSlot(parsedPresets.activeSlot);
        setPresets(parsedPresets.presets);
        persistLocalPresets(uid, parsedPresets.activeSlot, parsedPresets.presets);
        setSaveMessage(message);

        if (upload) {
          putLayout(savedJson, parsedPresets.activeSlot)
            .then(() => setSaveMessage(`已把本机保存的场馆同步到账号，${SYNC_NOTE}`))
            .catch(() => { setSaved(""); setSaveMessage("本机场馆还没同步到账号，请点击保存场馆。"); });
        }
      } catch (e) { if (!controller.signal.aborted && !hydratedFromCache) setError(e instanceof Error ? e.message : "训练库加载失败。"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [attempt, persistLocalPresets]);

  const dirty = !loading && !error && serializeLayout(layout) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = useCallback((next: GymLayout) => {
    setLayout(next);
    setSaveMessage(serializeLayout(next) === saved ? "已恢复到上次保存的场馆。" : "布局有未保存的修改，请点击保存场馆。");
  }, [saved]);

  const syncPresetStateFromJson = useCallback((slot: GymSlotIndex, json: string, itemCount: number, customName?: string) => {
    setPresets(prev => {
      const next = prev.map(p => p.slot === slot ? {
        ...p,
        name: customName ?? p.name,
        layoutJson: json,
        itemCount,
      } : p);
      persistLocalPresets(userId, slot, next);
      return next;
    });
  }, [persistLocalPresets, userId]);

  const save = useCallback(async () => {
    if (loading || error || saving) return false;
    const json = serializeLayout(layout);
    setSaving(true);
    try {
      await putLayout(json, activeSlot);
      setSaved(json);
      syncPresetStateFromJson(activeSlot, json, layout.items.length);
      setSaveMessage(`场馆已保存。${SYNC_NOTE}`);
      return true;
    } catch (e) {
      setSaveMessage(`保存失败（${e instanceof Error ? e.message : "网络问题"}），请重试。当前修改仍在本页。`);
      return false;
    } finally { setSaving(false); }
  }, [layout, loading, error, saving, activeSlot, syncPresetStateFromJson]);

  const saveLayout = useCallback(async (next: GymLayout, customMessage?: string, targetSlot?: GymSlotIndex) => {
    if (loading || error || saving) return false;
    const slot = targetSlot ?? activeSlot;
    const json = serializeLayout(next);
    setLayout(next);
    if (targetSlot) setActiveSlot(targetSlot);
    setSaving(true);
    try {
      await putLayout(json, slot);
      setSaved(json);
      syncPresetStateFromJson(slot, json, next.items.length);
      setSaveMessage(customMessage ?? `场馆已保存。${SYNC_NOTE}`);
      return true;
    } catch (e) {
      setSaveMessage(`保存失败（${e instanceof Error ? e.message : "网络问题"}），请重试。当前修改仍在本页。`);
      return false;
    } finally { setSaving(false); }
  }, [loading, error, saving, activeSlot, syncPresetStateFromJson]);

  const switchSlot = useCallback(async (nextSlot: GymSlotIndex, fallbackCustomLayout?: GymLayout) => {
    if (loading || error || saving) return null;
    // First auto-save current slot if dirty
    const currentJson = serializeLayout(layout);
    const slotMeta = presets.find(p => p.slot === nextSlot) ?? DEFAULT_PRESET_SLOTS[nextSlot - 1];
    let targetLayout: GymLayout;
    if (slotMeta.layoutJson) {
      try {
        targetLayout = readStoredLayout(slotMeta.layoutJson, catalog, DEFAULT_EQUIPMENT).layout;
      } catch {
        targetLayout = fallbackCustomLayout ?? defaultLayoutForSlot(nextSlot, catalog);
      }
    } else {
      targetLayout = fallbackCustomLayout ?? defaultLayoutForSlot(nextSlot, catalog);
    }
    const targetJson = serializeLayout(targetLayout);

    setActiveSlot(nextSlot);
    setLayout(targetLayout);
    setSaved(targetJson);
    setSaving(true);
    try {
      if (dirty) {
        await putLayout(currentJson, activeSlot).catch(() => null);
      }
      await putLayout(targetJson, nextSlot, slotMeta.name);
      syncPresetStateFromJson(nextSlot, targetJson, targetLayout.items.length);
      setSaveMessage(`已切换至「场馆 ${nextSlot} · ${slotMeta.name}」（${targetLayout.items.length} 件器材）并同步账号。`);
      return targetLayout;
    } catch {
      setSaveMessage(`已切换至「场馆 ${nextSlot} · ${slotMeta.name}」。`);
      return targetLayout;
    } finally {
      setSaving(false);
    }
  }, [loading, error, saving, layout, presets, catalog, dirty, activeSlot, syncPresetStateFromJson]);

  const renameSlot = useCallback(async (slot: GymSlotIndex, newName: string) => {
    const clean = newName.trim().slice(0, 24) || DEFAULT_PRESET_SLOTS[slot - 1].name;
    setPresets(prev => {
      const next = prev.map(p => p.slot === slot ? { ...p, name: clean } : p);
      persistLocalPresets(userId, activeSlot, next);
      return next;
    });
    try {
      await fetch(apiPath("/gym/layout"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rename", slot, name: clean }),
      });
      setSaveMessage(`已将场馆 ${slot} 命名为「${clean}」并同步账号。`);
    } catch {
      setSaveMessage(`已将场馆 ${slot} 命名为「${clean}」。`);
    }
  }, [activeSlot, persistLocalPresets, userId]);

  const ids = layout.items.map(item => item.id);
  return {
    catalog,
    layout,
    ids,
    activeSlot,
    presets,
    update,
    save,
    saveLayout,
    switchSlot,
    renameSlot,
    saving,
    dirty,
    loading,
    error,
    saveMessage,
    retry: () => setAttempt(v => v + 1),
  };
}
