"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  NFC_CUSTOM_BINDINGS_KEY,
  NFC_STICKER_KIT,
  buildStickerFullUrl,
  buildStickerRelativeUrl,
  resolveStickerOption,
  type NfcStickerSpec
} from "./nfcKitData";
import "./nfc.css";

interface NDEFWriterLike {
  write: (message: { records: Array<{ recordType: string; data: string }> }) => Promise<void>;
}

export function NfcKitPanel({ defaultCollapsed = false }: { defaultCollapsed?: boolean }) {
  const router = useRouter();
  const [customBindings, setCustomBindings] = useState<Record<string, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<"全部" | "力量器械" | "有氧 & 计划" | "营养补给">("全部");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>("");
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [guideTargetSticker, setGuideTargetSticker] = useState<NfcStickerSpec | null>(null);
  const [collapsed, setCollapsed] = useState<boolean>(defaultCollapsed);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(NFC_CUSTOM_BINDINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setCustomBindings(parsed);
        }
      }
      if (window.location.hash === "#nfc-kit") {
        setCollapsed(false);
      }
    } catch {
      /* ignore */
    }
  }, []);

  function updateBinding(stickerKey: string, optionId: string) {
    setCustomBindings((prev) => {
      const next = { ...prev, [stickerKey]: optionId };
      try {
        window.localStorage.setItem(NFC_CUSTOM_BINDINGS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setStatusNotice("已保存该贴纸的自定义绑定动作，烧录链接已同步更新。");
  }

  function resetBindings() {
    setCustomBindings({});
    try {
      window.localStorage.removeItem(NFC_CUSTOM_BINDINGS_KEY);
    } catch {
      /* ignore */
    }
    setStatusNotice("已恢复全套 10 张 NFC 贴纸的出厂推荐绑定。");
  }

  async function copyStickerUrl(sticker: NfcStickerSpec) {
    const fullUrl = buildStickerFullUrl(sticker, customBindings);
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = fullUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedCode(sticker.code);
    setStatusNotice(`已复制 ${sticker.code}「${sticker.title}」专属 NFC 链接：${fullUrl}`);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === sticker.code ? null : curr));
    }, 2400);
  }

  async function writeViaWebNfc(sticker: NfcStickerSpec) {
    const fullUrl = buildStickerFullUrl(sticker, customBindings);
    const NDEFReaderCtor =
      typeof window !== "undefined"
        ? (window as unknown as { NDEFReader?: new () => NDEFWriterLike }).NDEFReader
        : undefined;

    if (NDEFReaderCtor) {
      try {
        setStatusNotice(`正在等待 NFC 贴纸靠近手机背面感应区（写入 ${sticker.code}）...`);
        const ndef = new NDEFReaderCtor();
        await ndef.write({
          records: [{ recordType: "url", data: fullUrl }]
        });
        setStatusNotice(`🎉 写入成功！${sticker.code}「${sticker.title}」已烧录至 NFC 贴纸。`);
        return;
      } catch (err) {
        setStatusNotice(
          `Web NFC 写入未完成（${err instanceof Error ? err.message : "请确认已开启 NFC 权限"}），已为你展开 NFC Tools 通用写入指引。`
        );
      }
    } else {
      await copyStickerUrl(sticker);
      setStatusNotice(
        `已自动复制 ${sticker.code} 链接！当前设备浏览器使用 NFC Tools App 仅需 3 步即可写入贴纸（见下方指引）。`
      );
    }
    setGuideTargetSticker(sticker);
    setShowGuide(true);
  }

  function simulateTap(sticker: NfcStickerSpec) {
    const relUrl = buildStickerRelativeUrl(sticker, customBindings);
    router.push(relUrl);
  }

  function exportJsonBundle() {
    const payload = {
      kit_name: "燃记 FitLog 10 张抗金属健身 NFC 贴纸套装（方案 1：URI 直达版）",
      chip_spec: "NTAG213 / NTAG215 抗金属贴纸（直径 25mm–30mm，含铁氧体吸波层）",
      exported_at: new Date().toISOString(),
      stickers: NFC_STICKER_KIT.map((s) => {
        const opt = resolveStickerOption(s, customBindings);
        return {
          code: s.code,
          key: s.key,
          title: s.title,
          category: s.category,
          bound_action: opt.label,
          placement: s.placement,
          ndef_record_type: "URI (urn:nfc:wkt:U)",
          ndef_url: buildStickerFullUrl(s, customBindings)
        };
      })
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fitlog-nfc-10kit-config.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice("已导出全套 10 张 NFC 贴纸 JSON 烧录配置文件（fitlog-nfc-10kit-config.json）。");
  }

  function exportCsvBundle() {
    const header = ["编号", "贴纸名称", "分类", "当前绑定动作", "建议贴放位置", "NDEF_URI_烧录链接"];
    const rows = NFC_STICKER_KIT.map((s) => {
      const opt = resolveStickerOption(s, customBindings);
      return [
        s.code,
        s.title,
        s.category,
        opt.label,
        s.placement,
        buildStickerFullUrl(s, customBindings)
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fitlog-nfc-10kit-table.csv";
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice("已导出全套 10 张 NFC 贴纸 CSV 烧录清单（fitlog-nfc-10kit-table.csv）。");
  }

  const visibleStickers =
    categoryFilter === "全部"
      ? NFC_STICKER_KIT
      : NFC_STICKER_KIT.filter((s) => s.category === categoryFilter);

  return (
    <section className="nfc-kit-panel" id="nfc-kit" data-testid="nfc-kit-panel">
      <div className="nfc-kit-hero">
        <div className="nfc-kit-badge-row">
          <span className="nfc-spec-pill is-dark">方案 1 · 专属 URI 直达唤醒</span>
          <span className="nfc-spec-pill">NTAG213/215 抗金属贴纸 × 10 张</span>
          <span className="nfc-spec-pill">iOS & 安卓免装插件即碰即开</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <h2>🏷️ 燃记智能 NFC 贴纸套装（10 张）</h2>
          {defaultCollapsed ? (
            <button
              type="button"
              className="nfc-tool-btn"
              onClick={() => setCollapsed((v) => !v)}
              data-testid="nfc-kit-collapse-toggle"
            >
              {collapsed ? "展开 10 张贴纸 ▾" : "收起面板 ▴"}
            </button>
          ) : null}
        </div>
        <p>
          将 10 张抗金属 NFC 贴纸分别贴在常练器械、跑步机、随身摇摇杯与餐桌边。手机解锁后轻触贴纸，系统会自动拉起对应器械/饮食页面并预填上次重量与次数，真正做到「零翻找、碰一碰秒打卡」。
        </p>

        <div className="nfc-kit-toolbar">
          <button
            type="button"
            className="nfc-tool-btn is-primary"
            onClick={exportJsonBundle}
            data-testid="nfc-export-json"
          >
            📦 导出 10 张烧录配置 (JSON)
          </button>
          <button
            type="button"
            className="nfc-tool-btn"
            onClick={exportCsvBundle}
            data-testid="nfc-export-csv"
          >
            📊 导出批量制卡表 (CSV)
          </button>
          <button
            type="button"
            className="nfc-tool-btn"
            onClick={() => setShowGuide((v) => !v)}
            data-testid="nfc-guide-toggle"
          >
            📖 {showGuide ? "收起写入教程" : "3 步写入贴纸教程"}
          </button>
          <button
            type="button"
            className="nfc-tool-btn"
            onClick={resetBindings}
            data-testid="nfc-reset-bindings"
          >
            🔄 恢复默认绑定
          </button>
        </div>
      </div>

      {statusNotice ? (
        <div className="inline-message" style={{ marginTop: 10 }} data-testid="nfc-status-notice">
          {statusNotice}
        </div>
      ) : null}

      {showGuide ? (
        <div className="nfc-guide-drawer" data-testid="nfc-guide-drawer">
          <h3>
            📲 如何把链接写进实体 NFC 贴纸？
            {guideTargetSticker ? `（当前选中：${guideTargetSticker.code} ${guideTargetSticker.title}）` : ""}
          </h3>
          <ol className="nfc-guide-steps">
            <li>
              <strong>准备贴纸：</strong>选购 <b>NTAG213 或 NTAG215 带抗金属吸波层</b> 的背胶贴纸（单张成本约 ¥0.8–1.5，贴在卧推架/深蹲架钢铁表面不会屏蔽信号）。
            </li>
            <li>
              <strong>复制或直接写入：</strong>安卓 Chrome 用户直接点卡片上的 <b>「📲 Web NFC 写入」</b> 即可贴靠烧录；iPhone 用户打开免费的 <b>NFC Tools</b> App → 选择「写 (Write)」→「添加记录」→「URL / URI」，粘贴下方复制好的专属链接。
            </li>
            <li>
              <strong>碰一碰开练：</strong>写好后贴在器械立柱或摇摇杯上，手机亮屏靠近贴纸顶部即弹出「打开 prompttomotion.com.cn」，直达对应器械并自动填入上次重量与次数！
            </li>
          </ol>
        </div>
      ) : null}

      {!collapsed ? (
        <>
          <div className="nfc-filter-tabs" role="tablist" aria-label="NFC 贴纸分类筛选">
            {(["全部", "力量器械", "有氧 & 计划", "营养补给"] as const).map((cat) => {
              const count =
                cat === "全部"
                  ? NFC_STICKER_KIT.length
                  : NFC_STICKER_KIT.filter((s) => s.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat}
                  className={`nfc-filter-tab${categoryFilter === cat ? " is-active" : ""}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          <div className="nfc-sticker-grid" data-testid="nfc-sticker-grid">
            {visibleStickers.map((sticker) => {
              const chosenOpt = resolveStickerOption(sticker, customBindings);
              const fullUrl = buildStickerFullUrl(sticker, customBindings);
              const isCopied = copiedCode === sticker.code;
              return (
                <article
                  key={sticker.key}
                  className="nfc-sticker-card"
                  data-testid={`nfc-card-${sticker.key}`}
                >
                  <div className="nfc-sticker-top">
                    <div className="nfc-sticker-title-wrap">
                      <span className="nfc-sticker-icon" aria-hidden="true">
                        {sticker.icon}
                      </span>
                      <div>
                        <h3 className="nfc-sticker-title">
                          <span className="nfc-sticker-code">{sticker.code}</span>
                          {sticker.title}
                        </h3>
                      </div>
                    </div>
                    <span className="nfc-sticker-cat">{sticker.category}</span>
                  </div>

                  <div className="nfc-sticker-meta">
                    <p>
                      <strong>📍 建议贴放：</strong>
                      {sticker.placement}
                    </p>
                    <p>
                      <strong>⚡ 感应效果：</strong>
                      {sticker.triggerDesc}
                    </p>
                    <p>
                      <strong>🛡️ 硬件提示：</strong>
                      {sticker.antiMetalTip}
                    </p>
                  </div>

                  <label className="nfc-bind-label">
                    <span>🎯 自定义绑定动作 / 唤醒模式：</span>
                    <select
                      className="nfc-bind-select"
                      value={chosenOpt.id}
                      onChange={(e) => updateBinding(sticker.key, e.target.value)}
                      data-testid={`nfc-select-${sticker.key}`}
                    >
                      {sticker.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="nfc-uri-box" data-testid={`nfc-uri-${sticker.key}`}>
                    {fullUrl}
                  </div>

                  <div className="nfc-card-actions">
                    <button
                      type="button"
                      className="nfc-action-btn"
                      onClick={() => copyStickerUrl(sticker)}
                      data-testid={`nfc-copy-${sticker.key}`}
                    >
                      {isCopied ? "✅ 已复制" : "📋 复制链接"}
                    </button>
                    <button
                      type="button"
                      className="nfc-action-btn is-write"
                      onClick={() => writeViaWebNfc(sticker)}
                      data-testid={`nfc-write-${sticker.key}`}
                    >
                      📲 写入贴纸
                    </button>
                    <button
                      type="button"
                      className="nfc-action-btn is-test"
                      onClick={() => simulateTap(sticker)}
                      data-testid={`nfc-test-${sticker.key}`}
                    >
                      ⚡ 模拟碰一碰
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
}
