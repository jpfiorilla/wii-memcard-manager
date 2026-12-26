import type { Scene, SceneSprite } from "@/vite-env";
import { PINK_TEXT } from "@/theme/tokens";
import { MIDDLE, reachOf, smokeAt, type Ahead, type DiRange } from "./hitstun";
import type { Point } from "./marks";
import { HITSTUN, THEM } from "./colors";
import { Label } from "./StageMarks";

const way = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}`;

/** Everywhere they could be that many frames in. Someone who hit the floor stays there. */
const onFrame = (range: DiRange, k: number) => range.map((points) => points[Math.min(k, points.length - 1)]);

/** Where they'd all end up, broken where some hit the floor and the rest carry on past it. */
function endsOf(range: DiRange): string {
  const landed = (i: number) => range[i].at(-1)![1] === MIDDLE;
  return range.map((points, i) => `${i && landed(i) === landed(i - 1) ? "L" : "M"}${points.at(-1)!.map((v) => v.toFixed(2)).join(" ")}`).join("");
}

/** The trail behind whoever got sent. */
export function Smoke({ scene, at }: { scene: Scene; at: number }) {
  return smokeAt(scene, at).map(({ at: [x, y], size, opacity }, i) => <circle key={i} data-testid="smoke" cx={x} cy={y} r={size} fill={HITSTUN} fillOpacity={opacity} />);
}

/** Where they're going: the way they went, them on the first frame they can act, and everywhere DI could have sent them. */
export function WhereTo({ scene, ahead, scale }: { scene: Scene; ahead: Ahead[]; scale: number }) {
  return ahead.map(({ launch, path, tens, then, range }, i) => {
    const color = launch.who === "you" ? PINK_TEXT : THEM;
    return (
      <g key={i} data-testid="where-to">
        {range && (
          <g data-testid="di-range">
            {/* From everywhere they could be on one frame to everywhere on the next. Faded together, so overlaps aren't darker. */}
            <g opacity={0.16} fill={HITSTUN}>
              {Array.from({ length: Math.max(...range.map((points) => points.length)) - 1 }, (_, k) => (
                <path key={k} d={`${way([...onFrame(range, k), ...onFrame(range, k + 1).reverse()])}Z`} stroke={HITSTUN} strokeWidth={0.2} />
              ))}
            </g>
            <path d={endsOf(range)} fill="none" stroke={HITSTUN} strokeOpacity={0.8} strokeWidth={0.8 * scale} strokeLinejoin="round" />
          </g>
        )}
        <path d={way(path)} fill="none" stroke={HITSTUN} strokeWidth={1.1 * scale} strokeLinecap="round" strokeDasharray={`0 ${2.3 * scale}`} />
        {tens.map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r={1.5 * scale} fill={HITSTUN} />
        ))}
        {then && then.o >= 0 && <path d={scene.outlines[then.o]} transform={then.t} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={5} />}
      </g>
    );
  });
}

/** What it says about it, over the characters so it can be read. */
export function WhereToLabels({ scene, at, ahead, scale }: { scene: Scene; at: number; ahead: Ahead[]; scale: number }) {
  const headOf = (sprite: SceneSprite | null | undefined) => (sprite && scene.outlines[sprite.o] && reachOf(scene.outlines[sprite.o], sprite.t)?.[1]) || -Infinity;
  return ahead.map(({ launch, then, label, range }, i) => {
    const xs = range?.flat().map(([x]) => x) ?? [];
    const now = scene.frames[at]?.sprites.filter((s) => s.you === (launch.who === "you")) ?? [];
    const top = range && Math.max(...range.flat().map(([, y]) => y), headOf(then), ...now.map(headOf));
    return (
      <g key={i} data-testid="where-to-labels">
        {top !== null && (
          <Label at={[(Math.min(...xs) + Math.max(...xs)) / 2, top + 4.5 * scale]} color={HITSTUN} scale={scale}>
            {`Where DI could send ${launch.who === "you" ? "you" : "them"}`}
          </Label>
        )}
        {then && (
          <Label at={[then.x, then.y - 6 * scale]} color={launch.who === "you" ? PINK_TEXT : THEM} scale={scale}>
            {label}
          </Label>
        )}
      </g>
    );
  });
}
