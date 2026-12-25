import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output } from "mediabunny";
import { characterIconUrl } from "@/components/memcard/CharacterIcon";
import { ON_STAGE_BACKGROUND, PINK_TEXT } from "@/theme/tokens";
import type { Scene } from "@/vite-env";
import { cameraFor } from "./camera";
import { ScenePicture, THEM } from "./ScenePicture";
import { STAGES } from "./stages";

const WIDTH = 854;
const HEIGHT = 480;
const FPS = 60;
const BITRATE = 10_000_000;
/** Discord takes up to 50 MB. A clip long enough to pass this gets a lower bitrate. */
const MAX_BYTES = 45_000_000;

/** The percents, laid out like the ones in the player. */
const PERCENT = { width: 120, height: 40, margin: 12, radius: 10, icon: 26, gap: 8, font: '700 22px "DM Sans", system-ui, sans-serif' };

type Icon = ImageBitmap | null;

async function loadIcon(ckind: number, costume: number): Promise<Icon> {
  for (const c of [costume, 0]) {
    const url = characterIconUrl(ckind, c);
    const file = url ? await fetch(url).catch(() => null) : null;
    if (file?.ok) return createImageBitmap(await file.blob());
  }
  return null;
}

function drawPercent(ctx: CanvasRenderingContext2D, x: number, icon: Icon, value: number, color: string) {
  const { width, height, margin, radius, gap, font } = PERCENT;
  const y = HEIGHT - margin - height;
  ctx.fillStyle = ON_STAGE_BACKGROUND;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
  ctx.font = font;
  const text = `${value}%`;
  const left = x + (width - (PERCENT.icon + gap + ctx.measureText(text).width)) / 2;
  ctx.imageSmoothingEnabled = false;
  if (icon) ctx.drawImage(icon, left, y + (height - PERCENT.icon) / 2, PERCENT.icon, PERCENT.icon);
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + PERCENT.icon + gap, y + height / 2 + 1);
}

/** The whole clip as a 480p MP4: the stage, the characters and their percents, and nothing else from the player. */
export async function exportVideo(scene: Scene): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const [you, them] = await Promise.all([loadIcon(scene.hmn, scene.hmnCostume), loadIcon(scene.cpu, scene.cpuCostume)]);
  await document.fonts.load(PERCENT.font).catch(() => []);
  const cameras = cameraFor(scene.frames, WIDTH / HEIGHT);

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const bitrate = Math.min(BITRATE, (MAX_BYTES * 8 * FPS) / scene.frames.length);
  const video = new CanvasSource(canvas, { codec: "avc", bitrate });
  output.addVideoTrack(video, { frameRate: FPS });

  const holder = document.createElement("div");
  const root = createRoot(holder);
  try {
    await output.start();
    for (const [at, frame] of scene.frames.entries()) {
      flushSync(() => root.render(createElement(ScenePicture, { scene, at, camera: cameras[at], width: WIDTH, height: HEIGHT })));
      const picture = new Image();
      picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(holder.innerHTML)}`;
      await picture.decode();
      ctx.fillStyle = STAGES[scene.stage]?.colors.sky ?? "#000";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(picture, 0, 0);
      drawPercent(ctx, PERCENT.margin, you, frame.percents[0], PINK_TEXT);
      drawPercent(ctx, WIDTH - PERCENT.margin - PERCENT.width, them, frame.percents[1], THEM);
      await video.add(at / FPS, 1 / FPS);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    root.unmount();
  }
  return new Uint8Array(target.buffer!);
}
