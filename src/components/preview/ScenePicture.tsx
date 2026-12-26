import { useId, type ReactNode } from "react";
import type { Scene } from "@/vite-env";
import { PINK } from "@/theme/tokens";
import { isWithin, stateAt } from "./frameCount";
import { STAGES, type StageShape } from "./stages";

const YOU = PINK;
export const THEM = "#7cc4ff";
const OUTLINE = "#0b0716";
export const HITBOX = "#ffc145";
/** Also hitboxes that connected. */
export const HITSTUN = "#ff9147";
export const INVUL = "#5fe39a";

/** How deep the surface goes, and the depth below which it's all body (so no surface shows down the sides). */
const SURFACE_DEPTH = 3.5;
const BODY_FROM = 8;

/** Seven dashes that start and end on a whole one, whatever the platform's width. */
const DASHES = { pathLength: 26, strokeDasharray: "2 2" };

function Stage({ stage }: { stage: StageShape }) {
  const id = useId();
  const { surface, body, platforms } = stage.colors;
  return (
    <>
      <clipPath id={`${id}top`}>
        <rect x={-200} y={-BODY_FROM - 4} width={400} height={200} />
      </clipPath>
      <clipPath id={`${id}ground`}>
        <polygon points={stage.ground} />
      </clipPath>
      <polygon points={stage.ground} fill={surface} clipPath={`url(#${id}top)`} />
      <g clipPath={`url(#${id}ground)`} fill={body}>
        <polygon points={stage.ground} transform={`translate(0 ${-SURFACE_DEPTH})`} />
        <rect x={-200} y={-200} width={400} height={200 - BODY_FROM} />
      </g>
      {stage.platforms.map(([l, r, y]) => (
        <line key={`${l}`} x1={l} x2={r} y1={y} y2={y} stroke={platforms} strokeWidth={1.2} {...(stage.moving && y < 40 && DASHES)} />
      ))}
    </>
  );
}

/** Can't be hit right now: hollow, with a dotted edge. */
const INVUL_LOOK = { fillOpacity: 0.12, strokeWidth: 4.5, strokeDasharray: "11 8" };

/** How long a double jump's ring lasts (electron/main/preview/scene.ts), and how flat it lies. */
const RING_FRAMES = 18;
const RING_TILT = 0.28;

type ScenePictureProps = {
  scene: Scene;
  /** The frame to show. */
  at: number;
  /** What of the stage is in view, as an SVG viewBox. */
  camera: string;
  showsHitboxes?: boolean;
  width?: number | string;
  height?: number | string;
  /** On top of it all, in game units with up as up. */
  children?: ReactNode;
};

/** One frame of a scenario: the stage, both characters and their projectiles. Exported videos are made of these too. */
export function ScenePicture({ scene, at, camera, showsHitboxes = false, width = "100%", height = "100%", children }: ScenePictureProps) {
  const frame = scene.frames[at];
  const stage = STAGES[scene.stage];
  return (
    <svg width={width} height={height} viewBox={camera} style={{ display: "block" }} aria-hidden>
      <g transform="scale(1 -1)">
        {stage && <Stage stage={stage} />}
        {frame.rings?.map(({ x, y, age }, i) => {
          // Often where a scenario is decided, so it bursts. Only the frame they jump on is filled in, so scrubbing can't miss it.
          if (age === 0) {
            return (
              <g key={i} data-testid="jump-ring">
                <ellipse cx={x} cy={y} rx={14} ry={14 * RING_TILT} fill="none" stroke="#fff" strokeWidth={1.2} />
                <ellipse cx={x} cy={y} rx={9.5} ry={9.5 * RING_TILT} fill="#fff" />
              </g>
            );
          }
          const done = age / RING_FRAMES;
          const width = 14 + 10 * (1 - (1 - done) ** 2);
          return <ellipse key={i} data-testid="jump-ring" cx={x} cy={y} rx={width} ry={width * RING_TILT} fill="none" stroke="#fff" strokeWidth={2 * (1 - done) + 0.3} opacity={0.85 * (1 - done)} />;
        })}
        {frame.sprites.map((s, i) => {
          if (s.isGone) return null;
          const color = s.you ? YOU : THEM;
          return (
            <g key={i}>
              {s.o >= 0 ? (
                <path d={scene.outlines[s.o]} transform={s.t} {...(s.invul ? { "data-testid": "invul", ...INVUL_LOOK, fill: color, stroke: color } : { fill: color, stroke: OUTLINE, strokeWidth: 2 })} />
              ) : (
                <circle cx={s.x} cy={s.y + 7} r={5} fill={color} />
              )}
              {s.shield && <circle cx={s.shield[0]} cy={s.shield[1]} r={s.shield[2]} fill={color} opacity={0.45} />}
            </g>
          );
        })}
        {showsHitboxes &&
          frame.sprites.flatMap((s, i) => {
            const state = s.follower ? undefined : scene.states && stateAt(scene.states[s.you ? 0 : 1], at);
            const color = isWithin(at, state?.connected) ? HITSTUN : HITBOX;
            return (s.hitboxes ?? []).map(([x, y, r], k) => (
              <circle key={`${i}-${k}`} data-testid="hitbox" cx={x} cy={y} r={r} fill={color} fillOpacity={0.4} stroke={color} strokeWidth={0.5} />
            ));
          })}
        {frame.items?.map((it, i) => <circle key={i} cx={it.x} cy={it.y} r={1.6} fill="#ffe28a" />)}
        {children}
      </g>
    </svg>
  );
}
