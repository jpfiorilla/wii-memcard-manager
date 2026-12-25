import { useId } from "react";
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

type ScenePictureProps = {
  scene: Scene;
  /** The frame to show. */
  at: number;
  /** What of the stage is in view, as an SVG viewBox. */
  camera: string;
  showsHitboxes?: boolean;
  /** Puts a green edge around whoever can't be hit. */
  showsInvul?: boolean;
  width?: number | string;
  height?: number | string;
};

/** One frame of a scenario: the stage, both characters and their projectiles. Exported videos are made of these too. */
export function ScenePicture({ scene, at, camera, showsHitboxes = false, showsInvul = false, width = "100%", height = "100%" }: ScenePictureProps) {
  const frame = scene.frames[at];
  const stage = STAGES[scene.stage];
  return (
    <svg width={width} height={height} viewBox={camera} style={{ display: "block" }} aria-hidden>
      <g transform="scale(1 -1)">
        {stage && <Stage stage={stage} />}
        {frame.rings?.map(({ x, y, age }, i) => {
          // Bold on the frame they jump. After that only a faint trace, so it can't be mistaken for that frame.
          const isJump = age === 0;
          const width = isJump ? 6 : 7 + age * 0.5;
          return (
            <ellipse
              key={i}
              data-testid="jump-ring"
              cx={x}
              cy={y}
              rx={width}
              ry={width * 0.28}
              fill="#fff"
              fillOpacity={isJump ? 0.35 : 0}
              stroke="#fff"
              strokeWidth={isJump ? 1.4 : 0.4}
              opacity={isJump ? 1 : 0.4 - age * 0.05}
            />
          );
        })}
        {frame.sprites.map((s, i) => {
          const color = s.you ? YOU : THEM;
          const isMarked = showsInvul && s.invul;
          return (
            <g key={i}>
              {isMarked && s.o >= 0 && <path data-testid="invul" d={scene.outlines[s.o]} transform={s.t} fill={INVUL} stroke={INVUL} strokeWidth={12} strokeLinejoin="round" />}
              {s.o >= 0 ? (
                <path d={scene.outlines[s.o]} transform={s.t} fill={color} stroke={OUTLINE} strokeWidth={2} />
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
      </g>
    </svg>
  );
}
