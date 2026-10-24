"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, Maximize2, Play, Film, Image as ImageIcon, Repeat } from "lucide-react";
import { ExerciseMedia, EXERCISE_MEDIA_VERSION } from "@/components/ExerciseMedia";
import { assetPath } from "@/lib/shared/basePath";
import type { CoachVideoMeta } from "@/lib/shared/coachVideo";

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
  const [mode, setMode] = useState<"mp4" | "loop" | "card" | "regression">("mp4");
  const [muted, setMuted] = useState(true);
  const [speed, setSpeed] = useState<1 | 0.75 | 0.5>(1);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeVideo = mode === "regression" && regressionVideo ? regressionVideo : video;
  const mp4Src = `${assetPath(activeVideo.mp4Url)}?v=${EXERCISE_MEDIA_VERSION}`;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed, mp4Src, mode]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    const el = videoRef.current;
    if (el) {
      el.muted = next;
      if (!next && el.paused) {
        el.play().catch(() => {});
      }
    }
  }

  function cycleSpeed() {
    const next: 1 | 0.75 | 0.5 = speed === 1 ? 0.75 : speed === 0.75 ? 0.5 : 1;
    setSpeed(next);
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
  }

  function handleFullscreen() {
    const el = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el?.webkitEnterFullscreen) {
      el.webkitEnterFullscreen();
    } else if (onExpandModal) {
      onExpandModal();
    }
  }

  return (
    <div className={`cvp-card${compact ? " is-compact" : ""}`} data-testid="coach-video-player">
      <div className="cvp-head">
        <div className="cvp-title-row">
          <span className="cvp-badge" data-testid="coach-video-badge">
            <Play size={11} fill="currentColor" /> 名师真人示范 · {activeVideo.durationSec}秒加长版
          </span>
          <strong className="cvp-title">{activeVideo.title}</strong>
        </div>

        <div className="cvp-tabs" role="tablist" aria-label="示范模式切换">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "mp4"}
            data-testid="cvp-tab-mp4"
            className={`cvp-tab${mode === "mp4" ? " is-active" : ""}`}
            onClick={() => setMode("mp4")}
          >
            <Film size={12} /> 完整视频 ({activeVideo.durationSec}s)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "loop"}
            data-testid="cvp-tab-loop"
            className={`cvp-tab${mode === "loop" ? " is-active" : ""}`}
            onClick={() => setMode("loop")}
          >
            <Repeat size={12} /> 9秒循环动图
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
              <ImageIcon size={12} /> 步骤图解
            </button>
          ) : null}
          {regressionVideo ? (
            <button
              type="button"
              role="tab"
              aria-selected={mode === "regression"}
              data-testid="cvp-tab-regression"
              className={`cvp-tab${mode === "regression" ? " is-active" : ""}`}
              onClick={() => setMode("regression")}
            >
              退阶：{regressionVideo.title} ({regressionVideo.durationSec}s)
            </button>
          ) : null}
        </div>
      </div>

      {availableVideos && availableVideos.length > 1 && onSelectVideo ? (
        <div className="cvp-switch-row" role="group" aria-label="本器械名师动作视频切换">
          <span className="cvp-switch-label">本器械名师视频：</span>
          {availableVideos.map((v) => (
            <button
              key={v.slug}
              type="button"
              data-testid={`cvp-switch-${v.slug}`}
              className={`cvp-switch-pill${v.slug === video.slug && mode !== "regression" ? " is-current" : ""}`}
              onClick={() => {
                setMode("mp4");
                onSelectVideo(v);
              }}
            >
              {v.title} ({v.durationSec}s)
            </button>
          ))}
        </div>
      ) : null}

      <div className="cvp-stage" data-testid="coach-video-stage">
        {mode === "mp4" || mode === "regression" ? (
          <video
            key={mp4Src}
            ref={videoRef}
            src={mp4Src}
            poster={`${assetPath(activeVideo.webpUrl)}?v=${EXERCISE_MEDIA_VERSION}`}
            className="cvp-video"
            data-testid="coach-video-element"
            controls
            playsInline
            autoPlay
            loop
            muted={muted}
            preload="auto"
          />
        ) : mode === "loop" ? (
          <div className="cvp-media-box">
            <ExerciseMedia url={activeVideo.gifUrl} alt={`${activeVideo.title} 9秒循环动图`} eager />
          </div>
        ) : cardUrl ? (
          <div className="cvp-media-box is-card">
            <ExerciseMedia url={cardUrl} alt={`${activeVideo.title} 步骤分解图解`} eager />
          </div>
        ) : null}
      </div>

      <div className="cvp-footer">
        <p className="cvp-summary">{activeVideo.summary}</p>
        {mode === "mp4" || mode === "regression" ? (
          <div className="cvp-controls">
            <button
              type="button"
              className={`cvp-ctrl-btn${!muted ? " is-unmuted" : ""}`}
              data-testid="coach-video-mute-toggle"
              onClick={toggleMute}
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              {muted ? "开启名师原声讲解" : "原声讲解播放中"}
            </button>
            <button
              type="button"
              className="cvp-ctrl-btn"
              data-testid="coach-video-speed"
              onClick={cycleSpeed}
              title="切换慢放倍速观察动作细节"
            >
              {speed === 1 ? "1.0x 常速" : `${speed}x 慢放`}
            </button>
            <button
              type="button"
              className="cvp-ctrl-btn"
              data-testid="coach-video-fullscreen"
              onClick={handleFullscreen}
              title="全屏或放大观看"
            >
              <Maximize2 size={13} /> {onExpandModal ? "大图精看" : "全屏"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
