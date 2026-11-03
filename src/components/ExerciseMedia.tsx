import { assetPath } from "@/lib/shared/basePath";
import sizes from "@/lib/shared/exerciseMediaSizes.json";

/** Bump when the files in public/exercise-media change (they are cached for a week). */
export const EXERCISE_MEDIA_VERSION = 5;
const SIZES = sizes as unknown as Record<string, [number, number]>;

/**
 * QA2 #5: exercise cards were 400KB+ PNGs; Coach A demos are animated WebPs with GIF fallback,
 * plus 20-22s MP4 full demonstrations.
 * Serve the WebP twin with PNG/GIF fallback, lazy-load below the fold and reserve the box (width/height).
 */
export function ExerciseMedia({ url, alt, eager = false, sizesAttr = "(min-width: 1024px) 420px, 92vw" }: { url: string; alt: string; eager?: boolean; sizesAttr?: string }) {
  if (url.endsWith(".mp4")) {
    return (
      <video
        src={`${assetPath(url)}?v=${EXERCISE_MEDIA_VERSION}`}
        controls
        playsInline
        autoPlay
        loop
        preload="metadata"
        aria-label={alt}
        style={{ width: "100%", height: "auto", display: "block", borderRadius: 10, background: "var(--block)" }}
      />
    );
  }
  const size = SIZES[url];
  const webp = /\.(png|gif)$/.test(url) ? `${assetPath(url.replace(/\.(png|gif)$/, ".webp"))}?v=${EXERCISE_MEDIA_VERSION}` : null;
  const imgSrc = /\.(png|gif|webp)$/.test(url) ? `${assetPath(url)}?v=${EXERCISE_MEDIA_VERSION}` : assetPath(url);
  return (
    <picture>
      {webp ? <source type="image/webp" srcSet={webp} sizes={sizesAttr} /> : null}
      <img
        src={imgSrc}
        alt={alt}
        width={size?.[0]}
        height={size?.[1]}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        style={{ height: "auto" }}
      />
    </picture>
  );
}
