import { useId } from "react";
import type { Scene } from "@/vite-env";
import { PINK_TEXT } from "@/theme/tokens";
import type { Drawing, Point, Who } from "./marks";
import { HITSTUN, THEM } from "./colors";

const INK = "#0b0716";
const CHALK = "#fff";
const colorOf = (who: Who) => (who === "you" ? PINK_TEXT : THEM);
/** Round dots, so they never look like the dashes of someone who can't be hit. */
const DOTS = { fill: "none", strokeWidth: 0.85, strokeLinecap: "round", strokeDasharray: "0 2.3" } as const;

/** How wide the usual close view is; everything drawn keeps its size on screen when the camera is further out. */
export const USUAL_WIDTH = 190;

type LabelProps = { at: Point; color: string; scale: number; anchor?: "start" | "middle" | "end"; children: string };

export function Label({ at: [x, y], color, scale, anchor = "middle", children }: LabelProps) {
  const width = children.length * 1.95 + 4;
  const left = anchor === "start" ? 0 : anchor === "end" ? -width : -width / 2;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale} ${-scale})`}>
      <rect x={left} y={-2.7} width={width} height={5.4} rx={1.6} fill={color} />
      <text x={left + width / 2} y={1.25} textAnchor="middle" fontFamily='"DM Sans", system-ui, sans-serif' fontWeight={700} fontSize={3.5} fill={INK}>
        {children}
      </text>
    </g>
  );
}

const line = ([x1, y1]: Point, [x2, y2]: Point) => `M${x1} ${y1}L${x2} ${y2}`;

/** Ticks every quarter of a body. Going up, bodies stand beside it to compare with. */
function Ruler({ scene, drawing: { from, to, isAcross, label }, scale }: { scene: Scene; drawing: Extract<Drawing, { is: "ruler" }>; scale: number }) {
  const id = useId();
  const body = scene.ruler!;
  const length = isAcross ? to[0] - from[0] : to[1] - from[1];
  const quarter = body.height / 4;
  // One right beside the end would only smudge it.
  const ticks = Array.from({ length: Math.floor(length / quarter) + 1 }, (_, i) => i).filter((i) => length - i * quarter > 1);
  const size = (i: number) => (i % 4 ? 2 : 4);
  if (isAcross) {
    return (
      <g transform={`translate(${from[0]} ${from[1]})`}>
        <path d={`M0 -4V0H${length}v-4${ticks.map((i) => `M${i * quarter} 0v${-size(i)}`).join("")}`} stroke={CHALK} strokeWidth={0.55 * scale} strokeLinecap="round" fill="none" />
        <Label at={[length / 2, 5.5 * scale]} color={CHALK} scale={scale}>
          {label}
        </Label>
      </g>
    );
  }
  return (
    <g transform={`translate(${from[0]} ${from[1]})`}>
      <clipPath id={id}>
        <rect x={0} y={0} width={60} height={length} />
      </clipPath>
      <g clipPath={`url(#${id})`} fill={CHALK} fillOpacity={0.28}>
        {Array.from({ length: Math.ceil(length / body.height) }, (_, i) => (
          <path key={i} d={body.outline} transform={`translate(14 ${i * body.height}) ${body.t}`} />
        ))}
      </g>
      <path d={`M4 0H0V${length}h4${ticks.map((i) => `M0 ${i * quarter}h${size(i)}`).join("")}`} stroke={CHALK} strokeWidth={0.55 * scale} strokeLinecap="round" fill="none" />
      <Label at={[24, length / 2]} color={CHALK} scale={scale} anchor="start">
        {label}
      </Label>
    </g>
  );
}

const RADIUS = 24;

function Protractor({ drawing: { at, who, went, held, label, done }, scale }: { drawing: Extract<Drawing, { is: "protractor" }>; scale: number }) {
  const on = (deg: number, r: number): Point => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
  // A half circle covers anything sent up. Going down needs all of it.
  const isHalf = went >= 0 && (held === null || held >= 0);
  const ticks = Array.from({ length: (isHalf ? 180 : 350) / 10 + 1 }, (_, i) => i * 10);
  const wentOut = on(went, RADIUS + 13);
  const heldOut = held === null ? null : on(held, RADIUS + 7);
  // Close together, the labels go to either side of their lines instead of on top of each other.
  const isTight = held !== null && Math.abs(((held - went + 540) % 360) - 180) < 40;
  const isLeft = held !== null && wentOut[0] < heldOut![0];
  const anchors = isTight ? (isLeft ? (["end", "start"] as const) : (["start", "end"] as const)) : (["middle", "middle"] as const);
  return (
    <g transform={`translate(${at[0]} ${at[1]})`}>
      <g stroke={CHALK} strokeWidth={0.5 * scale} strokeLinecap="round" fill={CHALK} fillOpacity={0.1}>
        {isHalf ? <path d={`M${RADIUS} 0A${RADIUS} ${RADIUS} 0 0 1 ${-RADIUS} 0Z`} /> : <circle r={RADIUS} />}
        {ticks.map((deg) => (
          <path key={deg} d={line(on(deg, RADIUS), on(deg, RADIUS - (deg % 30 ? 1.6 : 3.2)))} />
        ))}
      </g>
      {heldOut && <path d={line([0, 0], heldOut)} {...DOTS} strokeWidth={1.1} stroke={CHALK} />}
      {done > 0 && <path d={line([0, 0], on(went, (RADIUS + 13) * done))} stroke={colorOf(who)} strokeWidth={1.5} strokeLinecap="round" />}
      <circle r={1.6} fill={CHALK} />
      {done === 1 && (
        <Label at={on(went, RADIUS + 17)} color={colorOf(who)} scale={scale} anchor={anchors[0]}>
          {`${label} went`}
        </Label>
      )}
      {held !== null && (
        <Label at={on(held, RADIUS + 11)} color={CHALK} scale={scale} anchor={anchors[1]}>
          {`${label} held`}
        </Label>
      )}
    </g>
  );
}

type MarksProps = { scene: Scene; drawings: Drawing[]; camera: string };

/** What Claude is pointing at, on top of the stage. Goes inside ScenePicture, where up is up. */
export function Marks({ scene, drawings, camera }: MarksProps) {
  const [x, y, width, height] = camera.split(" ").map(Number);
  const scale = Math.max(1, width / USUAL_WIDTH);
  const measures = drawings.some((d) => d.is === "ruler" || d.is === "line");
  const step = scene.ruler?.height ?? 20;
  const top = -y;
  const lines = drawings.filter((d) => d.is === "line");
  return (
    <g data-testid="marks">
      {measures && (
        <g stroke={CHALK} strokeOpacity={0.09} strokeWidth={0.25 * scale}>
          {Array.from({ length: Math.max(0, Math.ceil(top / step)) }, (_, i) => (
            <path key={`y${i}`} d={line([x, i * step], [x + width, i * step])} />
          ))}
          {Array.from({ length: Math.ceil(width / step) + 1 }, (_, i) => (Math.floor(x / step) + i) * step).map((at) => (
            <path key={`x${at}`} d={line([at, Math.max(0, top - height)], [at, top])} />
          ))}
        </g>
      )}
      {drawings.map((d, i) => {
        if (d.is === "line") {
          // Too close to the other line, the lower one's label goes under it.
          const isUnder = lines.some((o) => o !== d && o.is === "line" && o.y > d.y && o.y - d.y < 12 * scale);
          return (
            <g key={i}>
              <path d={line([x + 4, d.y], [x + width - 4, d.y])} {...DOTS} stroke={colorOf(d.who)} />
              <Label at={[x + 6, d.y + (isUnder ? -5.2 : 5.2) * scale]} color={colorOf(d.who)} scale={scale} anchor="start">
                {d.label}
              </Label>
            </g>
          );
        }
        if (d.is === "drop") return <path key={i} d={line(d.from, d.to)} {...DOTS} stroke={colorOf(d.who)} />;
        if (d.is === "ruler") return <Ruler key={i} scene={scene} drawing={d} scale={scale} />;
        if (d.is === "path") return <path key={i} d={`M${d.points.map((p) => p.map((n) => n.toFixed(2)).join(" ")).join("L")}`} {...DOTS} strokeWidth={1.1} stroke={colorOf(d.who)} />;
        if (d.is === "protractor") return <Protractor key={i} drawing={d} scale={scale} />;
        if (d.is === "burst") {
          const spokes = Array.from({ length: 8 }, (_, k) => {
            const on = (r: number) => `${d.at[0] + Math.cos((k * Math.PI) / 4) * r} ${d.at[1] + Math.sin((k * Math.PI) / 4) * r}`;
            return `M${on(4.5)}L${on(k % 2 ? 7.5 : 10)}`;
          });
          return <path key={i} data-testid="burst" d={spokes.join("")} stroke={HITSTUN} strokeWidth={1.5} strokeLinecap="round" />;
        }
        if (d.is === "player") {
          const [px, py] = d.at;
          const color = colorOf(d.who);
          return (
            <g key={i} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx={px} cy={py} rx={9} ry={2.4} strokeWidth={0.9} />
              <path d={`M${px} ${d.top + 7}v-6m-3 3l3 -3l3 3`} strokeWidth={1.4} />
              <g stroke="none">
                <Label at={[px, d.top + 10.5]} color={color} scale={scale}>
                  {d.label}
                </Label>
              </g>
            </g>
          );
        }
        const [sx, sy] = d.at;
        return (
          <g key={i} fill="none" stroke={CHALK} strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx={sx} cy={sy} rx={9} ry={2.4} fill={CHALK} fillOpacity={0.25} strokeWidth={0.7} />
            <path d={`M${sx} ${sy - 14}v8m-3.2 -3.2l3.2 3.2l3.2 -3.2`} strokeWidth={1.4}>
              {!window.matchMedia("(prefers-reduced-motion: reduce)").matches && <animateTransform attributeName="transform" type="translate" values="0 -2;0 0;0 -2" keyTimes="0;0.4;1" dur="1s" repeatCount="indefinite" />}
            </path>
            <g stroke="none">
              <Label at={[sx, sy - 18.5]} color={CHALK} scale={scale}>
                {d.label}
              </Label>
            </g>
          </g>
        );
      })}
    </g>
  );
}
