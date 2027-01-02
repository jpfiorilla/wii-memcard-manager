import { Fragment, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output } from "mediabunny";
import { characterIconUrl } from "@/components/memcard/CharacterIcon";
import { ON_STAGE_BACKGROUND, PINK, PINK_TEXT } from "@/theme/tokens";
import type { Scene } from "@/vite-env";
import { cameraFor, camerasWithRoom, coveredBy } from "./camera";
import { Controller } from "./Controller";
import { THEM } from "./colors";
import { roomWhilePlaying, sentAt } from "./hitstun";
import { driftsAt, type Drift } from "./drift";
import { DriftMarks } from "./DriftMarks";
import { fade, type Faded } from "./driftFade";
import { floatsAt, type Float } from "./float";
import { FloatMarks } from "./FloatMarks";
import { WeaveMarks } from "./WeaveMarks";
import { stuckAt, threatsAt, type Stuck, type Threat } from "./weave";
import { RiseMarks } from "./RiseMarks";
import { risesAt, type Rise } from "./rises";
import { DiStickMark } from "./DiStickMark";
import { diSticks } from "./diStick";
import { WhereTo } from "./HitstunMarks";
import { ScenePicture } from "./ScenePicture";
import type { Part } from "./part";
import { LCANCEL_SIZE, lCancelTags } from "./lCancel";
import { PLUS_SIZE, plusTag } from "./plusMinus";
import { USUAL_WIDTH } from "./StageMarks";
import { percentShake } from "./frameCount";
import { FRAME_DATA_FONTS, LANES_HEIGHT, STRIP, drawLanes, drawStrip } from "./frameData";
import { STAGES } from "./stages";
import type { DiMode, DriftMode, FrameDataMode } from "./useSavedToggle";

/** 73:60, the shape Melee is. */
const WIDTH = 584;
const HEIGHT = 480;
const FPS = 60;
const BITRATE = 10_000_000;
/** Discord takes up to 50 MB. A clip long enough to pass this gets a lower bitrate. */
const MAX_BYTES = 45_000_000;

/** The percents, laid out like the ones in the player. */
const PERCENT = { width: 120, height: 40, margin: 12, radius: 10, icon: 26, gap: 8, font: '700 22px "DM Sans", system-ui, sans-serif' };

/** What goes above the percents starts here, from the bottom. */
const ABOVE_PERCENTS = 60;
const CONTROLLER = { width: 168, height: 88 };
const GAP = 8;

type Icon = ImageBitmap | null;

async function loadIcon(ckind: number, costume: number): Promise<Icon> {
  for (const c of [costume, 0]) {
    const url = characterIconUrl(ckind, c);
    const file = url ? await fetch(url).catch(() => null) : null;
    if (file?.ok) return createImageBitmap(await file.blob());
  }
  return null;
}

/** The same few pictures for the whole video, and only read again when they changed: a controller often hasn't. */
async function toImage(image: HTMLImageElement, svg: Element) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  if (image.src === src) return image;
  image.src = src;
  await image.decode();
  return image;
}

function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  ctx.fillStyle = ON_STAGE_BACKGROUND;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, PERCENT.radius);
  ctx.fill();
}

function drawPercent(ctx: CanvasRenderingContext2D, x: number, icon: Icon, value: number, color: string, shake: [x: number, y: number]) {
  const { width, height, margin, gap, font } = PERCENT;
  const y = HEIGHT - margin - height;
  drawBox(ctx, x, y, width, height);
  ctx.font = font;
  const text = `${value}%`;
  const left = x + (width - (PERCENT.icon + gap + ctx.measureText(text).width)) / 2;
  ctx.imageSmoothingEnabled = false;
  if (icon) ctx.drawImage(icon, left, y + (height - PERCENT.icon) / 2, PERCENT.icon, PERCENT.icon);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + PERCENT.icon + gap + shake[0], y + height / 2 + 1 + shake[1]);
}

/** In the canvas's own font, which a picture made of SVG doesn't have. */
const plusFont = (size: number) => `700 ${size}px "DM Sans", system-ui, sans-serif`;

type Tag = { text: string; color: string; x: number; y: number; size: number; opacity: number };

/** Words on the stage, where StageText puts them in the player. */
function drawTags(ctx: CanvasRenderingContext2D, camera: string, scale: number, tags: Tag[]) {
  const [left, top, width] = camera.split(" ").map(Number);
  const zoom = WIDTH / width;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.8 * scale * zoom;
  ctx.strokeStyle = "#0b0716";
  for (const { text, color, x, y, size, opacity } of tags) {
    ctx.font = plusFont(size * scale * zoom);
    ctx.fillStyle = color;
    const spot = [(x - left) * zoom, (-y - top) * zoom] as const;
    ctx.globalAlpha = opacity;
    ctx.strokeText(text, ...spot);
    ctx.fillText(text, ...spot);
  }
  ctx.globalAlpha = 1;
}

/** Plus/minus and missed L-cancels. */
function drawPlus(ctx: CanvasRenderingContext2D, scene: Scene, at: number, camera: string, scale: number, covered: number) {
  const colorOf = (who: "you" | "them") => (who === "you" ? PINK_TEXT : THEM);
  const plus = plusTag(scene, at, camera, scale);
  const tags = lCancelTags(scene, at, camera, scale, covered, plus).map(({ text, x, y, who }): Tag => ({ text, x, y, color: colorOf(who), size: LCANCEL_SIZE, opacity: 1 }));
  if (plus) tags.push({ text: plus.text, x: plus.x, y: plus.y, color: colorOf(plus.who), size: PLUS_SIZE, opacity: plus.opacity });
  drawTags(ctx, camera, scale, tags);
}

type Extras = { hitboxes: boolean; di?: DiMode; drift?: DriftMode; inputs: boolean; frameData: FrameDataMode | null; plus?: boolean; part?: Part | null; /** From 0 to 1, every so often. */ onProgress?: (done: number) => void };

/** The clip, or part of it, as a 480p MP4: the stage, the characters and their percents, and only the extras you ask for. */
export async function exportVideo(scene: Scene, { hitboxes, di = "off", drift = "off", inputs, frameData, plus = true, part, onProgress }: Extras): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const [you, them] = await Promise.all([loadIcon(scene.hmn, scene.hmnCostume), loadIcon(scene.cpu, scene.cpuCostume)]);
  await Promise.all([PERCENT.font, ...FRAME_DATA_FONTS].map((font) => document.fonts.load(font))).catch(() => []);
  const { states } = scene;
  const shown = states ? frameData : null;
  const frameDataHeight = shown === "clip" ? LANES_HEIGHT : shown ? STRIP.height : 0;
  // Framed like the player, which goes by the whole clip either way.
  const covered = coveredBy(inputs && Boolean(scene.frames[0].inputs), shown);
  const usual = cameraFor(scene.frames, WIDTH / HEIGHT, covered);
  const showsDi = di !== "off" && Boolean(states);
  const cameras = showsDi ? camerasWithRoom(usual, roomWhilePlaying(scene, di === "stick"), WIDTH / HEIGHT) : usual;

  const { from, to } = part ?? { from: 0, to: scene.frames.length };

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  // It has to be a whole number.
  const bitrate = Math.min(BITRATE, Math.floor((MAX_BYTES * 8 * FPS) / (to - from)));
  const video = new CanvasSource(canvas, { codec: "avc", bitrate });
  output.addVideoTrack(video, { frameRate: FPS });

  const holder = document.createElement("div");
  const images: HTMLImageElement[] = [];
  const root = createRoot(holder);
  try {
    await output.start();
    let drifts: Faded<Drift>[] = [];
    let floats: Faded<Float>[] = [];
    let threats: Faded<Threat>[] = [];
    let stuck: Faded<Stuck>[] = [];
    let rises: Faded<Rise>[] = [];
    for (let at = from; at < to; at++) {
      const frame = scene.frames[at];
      const held = (inputs && frame.inputs) || [];
      const ahead = showsDi ? sentAt(scene, at) : [];
      if (drift !== "off") {
        drifts = fade(drifts, driftsAt(scene, at), 1000 / FPS);
        floats = fade(floats, floatsAt(scene, at), 1000 / FPS);
        threats = fade(threats, threatsAt(scene, at), 1000 / FPS);
        stuck = fade(stuck, stuckAt(scene, at), 1000 / FPS);
      }
      if (drift === "jumps") rises = fade(rises, risesAt(scene, at), 1000 / FPS);
      const scale = Math.max(1, Number(cameras[at].split(" ")[2]) / USUAL_WIDTH);
      const sticks = di !== "stick" ? [] : diSticks(scene, at, ahead, cameras[at], scale, plus ? plusTag(scene, at, cameras[at], scale) : null);
      flushSync(() =>
        root.render(
          createElement(
            Fragment,
            null,
            createElement(ScenePicture, { scene, at, camera: cameras[at], showsHitboxes: hitboxes, width: WIDTH, height: HEIGHT, behind: createElement(Fragment, null, rises.length > 0 && createElement(RiseMarks, { rises, scale }), drifts.length > 0 && createElement(DriftMarks, { drifts, scale, isPaused: false }), threats.length + stuck.length > 0 && createElement(WeaveMarks, { threats, stuck, scale }), floats.length > 0 && createElement(FloatMarks, { floats, scale }), ahead.length > 0 && createElement(WhereTo, { scene, ahead, scale })) }, ...sticks.map((mark, key) => createElement(DiStickMark, { key, mark, scale }))),
            ...held.map((input, i) => input && createElement(Controller, { key: i, input, label: i ? "them" : "you" })),
          ),
        ),
      );
      const [picture, ...controllers] = await Promise.all([...holder.children].map((svg, i) => toImage((images[i] ??= new Image()), svg)));
      ctx.fillStyle = STAGES[scene.stage]?.colors.sky ?? "#000";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(picture, 0, 0);
      if (plus) drawPlus(ctx, scene, at, cameras[at], scale, covered);
      const sides = held.flatMap((input, i) => (input ? [i ? WIDTH - PERCENT.margin - CONTROLLER.width : PERCENT.margin] : []));
      for (const [i, controller] of controllers.entries()) {
        const y = HEIGHT - ABOVE_PERCENTS - (frameDataHeight && frameDataHeight + GAP) - CONTROLLER.height;
        drawBox(ctx, sides[i], y, CONTROLLER.width, CONTROLLER.height);
        ctx.drawImage(controller, sides[i], y);
      }
      const y = HEIGHT - ABOVE_PERCENTS - frameDataHeight;
      if (states && shown === "move") {
        drawStrip(ctx, states[0], at, { x: PERCENT.margin, y }, PINK);
        drawStrip(ctx, states[1], at, { x: WIDTH - PERCENT.margin - STRIP.width, y }, THEM);
      } else if (states && shown === "clip") {
        drawLanes(ctx, states, at, scene.frames.length, { x: PERCENT.margin, y }, WIDTH - PERCENT.margin * 2);
      }
      drawPercent(ctx, PERCENT.margin, you, frame.percents[0], PINK_TEXT, percentShake(scene.frames, at, 0));
      drawPercent(ctx, WIDTH - PERCENT.margin - PERCENT.width, them, frame.percents[1], THEM, percentShake(scene.frames, at, 1));
      await video.add((at - from) / FPS, 1 / FPS);
      if ((at - from) % 30 === 0) onProgress?.((at - from) / (to - from));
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
