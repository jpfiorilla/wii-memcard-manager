/** Plays the notes as clicks in time with the loop. */
import { useEffect, useRef } from "react";
import type { Note } from "./rhythm";
import type { LoopClock } from "./useLoop";

const PRESS_HZ = 1320;
const STICK_HZ = 880;
const CHECK_MS = 25;
const AHEAD_MS = 120;
/** Behind another window the timer only comes round about once a second. */
const AHEAD_HIDDEN_MS = 1600;

let context: AudioContext | null = null;

function click(ctx: AudioContext, at: number, hz: number) {
  const tone = ctx.createOscillator();
  const volume = ctx.createGain();
  tone.type = "square";
  tone.frequency.value = hz;
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.25, at + 0.002);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
  tone.connect(volume).connect(ctx.destination);
  tone.start(at);
  tone.stop(at + 0.04);
  return tone;
}

export function useClicks(notes: Note[], clock: LoopClock, isPlaying: boolean) {
  const latest = useRef(notes);
  useEffect(() => {
    latest.current = notes;
  });
  useEffect(() => {
    if (!isPlaying) return;
    context ??= new AudioContext();
    const ctx = context;
    void ctx.resume();
    /** When each one was last set to sound, so it isn't set twice for the same time round. */
    const last = new Map<string, number>();
    let coming: { tone: OscillatorNode; at: number }[] = [];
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
          coming.push({ tone: click(ctx, ctx.currentTime + (at - now) / 1000, n.row === "stick" ? STICK_HZ : PRESS_HZ), at });
        }
      }
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      const now = performance.now();
      coming.filter((c) => c.at > now).forEach((c) => c.tone.stop());
    };
  }, [clock, isPlaying]);
}
