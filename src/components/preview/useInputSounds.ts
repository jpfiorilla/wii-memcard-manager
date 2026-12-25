/** Plays the inputs in time with the loop, and one frame of them when stepping. */
import { useEffect, useRef } from "react";
import type { Note } from "./rhythm";
import { playInput } from "./sounds";
import type { LoopClock } from "./useLoop";

const CHECK_MS = 25;
const AHEAD_MS = 120;
/** Behind another window the timer only comes round about once a second. */
const AHEAD_HIDDEN_MS = 1600;

let context: AudioContext | null = null;
function audio() {
  context ??= new AudioContext();
  void context.resume();
  return context;
}

/** Give it only the ones to be heard. */
export function useInputSounds(notes: Note[], clock: LoopClock, isPlaying: boolean) {
  const latest = useRef(notes);
  useEffect(() => {
    latest.current = notes;
  });
  useEffect(() => {
    if (!isPlaying) return;
    const ctx = audio();
    /** When each one was last set to sound, so it isn't set twice for the same time round. */
    const last = new Map<string, number>();
    let coming: { sounds: AudioScheduledSourceNode[]; at: number }[] = [];
    const check = () => {
      const now = performance.now();
      const ahead = document.hidden ? AHEAD_HIDDEN_MS : AHEAD_MS;
      coming = coming.filter((c) => c.at > now);
      for (const n of latest.current) {
        const inLoop = clock.msOf(n.at);
        if (n.isOut || inLoop === null) continue;
        const { startedAt, loopMs } = clock.now();
        let at = startedAt + inLoop + Math.ceil((now - startedAt - inLoop) / loopMs) * loopMs;
        for (; at < now + ahead; at += loopMs) {
          if (at <= (last.get(n.id) ?? 0) + loopMs / 2) continue;
          last.set(n.id, at);
          coming.push({ sounds: playInput(ctx, n, ctx.currentTime + (at - now) / 1000), at });
        }
      }
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      const now = performance.now();
      coming.filter((c) => c.at > now).forEach((c) => c.sounds.forEach((s) => s.stop()));
    };
  }, [clock, isPlaying]);
  /** What's on one frame, now. */
  return (frame: number) => {
    const here = notes.filter((n) => n.at === frame && !n.isOut);
    if (!here.length) return;
    const ctx = audio();
    here.forEach((n) => playInput(ctx, n, ctx.currentTime));
  };
}
