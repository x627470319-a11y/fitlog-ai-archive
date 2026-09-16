"use client";
import { useEffect, useRef, useState } from "react";
import { FRAME_HEIGHT, FRAME_WIDTH, loadHorseFrames, type CoachFrame } from "./horseFrames";

export function CoachArtwork({ frame }: { frame: CoachFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadHorseFrames().then(frames => {
      if (cancelled || !canvas.current) return;
      const ctx = canvas.current.getContext("2d")!;
      ctx.clearRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
      ctx.drawImage(frames[frame.clip][frame.index], 0, 0);
      setFailed(false);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [frame]);
  return <span className="gym-coach-art" data-clip={frame.clip} data-frame={frame.index}>
    <canvas ref={canvas} width={FRAME_WIDTH} height={FRAME_HEIGHT} role="img" aria-label="肌肉马教练" />
    {failed ? <span className="gym-coach-error">教练图片暂不可用</span> : null}
  </span>;
}
