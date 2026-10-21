import { assetPath } from "@/lib/shared/basePath";
import sizes from "@/lib/shared/exerciseMediaSizes.json";

/** Bump when the files in public/exercise-media change (they are cached for a week). */
export const EXERCISE_MEDIA_VERSION = 2;
const SIZES = sizes as unknown as Record<string, [number, number]>;

/**
 * QA2 #5: exercise cards were 400KB+ PNGs. Serve the WebP twin (≈30KB) with the PNG as fallback,
 * lazy-load below the fold and reserve the box (width/height) so cards don't jump or show blank areas.
 */
export function ExerciseMedia({ url, alt, eager = false, sizesAttr = "(min-width: 1024px) 420px, 92vw" }: { url: string; alt: string; eager?: boolean; sizesAttr?: string }) {
  const size = SIZES[url];
  const webp = url.endsWith(".png") ? `${assetPath(url.replace(/\.png$/, ".webp"))}?v=${EXERCISE_MEDIA_VERSION}` : null;
  return (
    <picture>
      {webp ? <source type="image/webp" srcSet={webp} sizes={sizesAttr} /> : null}
      <img
        src={assetPath(url)}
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
