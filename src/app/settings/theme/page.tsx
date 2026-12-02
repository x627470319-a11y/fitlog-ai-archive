"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, Flame, Palette, Play, Plus, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiPath } from "@/lib/shared/basePath";
import { applyTheme, readActiveTheme, saveThemeToServer } from "@/lib/client/themeClient";
import {
  contrastRatio,
  deriveCustomPalette,
  normalizeHex,
  MUSCLE_STYLES,
  PALETTES,
  PRESET_IDS,
  SKINS,
  type PaletteColors,
  type PaletteId,
  type SkinId,
  type ThemePreference
} from "@/lib/shared/theme";

const CUSTOM_SUGGESTIONS = ["#7C5CFF", "#FF5D8F", "#2BB673", "#FFB020", "#3D7BFF", "#00A3A3"];

export default function ThemeSettingsPage() {
  const [theme, setTheme] = useState<ThemePreference | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [status, setStatus] = useState("");
  const [hexDraft, setHexDraft] = useState("");
  const saveTimer = useRef<number | null>(null);
  const latestChoice = useRef<ThemePreference | null>(null);

  useEffect(() => {
    const current = readActiveTheme();
    setTheme(current);
    setHexDraft(current.customColor);
    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => setLoggedIn(Boolean(data.user)))
      .catch(() => setLoggedIn(false));
    const onTheme = (event: Event) => {
      const next = (event as CustomEvent<ThemePreference>).detail;
      setTheme(next);
      setHexDraft(next.customColor);
    };
    window.addEventListener("fitlog:theme", onTheme);
    return () => window.removeEventListener("fitlog:theme", onTheme);
  }, []);

  function choose(next: ThemePreference, delay = 0) {
    latestChoice.current = next;
    setTheme(next);
    applyTheme(next, loggedIn !== false);
    if (loggedIn === false) {
      setStatus("已保存在本机（登录后会同步到账号）");
      return;
    }
    // loggedIn 为 null（还在确认登录状态）时也尝试保存，未登录会返回 401
    setStatus("保存中…");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveThemeToServer(next)
        .then(() => { if (latestChoice.current === next) setStatus("已保存到账号，换手机登录也会保持"); })
        .catch(() => {
          if (latestChoice.current === next) setStatus(loggedIn ? "同步失败，已先保存在本机" : "已保存在本机（登录后会同步到账号）");
        });
    }, delay);
  }

  if (!theme) return null;
  const customPalette = deriveCustomPalette(theme.customColor);

  return (
    <div className="page-stack theme-settings">
      <Link className="theme-back" href="/settings">
        <ChevronLeft size={16} /> 设置
      </Link>
      <PageHeader title="主题与外观" description="Logo 保持燃记橙；配色和皮肤可以自由组合。" />

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>
              <Palette size={16} /> 配色
            </h2>
            <p>5 套预设，或者挑一个主色自动搭配。</p>
          </div>
        </div>
        <div className="theme-swatch-grid" data-lint-skip data-allow-color>
          {PRESET_IDS.map((id) => (
            <SwatchButton
              key={id}
              active={theme.palette === id}
              name={PALETTES[id].name}
              note={PALETTES[id].note}
              colors={PALETTES[id].c}
              onClick={() => choose({ ...theme, palette: id as PaletteId })}
            />
          ))}
          <SwatchButton
            active={theme.palette === "custom"}
            name="自定义"
            note="选一个主色"
            colors={customPalette}
            onClick={() => choose({ ...theme, palette: "custom" })}
          />
        </div>

        <div className={theme.palette === "custom" ? "theme-custom open" : "theme-custom"}>
          <label className="theme-color-input">
            <span>主色</span>
            <input
              type="color"
              value={theme.customColor.toLowerCase()}
              onChange={(event) => {
                const hex = normalizeHex(event.target.value);
                if (!hex) return;
                setHexDraft(hex);
                choose({ ...theme, palette: "custom", customColor: hex }, 500);
              }}
            />
          </label>
          <label className="theme-hex-input">
            <span>色值</span>
            <input
              value={hexDraft}
              maxLength={7}
              onChange={(event) => {
                setHexDraft(event.target.value);
                const hex = normalizeHex(event.target.value);
                if (hex) choose({ ...theme, palette: "custom", customColor: hex }, 500);
              }}
            />
          </label>
          <div className="theme-suggestions">
            {CUSTOM_SUGGESTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`主色 ${hex}`}
                style={{ background: hex }}
                className={theme.palette === "custom" && theme.customColor === hex ? "active" : ""}
                onClick={() => {
                  setHexDraft(hex);
                  choose({ ...theme, palette: "custom", customColor: hex });
                }}
              />
            ))}
          </div>
          <small className="theme-contrast">
            文字对比度 {contrastRatio(customPalette.text, customPalette.surface).toFixed(1)} : 1 · 按钮文字{" "}
            {contrastRatio(customPalette["on-accent"], customPalette.accent).toFixed(1)} : 1（已自动保证可读）
          </small>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>
              <Sparkles size={16} /> 皮肤
            </h2>
            <p>只换圆角、描边、字重和质感，配色不变。</p>
          </div>
        </div>
        <div className="theme-skin-grid">
          {(Object.keys(SKINS) as SkinId[]).map((id) => (
            <button
              key={id}
              type="button"
              data-skin={id}
              className={theme.skin === id ? "theme-skin-option active" : "theme-skin-option"}
              onClick={() => choose({ ...theme, skin: id })}
            >
              <span className="theme-skin-sample" data-lint-skip>
                <i />
                <b>Aa 1086</b>
              </span>
              <strong>{SKINS[id].name}</strong>
              <small>{SKINS[id].note}</small>
              {theme.skin === id ? <Check className="theme-check" size={16} /> : null}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head"><h2 id="muscle-style-title">训练部位图标</h2></div>
        <div className="theme-muscle-options" role="group" aria-labelledby="muscle-style-title">
          {MUSCLE_STYLES.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={theme.muscleStyle === value}
              onClick={() => choose({ ...theme, muscleStyle: value })}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>实时预览</h2>
            <p>整个 App 已经即时换好，这里是一张样例卡片。</p>
          </div>
        </div>
        <ThemePreviewCard />
      </section>

      {status ? <p className="theme-status" role="status">{status}</p> : null}
    </div>
  );
}

function SwatchButton({
  active,
  name,
  note,
  colors,
  onClick
}: {
  active: boolean;
  name: string;
  note: string;
  colors: PaletteColors;
  onClick: () => void;
}) {
  return (
    <button type="button" className={active ? "theme-swatch active" : "theme-swatch"} onClick={onClick} aria-pressed={active}>
      <span className="theme-swatch-chip" style={{ background: colors.surface }}>
        <i style={{ background: colors.block }} />
        <i style={{ background: colors.accent }} />
        <i style={{ background: colors.page }} />
      </span>
      <strong>{name}</strong>
      <small>{note}</small>
      {active ? <Check className="theme-check" size={16} /> : null}
    </button>
  );
}

function ThemePreviewCard() {
  const days = ["一", "二", "三", "四", "五", "六", "日"];
  return (
    <div className="theme-preview" data-lint-skip data-allow-color>
      <div className="theme-preview-streak">
        <div className="theme-preview-row">
          <strong>本周打卡</strong>
          <span className="theme-pill accent">第 2 周 · 第 3 天</span>
        </div>
        <div className="theme-preview-days">
          {days.map((day, index) => (
            <span key={day} className={index < 2 ? "done" : index === 2 ? "now" : ""}>
              <i>{index < 2 ? <Check size={14} /> : null}</i>
              <b>周{day}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="theme-preview-duo">
        <div className="theme-preview-accent">
          <span>热量收支</span>
          <strong className="num">1086</strong>
          <small>还可以吃 kcal</small>
        </div>
        <div className="theme-preview-block">
          <Flame className="theme-preview-flame" size={34} />
          <strong className="num">23</strong>
          <small>连续天数</small>
        </div>
      </div>
      <div className="theme-preview-card">
        <span className="theme-preview-eyebrow">今天该练什么</span>
        <strong>推日：胸 · 肩 · 三头</strong>
        <div className="theme-preview-tags">
          <span className="theme-pill block">6 个动作</span>
          <span className="theme-pill line">约 55 分钟</span>
        </div>
        <button type="button" className="button secondary full">
          <Play size={16} /> 开始训练
        </button>
        <div className="theme-preview-tags">
          <span className="theme-pill accent">
            <Check size={14} /> 早餐
          </span>
          <span className="theme-pill line">
            <Plus size={14} /> 晚餐
          </span>
        </div>
      </div>
    </div>
  );
}
