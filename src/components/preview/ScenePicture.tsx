import { useId, type ReactNode } from "react";
import type { Scene } from "@/vite-env";
import { PINK } from "@/theme/tokens";
import { HITBOX, HITSTUN, SHIELDSTUN, THEM } from "./colors";
import { isWithin, stateAt } from "./frameCount";
import { stunLeft, type Stun } from "./hitstun";
import { reachOf } from "./outline";
import { STAGES, type Platform, type StageShape } from "./stages";
import type { Ghost } from "./tries";

const YOU = PINK;
const OUTLINE = "#0b0716";

/** How deep the surface goes, and the depth below which it's all body (so no surface shows down the sides). */
const SURFACE_DEPTH = 3.5;
const BODY_FROM = 8;

/** Seven dashes that start and end on a whole one, whatever the platform's width. */
const DASHES = { pathLength: 26, strokeDasharray: "2 2" };

/** Less than this and a platform has gone under. */
const UNDER = 1.2;

/** A cloud with a flat top, since that's what you stand on. */
function Randall({ at: [left, right, height] }: { at: Platform }) {
  const wide = right - left;
  const puffs = [[0.2, 1.7], [0.5, 2.2], [0.8, 1.7]];
  return (
    <g data-testid="randall" fill="#c5cfd8">
      <rect x={left} y={height - 2.6} width={wide} height={2.6} rx={1.3} />
      {puffs.map(([across, r]) => (
        <circle key={across} cx={left + wide * across} cy={height - 2.4} r={r} />
      ))}
    </g>
  );
}

function Stage({ stage, known, randall }: { stage: StageShape; known?: Platform[]; randall?: Platform }) {
  const id = useId();
  const { surface, body, platforms } = stage.colors;
  return (
    <>
      {/* Behind the stage, which he goes past. */}
      {randall && <Randall at={randall} />}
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
      {(known ?? stage.platforms).filter(([, , y]) => y > UNDER).map(([l, r, y]) => (
        <line key={`${l}`} data-testid="platform" x1={l} x2={r} y1={y} y2={y} stroke={platforms} strokeWidth={1.2} {...(!known && stage.moving && y < 40 && DASHES)} />
      ))}
    </>
  );
}

/** Can't be hit right now: hollow, with a dotted edge. */
const INVUL_LOOK = { fillOpacity: 0.12, strokeWidth: 4.5, strokeDasharray: "11 8" };

/** How wide shieldstun's stripes are, how far they lean, and how far they move in a frame. */
const STRIPES = { width: 2.4, lean: 35, step: 0.4 };

/** In game units, so the stripes lean the same whichever way they face. */
function StripesIn({ outline, t, fill, bottom, top }: { outline: string; t: string; fill: string; bottom: number; top: number }) {
  const id = useId();
  return (
    <>
      <clipPath id={id}>
        <path d={outline} transform={t} />
      </clipPath>
      <rect clipPath={`url(#${id})`} x={-1000} width={2000} y={bottom - 1} height={top - bottom + 2} fill={fill} />
    </>
  );
}

/** Fills them with hitstun or shieldstun, down to how much is left. The stripes only move when the clip does. */
function Drain({ outline, t, stun, left, at }: { outline: string; t: string; stun: Stun; left: number; at: number }) {
  const id = useId();
  const reach = left > 0 ? reachOf(outline, t) : null;
  if (!reach) return null;
  const [bottom, top] = reach;
  return (
    <>
      <clipPath id={id}>
        <rect x={-1000} width={2000} y={bottom - 1} height={(top - bottom) * left + 1} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {stun === "shieldstun" && (
          <pattern id={`${id}stripes`} width={STRIPES.width * 2} height={10} patternUnits="userSpaceOnUse" patternTransform={`rotate(${STRIPES.lean}) translate(${(at * STRIPES.step) % (STRIPES.width * 2)} 0)`}>
            <rect width={STRIPES.width * 2} height={10} fill={SHIELDSTUN} />
            <rect width={STRIPES.width} height={10} fill="#5a3d9e" />
          </pattern>
        )}
        <g transform={t}>
          <path data-testid={stun} data-left={left.toFixed(2)} d={outline} fill={stun === "hitstun" ? HITSTUN : SHIELDSTUN} stroke={OUTLINE} strokeWidth={2} />
        </g>
        {stun === "shieldstun" && <StripesIn outline={outline} t={t} fill={`url(#${id}stripes)`} bottom={bottom} top={top} />}
      </g>
    </>
  );
}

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
  /** A move that never happened, over the one who could have done it. */
  ghost?: Ghost | null;
  width?: number | string;
  height?: number | string;
  /** Behind the characters, in game units with up as up. */
  behind?: ReactNode;
  /** On top of it all, in game units with up as up. */
  children?: ReactNode;
};

/** Striped with a white edge, so nobody takes it for what happened. */
function GhostFigure({ outline, t, color }: { outline: string | undefined; t: string; color: string }) {
  const id = useId();
  if (!outline) return null;
  return (
    <g data-testid="ghost">
      <pattern id={id} width={26} height={26} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={26} height={26} fill={color} fillOpacity={0.22} />
        <rect width={11} height={26} fill={color} />
      </pattern>
      <path d={outline} transform={t} fill={`url(#${id})`} stroke="#fff" strokeWidth={5} strokeLinejoin="round" />
    </g>
  );
}

/** One frame of a scenario: the stage, both characters and their projectiles. Exported videos are made of these too. */
export function ScenePicture({ scene, at, camera, showsHitboxes = false, ghost = null, width = "100%", height = "100%", behind, children }: ScenePictureProps) {
  const frame = scene.frames[at];
  const stage = STAGES[scene.stage];
  const tried = ghost?.frames[at - ghost.from];
  const isTrying = (s: { you: boolean; follower?: boolean }) => Boolean(tried) && !s.follower && s.you === (ghost!.who === "you");
  return (
    <svg width={width} height={height} viewBox={camera} style={{ display: "block" }} aria-hidden>
      <g transform="scale(1 -1)">
        {stage && <Stage stage={stage} known={frame.platforms} randall={frame.randall} />}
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
        {behind}
        {frame.sprites.map((s, i) => {
          if (s.isGone) return null;
          const color = s.you ? YOU : THEM;
          const stun = s.follower || s.invul ? null : stunLeft(scene.states && stateAt(scene.states[s.you ? 0 : 1], at), at);
          return (
            <g key={i} opacity={isTrying(s) ? 0.28 : undefined}>
              {s.o >= 0 ? (
                <>
                <path d={scene.outlines[s.o]} transform={s.t} {...(s.invul ? { "data-testid": "invul", ...INVUL_LOOK, fill: color, stroke: color } : { fill: color, stroke: OUTLINE, strokeWidth: 2 })} />
                {stun?.stun === "hitstun" && <Drain outline={scene.outlines[s.o]} t={s.t} at={at} {...stun} />}
                </>
              ) : (
                <circle cx={s.x} cy={s.y + 7} r={5} fill={color} />
              )}
              {s.shield && <circle cx={s.shield[0]} cy={s.shield[1]} r={s.shield[2]} fill={color} opacity={0.45} />}
              {/* Over the shield, which would dull it. */}
              {stun?.stun === "shieldstun" && s.o >= 0 && <Drain outline={scene.outlines[s.o]} t={s.t} at={at} {...stun} />}
            </g>
          );
        })}
        {showsHitboxes &&
          frame.sprites.flatMap((s, i) => {
            if (isTrying(s)) return [];
            const state = s.follower ? undefined : scene.states && stateAt(scene.states[s.you ? 0 : 1], at);
            const color = isWithin(at, state?.connected) ? HITSTUN : HITBOX;
            return (s.hitboxes ?? []).map(([x, y, r], k) => (
              <circle key={`${i}-${k}`} data-testid="hitbox" cx={x} cy={y} r={r} fill={color} fillOpacity={0.4} stroke={color} strokeWidth={0.5} />
            ));
          })}
        {tried && <GhostFigure outline={ghost!.outlines[tried.o]} t={tried.t} color={ghost!.who === "you" ? YOU : THEM} />}
        {tried?.hitboxes.map(([x, y, r], k) => <circle key={k} data-testid="ghost-hitbox" cx={x} cy={y} r={r} fill={HITBOX} fillOpacity={0.4} stroke={HITBOX} strokeWidth={0.5} />)}
        {frame.items?.map((it, i) => <circle key={i} cx={it.x} cy={it.y} r={1.6} fill="#ffe28a" />)}
        {children}
      </g>
    </svg>
  );
}
