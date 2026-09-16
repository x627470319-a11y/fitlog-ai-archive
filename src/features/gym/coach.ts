import * as THREE from "three";
import { FRAME_HEIGHT, FRAME_WIDTH, loadHorseFrames, STILL_COACH, type CoachFrame } from "./horseFrames";

export function makeCoach() {
  const model = new THREE.Group(); model.name = "肌肉马教练";
  const canvas = document.createElement("canvas"); canvas.width = FRAME_WIDTH; canvas.height = FRAME_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const sprite = new THREE.Sprite(material); sprite.center.set(0.5, 0);
  sprite.scale.set(1.12, 1.92, 1); model.add(sprite);
  let disposed = false, current: CoachFrame = STILL_COACH;
  let frames: Awaited<ReturnType<typeof loadHorseFrames>> | undefined;
  let repaint: (() => void) | undefined;
  function draw() {
    if (!frames || disposed) return;
    ctx.clearRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    ctx.drawImage(frames[current.clip][current.index], 0, 0);
    texture.needsUpdate = true;
  }
  loadHorseFrames().then(result => { if (!disposed) { frames = result; draw(); repaint?.(); } }).catch(() => {
    if (!disposed) { sprite.visible = false; repaint?.(); }
  });
  return {
    model,
    animate(frame: CoachFrame) {
      if (current.clip === frame.clip && current.index === frame.index) return;
      current = frame; draw();
    },
    onReady(callback: () => void) { repaint = callback; },
    dispose() { disposed = true; repaint = undefined; texture.dispose(); material.dispose(); },
  };
}
