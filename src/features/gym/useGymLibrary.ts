"use client";
import { useCallback, useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "./demo";
import { buildGymCatalog } from "./catalog";
import { autoPlace, catalogMap, MIN_LENGTH_CELLS, readStoredLayout, serializeLayout, type GymLayout } from "./layout";

const EMPTY: GymLayout = { length: MIN_LENGTH_CELLS, items: [] };
/** Legacy browser storage key of a user's gym layout (pre server storage; read once for migration). */
export function gymStorageKey(userId: number) { return `${apiPath("/exercises")}:gym:v1:${userId}`; }
const SYNC_NOTE = "保存到你的账号，手机、电脑和 App 都能看到。";

async function putLayout(json: string) {
  const response = await fetch(apiPath("/gym/layout"), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layout: JSON.parse(json) }) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "保存失败");
}

// QA #10/#13: the layout lives on the server (one per account). A layout that was only saved in this
// browser (old versions) is uploaded once on first load. The default layout counts as saved, so a fresh
// visit no longer shows 「未保存」 or a leave-page warning.
export function useGymLibrary() {
  const [catalog, setCatalog] = useState<GymEquipment[]>([]);
  const [layout, setLayout] = useState<GymLayout>(EMPTY);
  const [saved, setSaved] = useState<string>("");
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    async function load() {
      try {
        const responses = await Promise.all([
          fetch(apiPath("/exercises"), { signal: controller.signal }),
          fetch(apiPath("/auth/me"), { signal: controller.signal }),
          fetch(apiPath("/gym/layout"), { signal: controller.signal })
        ]);
        if (responses.slice(0, 2).some(r => !r.ok)) throw new Error("训练库暂时加载失败，请重试。");
        const [data, account, remote] = await Promise.all(responses.map(r => r.ok ? r.json() : Promise.resolve(null)));
        if (!account?.user?.id || !Array.isArray(data?.exercises)) throw new Error("无法读取当前账号的训练库，请重新登录后重试。");
        const nextCatalog = buildGymCatalog(data.exercises as Exercise[]);
        // Same key as the v1 format so gyms saved in this browser before server storage are found.
        const localKey = gymStorageKey(account.user.id);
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
          message = "保存的场馆无法读取，已显示默认布局；请点击保存场馆重试。";
        }
        if (controller.signal.aborted) return;
        setCatalog(nextCatalog); setLayout(initial); setSaved(savedJson); setSaveMessage(message);
        if (upload) {
          putLayout(savedJson)
            .then(() => setSaveMessage(`已把本机保存的场馆同步到账号，${SYNC_NOTE}`))
            .catch(() => { setSaved(""); setSaveMessage("本机场馆还没同步到账号，请点击保存场馆。"); });
        }
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "训练库加载失败。"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [attempt]);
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
  const save = useCallback(async () => {
    if (loading || error || saving) return false;
    const json = serializeLayout(layout);
    setSaving(true);
    try {
      await putLayout(json);
      setSaved(json);
      setSaveMessage(`场馆已保存。${SYNC_NOTE}`);
      return true;
    } catch (e) {
      setSaveMessage(`保存失败（${e instanceof Error ? e.message : "网络问题"}），请重试。当前修改仍在本页。`);
      return false;
    } finally { setSaving(false); }
  }, [layout, loading, error, saving]);
  const saveLayout = useCallback(async (next: GymLayout, customMessage?: string) => {
    if (loading || error || saving) return false;
    const json = serializeLayout(next);
    setLayout(next);
    setSaving(true);
    try {
      await putLayout(json);
      setSaved(json);
      setSaveMessage(customMessage ?? `场馆已保存。${SYNC_NOTE}`);
      return true;
    } catch (e) {
      setSaveMessage(`保存失败（${e instanceof Error ? e.message : "网络问题"}），请重试。当前修改仍在本页。`);
      return false;
    } finally { setSaving(false); }
  }, [loading, error, saving]);
  const ids = layout.items.map(item => item.id);
  return { catalog, layout, ids, update, save, saveLayout, saving, dirty, loading, error, saveMessage, retry: () => setAttempt(v => v + 1) };
}
