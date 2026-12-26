import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FrameState } from "@/vite-env";
import { countOf, lineAt, stateAt, type Line } from "./frameCount";
import { PINK } from "@/theme/tokens";
import { useScrub, type ScrubProps } from "./useScrub";
import { FRAME_DATA_FONTS, LANES_HEIGHT, PAD, STRIP, drawLanes, drawStrip } from "./frameData";

type DrawingProps = { width: number; height: number; label: string; draw: (ctx: CanvasRenderingContext2D) => void };

function Drawing({ width, height, label, draw }: DrawingProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, setHasFonts] = useState(false);
  useEffect(() => {
    let isGone = false;
    void Promise.all(FRAME_DATA_FONTS.map((f) => document.fonts.load(f))).then(() => !isGone && setHasFonts(true));
    return () => {
      isGone = true;
    };
  }, []);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const sharp = window.devicePixelRatio;
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    draw(ctx);
  });
  return <canvas ref={ref} role="img" aria-label={label} style={{ display: "block", width, height }} />;
}

type FrameStripProps = { states: FrameState[]; at: number; color: string; label: string } & Pick<ScrubProps, "onSeek" | "onHold">;

/** What one of them is doing now. Its line is a timeline of just that move, so it drags like one. */
export function FrameStrip({ states, at, color, label, onSeek, onHold }: FrameStripProps) {
  /** The line it was on when they pressed, even when the move changes on the way. */
  const [dragged, setDragged] = useState<Line | null>(null);
  const follow = (e: React.PointerEvent<HTMLElement>, frameAlong: Line) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    onSeek(frameAlong(Math.max(0, Math.min(1, (e.clientX - left - PAD) / (width - PAD * 2)))));
  };
  const line = lineAt(states, at);
  const s = stateAt(states, at);
  const count = s && countOf(s, at);
  return (
    <div
      data-testid="frame-strip"
      data-track="Scrub move"
      onPointerDown={(e) => {
        if (e.button !== 0 || !line) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragged(() => line);
        onHold(true);
        follow(e, line);
      }}
      onPointerMove={(e) => dragged && follow(e, dragged)}
      onLostPointerCapture={() => {
        setDragged(null);
        onHold(false);
      }}
      style={{ touchAction: "none", ...(line && { cursor: "pointer", pointerEvents: "auto" }) }}
    >
      <Drawing {...STRIP} label={s && count ? `${label}: ${s.name} ${count.text}${count.goal ?? ""}` : label} draw={(ctx) => drawStrip(ctx, states, at, { x: 0, y: 0 }, color)} />
    </div>
  );
}

/** What both of them do in the whole clip. Click or drag to go anywhere in it, like the timeline. */
export function FrameLanes({ states, ...scrub }: { states: [FrameState[], FrameState[]] } & ScrubProps) {
  const { at, count, part } = scrub;
  const scrubProps = useScrub(scrub, "blocks");
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} data-testid="frame-lanes" aria-label="Frame data timeline" data-track="Scrub frame data" {...scrubProps} style={{ position: "relative", height: LANES_HEIGHT, overflow: "hidden", cursor: "pointer", touchAction: "none" }}>
      {width > 0 && <Drawing width={width} height={LANES_HEIGHT} label="Everything you both do in this clip" draw={(ctx) => drawLanes(ctx, states, at, count, { x: 0, y: 0 }, width)} />}
      {part && (
        <div
          data-testid="lanes-part"
          style={{ position: "absolute", top: 0, bottom: 0, boxSizing: "border-box", borderRadius: 5, border: `2px solid ${PINK}`, borderInlineWidth: 5, cursor: "grab", left: `${(part.from / count) * 100}%`, width: `${((part.to - part.from) / count) * 100}%` }}
        />
      )}
    </div>
  );
}
