import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FrameState } from "@/vite-env";
import { countOf, stateAt } from "./frameCount";
import { FRAME_DATA_FONTS, LANES_HEIGHT, STRIP, drawLanes, drawStrip } from "./frameData";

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

/** What one of them is doing now. */
export function FrameStrip({ states, at, color, label }: { states: FrameState[]; at: number; color: string; label: string }) {
  const s = stateAt(states, at);
  const count = s && countOf(s, at);
  return (
    <div data-testid="frame-strip">
      <Drawing {...STRIP} label={s && count ? `${label}: ${s.name} ${count.text}${count.goal ?? ""}` : label} draw={(ctx) => drawStrip(ctx, states, at, { x: 0, y: 0 }, color)} />
    </div>
  );
}

/** What both of them do in the whole clip. */
export function FrameLanes({ states, at, count }: { states: [FrameState[], FrameState[]]; at: number; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} data-testid="frame-lanes" style={{ height: LANES_HEIGHT, overflow: "hidden" }}>
      {width > 0 && <Drawing width={width} height={LANES_HEIGHT} label="Everything you both do in this clip" draw={(ctx) => drawLanes(ctx, states, at, count, { x: 0, y: 0 }, width)} />}
    </div>
  );
}
