"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Play,
  Film,
  Image as ImageIcon,
  Repeat,
  X,
  Smartphone,
  BookOpen
} from "lucide-react";
import { ExerciseMedia, EXERCISE_MEDIA_VERSION } from "@/components/ExerciseMedia";
import { useCoachVideoAccess } from "@/features/programs/access";
import { assetPath } from "@/lib/shared/basePath";
import { getCoachAVideoBySlug, toStandardDemoVideo, posterUrlFor, type CoachVideoMeta } from "@/lib/shared/coachVideo";

export function CoachVideoPlayer({
  video,
  availableVideos,
  onSelectVideo,
  cardUrl,
  regressionVideo,
  compact = false,
  onExpandModal
}: {
  video: CoachVideoMeta;
  availableVideos?: CoachVideoMeta[];
  onSelectVideo?: (v: CoachVideoMeta) => void;
  cardUrl?: string;
  regressionVideo?: CoachVideoMeta | null;
  compact?: boolean;
  onExpandModal?: () => void;
}) {
  const [mediaDurations, setMediaDurations] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<"mp4" | "loop" | "card" | "regression">("mp4");
  const [fitMode, setFitMode] = useState<"card" | "original">("card");
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [speed, setSpeed] = useState<1 | 0.75 | 0.5>(1);
  const [collapsed, setCollapsed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const theaterVideoRef = useRef<HTMLVideoElement | null>(null);
  const [mounted, setMounted] = useState(false);

  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const [preferStandard, setPreferStandard] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const adaptForTier = (v: CoachVideoMeta): CoachVideoMeta => {
    if (!canViewCoachRealVideo || preferStandard) {
      return toStandardDemoVideo(v);
    }
    return getCoachAVideoBySlug(v.slug) ?? v;
  };

  const tierVideo = adaptForTier(video);
  const tierRegressionVideo = regressionVideo ? adaptForTier(regressionVideo) : null;
  const tierAvailableVideos = availableVideos?.map((v) =>
    !canViewCoachRealVideo ? toStandardDemoVideo(v) : getCoachAVideoBySlug(v.slug) ?? v
  );
  const hasCoachATwin = canViewCoachRealVideo && Boolean(getCoachAVideoBySlug(video.slug));

  const activeVideo = mode === "regression" && tierRegressionVideo ? tierRegressionVideo : tierVideo;
  const isStandardDemo = activeVideo.sourceType === "standard-demo";
  const blockedRealVideo = !canViewCoachRealVideo && activeVideo.sourceType === "coach-a";
  const hasSpokenAudio = activeVideo.hasAudio !== false && !isStandardDemo;
  const isLandscape = activeVideo.aspect === "16:9";
  const mp4Src = `${assetPath(activeVideo.mp4Url)}?v=${EXERCISE_MEDIA_VERSION}`;

  const durationLabel = mediaDurations[mp4Src] ? ` · ${Math.round(mediaDurations[mp4Src] * 10) / 10}s` : "";

  const allStandardInGroup =
    tierAvailableVideos && tierAvailableVideos.length > 0 && tierAvailableVideos.every((v) => v.sourceType === "standard-demo");
  const hasMixedSources =
    tierAvailableVideos &&
    tierAvailableVideos.length > 1 &&
    tierAvailableVideos.some((v) => v.sourceType === "standard-demo") &&
    tierAvailableVideos.some((v) => v.sourceType !== "standard-demo");
  const switchRowLabel = allStandardInGroup
    ? "标准动作示范切换："
    : hasMixedSources
      ? "动作视频示范切换："
      : "本器械教练视频：";

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    if (theaterVideoRef.current) {
      theaterVideoRef.current.playbackRate = speed;
    }
  }, [speed, mp4Src, mode, theaterOpen]);

  useEffect(() => {
    if (!theaterOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setTheaterOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [theaterOpen]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    for (const el of [videoRef.current, theaterVideoRef.current]) {
      if (el) {
        el.muted = next;
        if (!next && el.paused) {
          el.play().catch(() => {});
        }
      }
    }
  }

  function cycleSpeed() {
    const next: 1 | 0.75 | 0.5 = speed === 1 ? 0.75 : speed === 0.75 ? 0.5 : 1;
    setSpeed(next);
    for (const el of [videoRef.current, theaterVideoRef.current]) {
      if (el) el.playbackRate = next;
    }
  }

  function openTheaterModal() {
    if (videoRef.current && theaterVideoRef.current) {
      theaterVideoRef.current.currentTime = videoRef.current.currentTime;
    }
    setTheaterOpen(true);
  }

  function requestNativeFullscreen(targetEl: HTMLVideoElement | null) {
    const el = targetEl as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el?.webkitEnterFullscreen) {
      el.webkitEnterFullscreen();
    }
  }

  const theaterModal =
    mounted && theaterOpen
      ? createPortal(
          <div
            className="cvp-theater-backdrop"
            data-testid="coach-video-theater-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeVideo.title} 不裁切原视频尺寸全屏播放`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setTheaterOpen(false);
            }}
          >
            <div className={`cvp-theater-dialog${isLandscape ? " is-landscape" : ""}`}>
              <div className="cvp-theater-header">
                <div className="cvp-theater-title-group">
                  <span className={`cvp-badge${isStandardDemo ? " is-standard" : ""}`}>
                    <Play size={14} fill="currentColor" />{" "}
                    {isStandardDemo
                      ? `${activeVideo.badgeLabel} · ${activeVideo.aspect} 原尺寸${durationLabel}`
                      : `${activeVideo.badgeLabel} · 9:16 不裁切原尺寸${durationLabel}`}
                  </span>
                  <strong className="cvp-theater-title">{activeVideo.title}</strong>
                </div>
                <div className="cvp-theater-header-actions">
                  <button
                    type="button"
                    className="cvp-theater-native-btn"
                    onClick={() => requestNativeFullscreen(theaterVideoRef.current)}
                    title="调用系统全屏播放器"
                  >
                    <Maximize2 size={14} /> 系统全屏
                  </button>
                  <button
                    type="button"
                    className="cvp-theater-close"
                    data-testid="coach-video-theater-close"
                    onClick={() => setTheaterOpen(false)}
                    aria-label="关闭全屏视频"
                  >
                    <X size={16} /> 关闭
                  </button>
                </div>
              </div>

              {tierAvailableVideos && tierAvailableVideos.length > 1 && onSelectVideo ? (
                <div className="cvp-theater-switch-row">
                  <span>{switchRowLabel}</span>
                  {tierAvailableVideos.map((v) => (
                    <button
                      key={v.slug}
                      type="button"
                      className={`cvp-switch-pill${v.slug === video.slug && mode !== "regression" ? " is-current" : ""}`}
                      onClick={() => {
                        setMode("mp4");
                        onSelectVideo(v);
                      }}
                    >
                      {v.title}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="cvp-theater-stage">
                <video
                  key={`theater-${mp4Src}`}
                  ref={theaterVideoRef}
                  src={mp4Src}
                  poster={`${assetPath(posterUrlFor(activeVideo))}?v=${EXERCISE_MEDIA_VERSION}`}
                  className={`cvp-theater-video${isLandscape ? " is-landscape" : ""}`}
                  data-testid="coach-video-theater-element"
                  controls
                  playsInline
                  autoPlay
                  loop
                  muted={hasSpokenAudio ? muted : true}
                  preload="metadata"
                  onLoadedMetadata={event => {
                    const duration = event.currentTarget.duration;
                    if (Number.isFinite(duration) && duration > 0) setMediaDurations(previous => ({ ...previous, [mp4Src]: duration }));
                  }}
                />
              </div>

              <div className="cvp-theater-footer">
                <p className="cvp-theater-summary">{activeVideo.summary}</p>
                <div className="cvp-controls">
                  {hasSpokenAudio ? (
                    <button
                      type="button"
                      className={`cvp-ctrl-btn${!muted ? " is-unmuted" : ""}`}
                      onClick={toggleMute}
                    >
                      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      {muted ? "开启教练原声讲解" : "原声讲解播放中"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="cvp-ctrl-btn"
                    onClick={cycleSpeed}
                  >
                    {speed === 1 ? "1.0x 常速" : `${speed}x 慢放`}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  if (blockedRealVideo) return null;

  return (
    <div
      className={`cvp-card${compact ? " is-compact" : ""}${collapsed ? " is-collapsed" : ""}${fitMode === "original" ? " is-original-ratio" : ""}${isLandscape ? " is-landscape" : ""}${isStandardDemo ? " is-standard-demo" : ""}`}
      data-testid="coach-video-player"
      data-fit-mode={fitMode}
      data-source-type={activeVideo.sourceType}
    >
      <div className="cvp-head">
        <div className="cvp-title-row">
          <span
            className={`cvp-badge${isStandardDemo ? " is-standard" : ""}`}
            data-testid="coach-video-badge"
          >
            <Play size={14} fill="currentColor" />{" "}
            {isStandardDemo
              ? `${activeVideo.badgeLabel}${durationLabel}`
              : `教练实拍${durationLabel}`}
          </span>
          <strong className="cvp-title">{activeVideo.title}</strong>
          <div className="cvp-head-actions">
            <button
              type="button"
              className="cvp-collapse-btn"
              data-testid="cvp-collapse-toggle"
              onClick={() => setCollapsed((v) => !v)}
            >
              {collapsed ? "展开视频 ▾" : "收起 ▴"}
            </button>
          </div>
        </div>

        {!collapsed ? (
          <div className="cvp-tabs" role="tablist" aria-label="示范模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "mp4"}
              data-testid="cvp-tab-mp4"
              className={`cvp-tab${mode === "mp4" ? " is-active" : ""}`}
              onClick={() => setMode("mp4")}
            >
              <Film size={14} /> 完整视频
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "loop"}
              data-testid="cvp-tab-loop"
              className={`cvp-tab${mode === "loop" ? " is-active" : ""}`}
              onClick={() => setMode("loop")}
            >
              <Repeat size={14} /> 动图
            </button>
            {cardUrl ? (
              <button
                type="button"
                role="tab"
                aria-selected={mode === "card"}
                data-testid="cvp-tab-card"
                className={`cvp-tab${mode === "card" ? " is-active" : ""}`}
                onClick={() => setMode("card")}
              >
                <ImageIcon size={14} /> 图解
              </button>
            ) : null}
            {tierRegressionVideo ? (
              <button
                type="button"
                role="tab"
                aria-selected={mode === "regression"}
                data-testid="cvp-tab-regression"
                className={`cvp-tab${mode === "regression" ? " is-active" : ""}`}
                onClick={() => setMode("regression")}
              >
                退阶：{tierRegressionVideo.title}
              </button>
            ) : null}
            {hasCoachATwin ? (
              <button
                type="button"
                data-testid="cvp-tab-source-toggle"
                className={`cvp-tab${preferStandard ? " is-active" : ""}`}
                onClick={() => {
                  setMode("mp4");
                  setPreferStandard((prev) => !prev);
                }}
                title="内测专属：在教练实拍与 3D 肌群标准示范之间切换"
              >
                {preferStandard ? "切回实拍" : "3D示范"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {!collapsed && tierAvailableVideos && tierAvailableVideos.length > 1 && onSelectVideo ? (
        <div className="cvp-switch-row" role="group" aria-label="本器械动作视频切换">
          <span className="cvp-switch-label">{switchRowLabel}</span>
          {tierAvailableVideos.map((v) => (
            <button
              key={v.slug}
              type="button"
              data-testid={`cvp-switch-${v.slug}`}
              className={`cvp-switch-pill${v.slug === video.slug && mode !== "regression" ? " is-current" : ""}${v.sourceType === "standard-demo" ? " is-standard-pill" : ""}`}
              onClick={() => {
                setMode("mp4");
                onSelectVideo(v);
              }}
            >
              {v.title}
            </button>
          ))}
        </div>
      ) : null}

      {!collapsed ? (
        <div className="cvp-stage" data-testid="coach-video-stage">
          {mode === "mp4" || mode === "regression" ? (
            <>
              <video
                key={mp4Src}
                ref={videoRef}
                src={mp4Src}
                poster={`${assetPath(posterUrlFor(activeVideo))}?v=${EXERCISE_MEDIA_VERSION}`}
                className="cvp-video"
                data-testid="coach-video-element"
                controls
                playsInline
                autoPlay
                loop
                muted={hasSpokenAudio ? muted : true}
                preload="metadata"
                  onLoadedMetadata={event => {
                    const duration = event.currentTarget.duration;
                    if (Number.isFinite(duration) && duration > 0) setMediaDurations(previous => ({ ...previous, [mp4Src]: duration }));
                  }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickY = e.clientY - rect.top;
                  if (clickY < rect.height - 44) {
                    e.preventDefault();
                    openTheaterModal();
                  }
                }}
              />
              {/* Compact Floating Stage Control Bar (replaces the cluttered 5-button second footer row) */}
              <div className="cvp-stage-floating-bar">
                {hasSpokenAudio ? (
                  <button
                    type="button"
                    className={`cvp-float-pill${!muted ? " is-active" : ""}`}
                    data-testid="coach-video-mute-toggle"
                    onClick={toggleMute}
                  >
                    {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    {muted ? "原声" : "有声"}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="cvp-float-pill"
                  data-testid="coach-video-speed"
                  onClick={cycleSpeed}
                >
                  {speed}x
                </button>
                <button
                  type="button"
                  className={`cvp-float-pill${fitMode === "original" ? " is-active" : ""}`}
                  data-testid="coach-video-fit-toggle"
                  onClick={() => setFitMode((prev) => (prev === "card" ? "original" : "card"))}
                >
                  {fitMode === "card" ? <Smartphone size={14} /> : <Minimize2 size={14} />}
                  {fitMode === "card" ? (isLandscape ? "横屏" : "竖屏") : "紧凑"}
                </button>
                {onExpandModal ? (
                  <button
                    type="button"
                    className="cvp-float-pill"
                    data-testid="coach-video-sheet-btn"
                    onClick={onExpandModal}
                  >
                    <BookOpen size={14} /> 要点
                  </button>
                ) : null}
                <button
                  type="button"
                  className="cvp-float-pill is-active"
                  data-testid="coach-video-fullscreen"
                  onClick={openTheaterModal}
                >
                  <Maximize2 size={14} /> 全屏
                </button>
              </div>
            </>
          ) : mode === "loop" ? (
            <div className="cvp-media-box" onClick={openTheaterModal} style={{ cursor: "zoom-in" }}>
              <ExerciseMedia url={activeVideo.gifUrl} alt={`${activeVideo.title} 循环动图`} eager />
            </div>
          ) : cardUrl ? (
            <div className="cvp-media-box is-card">
              <ExerciseMedia url={cardUrl} alt={`${activeVideo.title} 步骤分解图解`} eager />
            </div>
          ) : null}
        </div>
      ) : null}
      {theaterModal}
    </div>
  );
}
