import type { CSSProperties } from "react";
import { WORDMARK_COMPACT, WORDMARK_DISPLAY, WORDMARK_ORANGE } from "@/lib/shared/wordmark";

type Props = {
  /** Height of the 燃记 glyph box, e.g. 24 or "clamp(40px, 8vw, 64px)". */
  height?: number | string;
  /** "show" always, "hide" never, "desktop" hides FitLog on narrow screens. */
  latin?: "show" | "hide" | "desktop";
  /** "compact" (header lockup, larger FitLog) for small sizes; "display" for big hero/wall uses. */
  variant?: "compact" | "display";
  /** On orange backgrounds the brand dot turns white. */
  onOrange?: boolean;
  className?: string;
  /** Accessible name; pass null when the surrounding element already names it. */
  label?: string | null;
};

/**
 * 燃记 wordmark R2「一点橙」. Letters use currentColor so they follow the palette text colour,
 * the dot stays brand orange #FF5414 (white on orange backgrounds).
 */
export function BrandWordmark({ height = 24, latin = "show", onOrange = false, variant = "compact", className, label = "燃记 FitLog" }: Props) {
  const dot = onOrange ? "#FFFFFF" : WORDMARK_ORANGE;
  const glyphs = variant === "display" ? WORDMARK_DISPLAY : WORDMARK_COMPACT;
  const { cjk, latin: lat } = glyphs.box;
  const style = { "--wm-h": typeof height === "number" ? `${height}px` : height } as CSSProperties;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <span className={`wordmark${latin === "desktop" ? " wordmark-latin-desktop" : ""}${className ? ` ${className}` : ""}`} style={style} {...a11y}>
      <svg className="wordmark-cjk" viewBox={`${cjk.x} ${cjk.y} ${cjk.w} ${cjk.h}`} style={{ aspectRatio: `${cjk.w} / ${cjk.h}` }} aria-hidden="true" focusable="false">
        <path d={glyphs.cjk} fill="currentColor" fillRule="evenodd" />
        <path d={glyphs.dot} fill={dot} fillRule="evenodd" />
      </svg>
      {latin !== "hide" ? (
        <svg className="wordmark-latin" viewBox={`${lat.x} ${lat.y} ${lat.w} ${lat.h}`} style={{ aspectRatio: `${lat.w} / ${lat.h}` }} aria-hidden="true" focusable="false">
          <path d={glyphs.latin} fill="currentColor" fillRule="evenodd" />
        </svg>
      ) : null}
    </span>
  );
}
