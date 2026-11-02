import { getCoachAVideoBySlug, toStandardDemoVideo, type CoachVideoMeta } from "@/lib/shared/coachVideo";

/**
 * Honest label for the gym video bar, from the clip the player will actually show
 * (same tier rule as CoachVideoPlayer). coach-a = 谭成义 real-person clips;
 * standard-demo = rendered figure with highlighted muscles (docs/media-sources.md).
 */
export function demoBadgeLabel(
  video: CoachVideoMeta | null | undefined,
  canViewCoachRealVideo: boolean,
  isOwnExercise: boolean
): string | null {
  if (!video) return null;
  if (!isOwnExercise) return "参考示范 · 非本动作";
  const shown = canViewCoachRealVideo ? getCoachAVideoBySlug(video.slug) ?? video : toStandardDemoVideo(video);
  if (shown.sourceType === "coach-a") return "教练实拍示范";
  return shown.badgeLabel || "标准动作示范";
}
