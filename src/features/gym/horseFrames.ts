import { assetPath } from "@/lib/shared/basePath";

export type CoachMove = "auto" | "curl" | "stretch";
export type CoachFrame = { clip: "idle" | "curl" | "stretch"; index: number };
export const STILL_COACH: CoachFrame = { clip: "idle", index: 0 };

// Two four-second curls, followed by twelve seconds of stretching.
export function coachFrameAt(seconds: number, move: CoachMove, animated = true): CoachFrame {
  if (!animated) return STILL_COACH;
  const time = Math.max(0, seconds), cycle = time % 20;
  const clip = move === "auto" ? (cycle < 8 ? "curl" : "stretch") : move;
  const local = move === "auto" ? (cycle < 8 ? cycle : cycle - 8) : time;
  return { clip, index: Math.floor(local / (clip === "curl" ? 0.4 : 1.2)) % 10 };
}

export const FRAME_WIDTH = 280;
export const FRAME_HEIGHT = 480;
type Frames = Record<CoachFrame["clip"], HTMLCanvasElement[]>;
let framesPromise: Promise<Frames> | undefined;

function loadImage(file: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("教练图片加载失败"));
    image.src = assetPath(`/gym-assets/horse-coach/${file}.png`);
  });
}

// Prepare supplied sprite sheets for display without modifying the originals.
// Remove edge-connected pale backdrop and detached frame numbers/arrows.
// Enclosed white details remain part of the character.
function extract(image: HTMLImageElement, x: number, y: number, width: number, height: number, gaps: [number, number][] = []) {
  const canvas = document.createElement("canvas");
  canvas.width = FRAME_WIDTH; canvas.height = FRAME_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, x, y, width, height, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  const pixels = ctx.getImageData(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  const data = pixels.data, count = FRAME_WIDTH * FRAME_HEIGHT;
  const background = new Uint8Array(count), queue = new Int32Array(count);
  let head = 0, tail = 0;
  const pale = (i: number) => {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    return Math.min(r, g, b) > 166 && Math.max(r, g, b) - Math.min(r, g, b) < 42;
  };
  function offer(i: number) {
    if (background[i] || !pale(i)) return;
    background[i] = 1; queue[tail++] = i;
  }
  for (let x = 0; x < FRAME_WIDTH; x++) { offer(x); offer(count - FRAME_WIDTH + x); }
  for (let y = 0; y < FRAME_HEIGHT; y++) { offer(y * FRAME_WIDTH); offer((y + 1) * FRAME_WIDTH - 1); }
  // The ground shadow can enclose the pale gap between the legs. Seed that
  // empty corridor too, while keeping the white muzzle and both shoe soles.
  for (let y = Math.floor(FRAME_HEIGHT * 0.70); y < FRAME_HEIGHT; y++) {
    for (let x = Math.floor(FRAME_WIDTH * 0.47); x < FRAME_WIDTH * 0.53; x++) offer(y * FRAME_WIDTH + x);
  }
  for (const [x, y] of gaps) offer(Math.floor(y * FRAME_HEIGHT) * FRAME_WIDTH + Math.floor(x * FRAME_WIDTH));
  function neighbours(i: number, visit: (n: number) => void) {
    if (i % FRAME_WIDTH) visit(i - 1);
    if (i % FRAME_WIDTH < FRAME_WIDTH - 1) visit(i + 1);
    if (i >= FRAME_WIDTH) visit(i - FRAME_WIDTH);
    if (i < count - FRAME_WIDTH) visit(i + FRAME_WIDTH);
  }
  while (head < tail) neighbours(queue[head++], offer);
  const labels = new Int32Array(count); let label = 0, largest = 0, largestSize = 0;
  for (let start = 0; start < count; start++) {
    if (background[start] || labels[start]) continue;
    label++; head = 0; tail = 1; queue[0] = start; labels[start] = label;
    while (head < tail) neighbours(queue[head++], i => {
      if (background[i] || labels[i]) return;
      labels[i] = label; queue[tail++] = i;
    });
    if (tail > largestSize) { largestSize = tail; largest = label; }
  }
  for (let i = 0; i < count; i++) if (labels[i] !== largest) data[i * 4 + 3] = 0;
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

export function loadHorseFrames(): Promise<Frames> {
  if (!framesPromise) framesPromise = Promise.all([loadImage("views"), loadImage("curl"), loadImage("stretch")]).then(([idle, curl, stretch]) => {
    const sheet = (image: HTMLImageElement) => Array.from({ length: 10 }, (_, i) => {
      const starts = [20, 310, 580, 857, 1146];
      const col = i % 5, row = Math.floor(i / 5);
      const gaps: [number, number][] = image === stretch && i === 8
        ? [[0.5, 0.18], [0.5, 0.21]]
        : image === stretch && i === 7 ? [[0.5, 0.65], [0.5, 0.68]] : [];
      return extract(image, starts[col], row ? 564 : 32, 284, 468, gaps);
    });
    return { idle: [extract(idle, 15, 85, 465, 846)], curl: sheet(curl), stretch: sheet(stretch) };
  }).catch(error => { framesPromise = undefined; throw error; });
  return framesPromise;
}
