import { memo } from "react";
import type { Scene } from "@/vite-env";
import { PINK_TEXT } from "@/theme/tokens";
import { MIDDLE, type Ahead, type DiRange } from "./hitstun";
import type { Point } from "./marks";
import { HITSTUN, SHIELDSTUN, THEM } from "./colors";
import { StageText } from "./StageText";

const way = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}`;

/** Everywhere they could be that many frames in. Someone who hit the floor stays there. */
const onFrame = (range: DiRange, k: number) => range.map((points) => points[Math.min(k, points.length - 1)]);

/** Where they'd all end up, broken where some hit the floor and the rest carry on past it. */
function endsOf(range: DiRange): string {
  const landed = (i: number) => range[i].at(-1)![1] === MIDDLE;
  return range.map((points, i) => `${i && landed(i) === landed(i - 1) ? "L" : "M"}${points.at(-1)!.map((v) => v.toFixed(2)).join(" ")}`).join("");
}

/**
 * From everywhere they could be on one frame to everywhere on the next. Faded together, so overlaps aren't darker. It's the
 * same for the whole launch, so it isn't drawn again on every frame.
 */
const Everywhere = memo(({ range }: { range: DiRange }) => (
  <g opacity={0.16} fill={HITSTUN}>
    {Array.from({ length: Math.max(...range.map((points) => points.length)) - 1 }, (_, k) => (
      <path key={k} d={`${way([...onFrame(range, k), ...onFrame(range, k + 1).reverse()])}Z`} stroke={HITSTUN} strokeWidth={0.2} />
    ))}
  </g>
));
Everywhere.displayName = "Everywhere";

/** Where they're going: the way they went, them on the first frame they can act, and everywhere DI could have sent them. */
export function WhereTo({ scene, ahead, scale }: { scene: Scene; ahead: Ahead[]; scale: number }) {
  return ahead.map(({ launch, path, tens, then, range }, i) => {
    const stunned = launch.stun === "shieldstun" ? SHIELDSTUN : HITSTUN;
    const color = launch.who === "you" ? PINK_TEXT : THEM;
    return (
      <g key={i} data-testid="where-to">
        {range && (
          <g data-testid="di-range">
            <Everywhere range={range} />
            <path d={endsOf(range)} fill="none" stroke={HITSTUN} strokeOpacity={0.8} strokeWidth={0.8 * scale} strokeLinejoin="round" />
          </g>
        )}
        <path d={way(path)} fill="none" stroke={stunned} strokeWidth={1.1 * scale} strokeLinecap="round" strokeDasharray={`0 ${2.3 * scale}`} />
        {tens.map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r={1.5 * scale} fill={stunned} />
        ))}
        {then && then.o >= 0 && <path d={scene.outlines[then.o]} transform={then.t} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={5} />}
      </g>
    );
  });
}

export const DI_SIZE = 5;
/** Names the range at whichever end of it is further from them. */
export function labelSpots(ahead: Ahead[], scale: number): Point[] {
  return ahead.flatMap(({ then, range }): Point[] => {
    if (!range || !then) return [];
    const ends = [range[0].at(-1)!, range.at(-1)!.at(-1)!];
    const away = ([x, y]: Point) => Math.hypot(x - then.x, y - then.y - MIDDLE);
    const [x, y] = away(ends[0]) > away(ends[1]) ? ends[0] : ends[1];
    return [[x, y - 6 * scale]];
  });
}

export const WhereToLabels = ({ ahead, scale }: { ahead: Ahead[]; scale: number }) =>
  labelSpots(ahead, scale).map(([x, y], i) => <StageText key={i} testId="di-label" x={x} y={y} size={DI_SIZE} color={HITSTUN} scale={scale}>DI</StageText>);
