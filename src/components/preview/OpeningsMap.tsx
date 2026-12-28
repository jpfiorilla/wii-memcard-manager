import { useEffect, useId, useMemo, useState } from "react";
import { Box, CircularProgress, Tooltip, Typography } from "@mui/material";
import { useHotkeys } from "@/hotkeys";
import { useOpenings } from "@/hooks/useOpenings";
import { FOCUS_BLUE, ON_STAGE_BACKGROUND, PINK, PINK_TEXT, RADIUS, SIZE } from "@/theme/tokens";
import type { CardRecording, Opening, Scene } from "@/vite-env";
import { clock } from "./clock";
import { THEM } from "./colors";
import { dotsOf, floorOf, ghostAt, mapView, openerOf, partOfOpening, type Dot } from "./openings";
import type { Part } from "./part";
import { ScenePicture } from "./ScenePicture";
import { groundUnder, STAGES } from "./stages";
import { useAspect } from "./useAspect";
import { FPS } from "./useLoop";

/** How wide a part of the floor is (electron/main/games/openings.ts), and how deep the light on it goes. */
const PATCH = 2;
const FLOOR = { top: -0.6, depth: 2.8 };
/** Above whoever got hit, about their middle. */
const CHEST = 8;

const colorOf = (who: "you" | "them") => (who === "you" ? PINK : THEM);

/** Goes through the openings of a dot, one after the other, for as long as you're on it. */
function useGhost(openings: Opening[] | null, frames: number) {
  const [now, setNow] = useState({ which: 0, passed: 0 });
  const [of, setOf] = useState(openings);
  if (of !== openings) {
    setOf(openings);
    setNow({ which: 0, passed: 0 });
  }
  useEffect(() => {
    if (!openings) return;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let which = 0;
    let start = performance.now();
    const tick = (time: number) => {
      let passed = Math.max(0, Math.floor(((time - start) / 1000) * FPS));
      if (ghostAt(openings[which], frames, passed).isOver) {
        which = (which + 1) % openings.length;
        start = time;
        passed = 0;
      }
      setNow({ which, passed });
      raf = requestAnimationFrame(tick);
    };
    if (!isStill) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [openings, frames]);
  if (!openings) return null;
  const opening = openings[now.which] ?? openings[0];
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { opening, which: now.which, ...(isStill ? { at: opening.frame, burst: null } : ghostAt(opening, frames, now.passed)) };
}

function OpeningDot({ dot, isOn, isAnyOn, onHover, onGo }: { dot: Dot; isOn: boolean; isAnyOn: boolean; onHover: (isOver: boolean) => void; onGo: () => void }) {
  const { who, openings, x, y, r, isStock } = dot;
  const color = colorOf(who);
  return (
    <Box
      component="g"
      tabIndex={0}
      role="button"
      aria-label={`${who === "you" ? "You opened them up" : "They opened you up"} at ${openings.map((o) => clock(o.frame)).join(", ")}`}
      data-testid="opening"
      data-who={who}
      data-track="Map: go to an opening"
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={onGo}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        onGo();
      }}
      sx={{ cursor: "pointer", outline: "none", transition: "opacity 150ms", opacity: isAnyOn && !isOn ? 0.13 : 1, "&:focus-visible circle": { stroke: FOCUS_BLUE } }}
    >
      {/* Hollow while its ghost plays, so it isn't in the way. */}
      <circle cx={x} cy={-y} r={r} fill={color} fillOpacity={isOn ? 0 : 1} stroke={isStock ? "#fff" : color} strokeWidth={1.1} pointerEvents="all" />
      {openings.length > 1 && !isOn && (
        <text x={x} y={-y + r * 0.36} fontSize={r} fontWeight={700} textAnchor="middle" fill="#0d0221" fontFamily='"DM Sans", system-ui, sans-serif'>
          {openings.length}
        </text>
      )}
    </Box>
  );
}

const key = { display: "flex", alignItems: "center", gap: "8px" };
const Swatch = ({ color }: { color: string }) => <Box component="i" sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: color }} />;

type OpeningsMapProps = {
  scene: Scene;
  recording: CardRecording;
  onGoTo: (part: Part) => void;
  onClose: () => void;
};

/** Every opening of a game where it happened, over the stage. Stories and looks: docs/stories/heatmaps.md. */
export function OpeningsMap({ scene, recording, onGoTo, onClose }: OpeningsMapProps) {
  const [ref, aspect] = useAspect();
  const found = useOpenings(recording.path);
  const [on, setOn] = useState<Dot | null>(null);
  const dots = useMemo(() => dotsOf(found && "openings" in found ? found.openings : []), [found]);
  const floor = useMemo(() => {
    const [left, right] = groundUnder(scene.stage, 0, 0) ?? [-Infinity, Infinity];
    return found && "stood" in found ? floorOf(found.stood, PATCH).filter(([x]) => x >= left && x + PATCH <= right) : [];
  }, [found, scene.stage]);
  const ghost = useGhost(on?.openings ?? null, scene.frames.length);
  /** Nobody on it, and platforms that move are dashed: they were somewhere else every time. */
  const empty = useMemo((): Scene => ({ ...scene, frames: [{ percents: [0, 0], sprites: [] }] }), [scene]);
  const id = useId();
  const view = mapView(scene.stage, aspect);
  useHotkeys({ playPause: { down: onClose }, wholeClip: { down: onClose } });

  const mine = dots.filter((d) => d.who === "you").reduce((n, d) => n + d.openings.length, 0);
  const total = dots.reduce((n, d) => n + d.openings.length, 0);
  const opener = ghost && openerOf(scene, ghost.opening);
  return (
    <Box ref={ref} data-testid="openings-map" sx={{ position: "absolute", inset: 0, bgcolor: STAGES[scene.stage]?.colors.sky }}>
      <Box sx={{ position: "absolute", inset: 0 }}>
        <ScenePicture
          scene={ghost ? scene : empty}
          at={ghost?.at ?? 0}
          camera={view}
          behind={
            <g clipPath={`url(#${id})`}>
              <clipPath id={id}>
                <polygon points={STAGES[scene.stage]?.ground} />
              </clipPath>
              {floor.map(([x, brightness]) => (
                <rect key={x} x={x} y={FLOOR.top - FLOOR.depth} width={PATCH + 0.05} height={FLOOR.depth} fill={PINK} opacity={brightness} />
              ))}
            </g>
          }
        >
          {ghost?.burst != null && (
            <circle data-testid="opened" cx={ghost.opening.x} cy={ghost.opening.y + CHEST} r={6 + ghost.burst * 13} fill="none" stroke="#fff" strokeWidth={2.4 * (1 - ghost.burst) + 0.2} opacity={1 - ghost.burst * 0.8} />
          )}
        </ScenePicture>
      </Box>
      <Box component="svg" role="group" aria-label="Every opening, where it happened" viewBox={view} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        {dots.map((dot) => (
          <OpeningDot
            key={`${dot.who} ${dot.openings[0].frame}`}
            dot={dot}
            isOn={dot === on}
            isAnyOn={on !== null}
            onHover={(isOver) => setOn((now) => (isOver ? dot : now === dot ? null : now))}
            onGo={() => onGoTo(partOfOpening(on === dot && ghost ? ghost.opening : dot.openings[0], scene.frames.length))}
          />
        ))}
      </Box>
      {!found && (
        <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
          <CircularProgress size={22} sx={{ "@keyframes appear": { to: { opacity: 1 } }, opacity: 0, animation: "appear 0s 300ms forwards" }} />
        </Box>
      )}
      {found && "error" in found && <Typography sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>{found.error}</Typography>}
      {found && "openings" in found && (
        <Box sx={{ position: "absolute", left: 12, bottom: 12, maxWidth: "calc(100% - 24px)", display: "flex", flexWrap: "wrap", gap: "4px 18px", p: "9px 14px", borderRadius: RADIUS.control, bgcolor: ON_STAGE_BACKGROUND, fontSize: SIZE.body, fontWeight: 500, fontVariantNumeric: "tabular-nums", transition: "opacity 150ms", opacity: ghost ? 0 : 1, pointerEvents: ghost ? "none" : undefined }}>
          <Box component="span" sx={key}>
            <Swatch color={PINK} />
            You opened them up {mine}
          </Box>
          <Box component="span" sx={key}>
            <Swatch color={THEM} />
            They opened you up {total - mine}
          </Box>
          <Tooltip describeChild placement="top" title="In neutral. A lot of blue where the floor is dark means that spot is a problem. Where it's bright, you might only be there the most.">
            <Box component="span" sx={key}>
              <Box component="i" sx={{ width: 40, height: 8, borderRadius: "3px", background: `linear-gradient(90deg, ${PINK}18, ${PINK})` }} />
              Time you spent there
            </Box>
          </Tooltip>
        </Box>
      )}
      {ghost && (
        <Box data-testid="opening-name" sx={{ position: "absolute", left: "50%", bottom: 12, transform: "translateX(-50%)", p: "8px 16px", borderRadius: RADIUS.control, bgcolor: ON_STAGE_BACKGROUND, fontSize: SIZE.title, fontWeight: 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>
          <Box component="b" sx={{ color: ghost.opening.who === "you" ? PINK_TEXT : THEM }}>
            {opener ?? (ghost.opening.who === "you" ? "You" : "Them")}
          </Box>{" "}
          at {clock(ghost.opening.frame)}
          {on!.openings.length > 1 && `, ${ghost.which + 1} of ${on!.openings.length}`}
        </Box>
      )}
    </Box>
  );
}
