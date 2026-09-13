"use client";
import { useCallback, useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "./demo";
import { buildGymCatalog, readGymSelection } from "./catalog";

export function useGymLibrary() {
  const [catalog, setCatalog] = useState<GymEquipment[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    async function load() {
      try {
        const responses = await Promise.all([fetch(apiPath("/exercises"), {signal:controller.signal}), fetch(apiPath("/auth/me"), {signal:controller.signal})]);
        if (responses.some(r => !r.ok)) throw new Error("训练库暂时加载失败，请重试。");
        const [data, account] = await Promise.all(responses.map(r => r.json()));
        if (!account.user?.id || !Array.isArray(data.exercises)) throw new Error("无法读取当前账号的训练库，请重新登录后重试。");
        const nextCatalog = buildGymCatalog(data.exercises as Exercise[]);
        const key = `${apiPath("/exercises")}:gym:v1:${account.user.id}`;
        let initial: string[];
        let message = "器械布局保存在当前账号的本机浏览器，暂不同步到其他设备。";
        try { initial = readGymSelection(localStorage.getItem(key), nextCatalog, DEFAULT_EQUIPMENT); }
        catch { initial = DEFAULT_EQUIPMENT.filter(id => nextCatalog.some(m => m.id === id)); message = "本地配置无法读取，已显示默认布局；重新增删后会尝试保存。"; }
        if (controller.signal.aborted) return;
        setCatalog(nextCatalog); setStorageKey(key); setIds(initial); setSaveMessage(message);
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "训练库加载失败。"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [attempt]);
  const save = useCallback((next: string[]) => {
    setIds(next);
    try {
      if (!storageKey) throw new Error("No account");
      localStorage.setItem(storageKey, JSON.stringify({version:1, ids:next}));
      setSaveMessage("器械布局已保存在当前账号的本机浏览器，暂不同步到其他设备。");
    } catch { setSaveMessage("浏览器未能保存，当前增删仅本页有效，请勿刷新。 "); }
  }, [storageKey]);
  return {catalog, ids, save, loading, error, saveMessage, retry:() => setAttempt(v => v + 1)};
}
