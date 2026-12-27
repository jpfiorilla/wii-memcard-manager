/**
 * Where they were, so the app opens the way they left it. It's read once when the app starts and written while it runs,
 * so a crash costs the last few seconds at most. Settings and views that last longer than that are kept on their own.
 */
import type { SideTab, Source } from "@/components/playlists/SidePanel";
import type { Selection } from "@/components/playlists/selection";
import type { Mark } from "@/components/preview/marks";
import type { Part } from "@/components/preview/part";
import type { Ghost } from "@/components/preview/tries";

export type PlayerState = { frame: number; isHeld: boolean; part: Part | null };
/** Where an answer sent the player, and what it's pointing at there. */
export type Sent = { path: string; part: Part; mark?: Mark; ghost?: Ghost };

export type LastState = {
  /** In each list. */
  picked: Record<Exclude<Source, "trash">, Selection>;
  /** It doesn't open in the Trash. */
  source: Exclude<Source, "trash">;
  tab: SideTab;
  sent: Sent | null;
  /** The player, and the scenario or clip that was in it. */
  player: (PlayerState & { path: string }) | null;
};

const KEY = "last-state";
/** Goes up when what's kept changes shape, so an older one is left alone instead of misread. */
const VERSION = 1;
const SAVE_EVERY_MS = 1000;

const read = (): LastState | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return kept?.version === VERSION ? kept.state : null;
  } catch {
    return null;
  }
};

/** How it was when the app was last open. Null the first time. */
export const lastState = read();

/** Keeps what `now` says until the returned function is called. */
export function keepState(now: () => LastState): () => void {
  let saved = "";
  const save = () => {
    const next = JSON.stringify({ version: VERSION, state: now() });
    if (next !== saved) localStorage.setItem(KEY, next);
    saved = next;
  };
  const timer = setInterval(save, SAVE_EVERY_MS);
  window.addEventListener("pagehide", save);
  return () => {
    clearInterval(timer);
    window.removeEventListener("pagehide", save);
  };
}
