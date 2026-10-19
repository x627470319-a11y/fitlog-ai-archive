"use client";
import { useCallback, useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "./demo";
import { buildGymCatalog } from "./catalog";
import { autoPlace, catalogMap, MIN_LENGTH_CELLS, readStoredLayout, serializeLayout, type GymLayout } from "./layout";

const EMPTY: GymLayout = { length: MIN_LENGTH_CELLS, items: [] };
export function useGymLibrary() {
  const [catalog, setCatalog] = useState<GymEquipment[]>([]);
  const [layout, setLayout] = useState<GymLayout>(EMPTY);
  const [saved, setSaved] = useState<string>("");
  const [hasSaved, setHasSaved] = useState(false);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    async function load() {
      try {
        const responses = await Promise.all([fetch(apiPath("/exercises"), { signal: controller.signal }), fetch(apiPath("/auth/me"), { signal: controller.signal })]);
        if (responses.some(r => !r.ok)) throw new Error("训练库暂时加载失败，请重试。");
        const [data, account] = await Promise.all(responses.map(r => r.json()));
        if (!account.user?.id || !Array.isArray(data.exercises)) throw new Error("无法读取当前账号的训练库，请重新登录后重试。");
        const nextCatalog = buildGymCatalog(data.exercises as Exercise[]);
        // Same key as the v1 format so earlier saved gyms are found and migrated.
        const key = `${apiPath("/exercises")}:gym:v1:${account.user.id}`;
        let initial: GymLayout, restored = false, savedJson = "";
        let message = "设置完成后点击保存场馆。仅保存在当前账号的本机浏览器。";
        try {
          const raw = localStorage.getItem(key);
          const result = readStoredLayout(raw, nextCatalog, DEFAULT_EQUIPMENT);
          initial = result.layout; restored = raw !== null;
          if (restored && result.migrated) message = "已把旧版场馆迁移到新的网格布局，确认无误后请点击保存场馆。";
          else if (restored) { message = "已读取保存的场馆。修改后请再次保存，仅本机有效。"; savedJson = serializeLayout(initial); }
        } catch {
          initial = autoPlace(DEFAULT_EQUIPMENT, EMPTY, catalogMap(nextCatalog));
          message = "本地配置无法读取，已显示默认布局；请点击保存场馆重试。";
        }
        if (controller.signal.aborted) return;
        setCatalog(nextCatalog); setStorageKey(key); setLayout(initial); setSaved(savedJson); setHasSaved(Boolean(savedJson)); setSaveMessage(message);
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "训练库加载失败。"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [attempt]);
  const dirty = !loading && !error && (!hasSaved || serializeLayout(layout) !== saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const update = useCallback((next: GymLayout) => {
    setLayout(next);
    setSaveMessage(hasSaved && serializeLayout(next) === saved
      ? "已恢复到上次保存的场馆。仅当前账号的本机浏览器有效。"
      : "布局有未保存的修改，请点击保存场馆。仅本机有效。");
  }, [hasSaved, saved]);
  const save = useCallback(() => {
    try {
      if (!storageKey || loading || error) throw new Error("No account");
      const json = serializeLayout(layout);
      localStorage.setItem(storageKey, json);
      setSaved(json); setHasSaved(true);
      setSaveMessage("场馆已保存。下次打开将恢复器材和摆放位置，仅当前账号的本机浏览器有效。");
      return true;
    } catch { setSaveMessage("保存失败，请重试。当前修改仅本页有效，请勿刷新。"); return false; }
  }, [storageKey, layout, loading, error]);
  const ids = layout.items.map(item => item.id);
  return { catalog, layout, ids, update, save, dirty, loading, error, saveMessage, retry: () => setAttempt(v => v + 1) };
}
