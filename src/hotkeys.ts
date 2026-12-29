/**
 * Every hotkey in the app, in one place. Bind them with useHotkeys, and show them with Tip (or
 * Keycaps in a menu), so what a tooltip says is always what the key does.
 * Never Command, Shift and a number: those take screenshots.
 */
import { useEffect, useRef } from "react";
import { reportHotkey } from "./usage";

const isMac = /mac/i.test(navigator.platform);

type Hotkey = {
  /** KeyboardEvent.key values, letters in lower case. */
  keys: string[];
  /** What the keycap says, or one for each key when they do the same thing. */
  cap: string | string[];
  /** With Command, or Ctrl off the Mac. Works while typing too, since it types nothing. */
  withCommand?: boolean;
  withShift?: boolean;
  /** Means something else in a text field. */
  notInText?: boolean;
  /** Means something else when there's text selected. */
  notWithSelection?: boolean;
};

export const HOTKEYS = {
  settings: { keys: [","], cap: isMac ? "⌘ ," : "Ctrl ,", withCommand: true },
  exportVideo: { keys: ["e"], cap: isMac ? "⌘ E" : "Ctrl E", withCommand: true },
  copyFrame: { keys: ["c"], cap: isMac ? "⌘ C" : "Ctrl C", withCommand: true, notInText: true, notWithSelection: true },
  scenarios: { keys: ["1"], cap: isMac ? "⌘ 1" : "Ctrl 1", withCommand: true },
  clips: { keys: ["2"], cap: isMac ? "⌘ 2" : "Ctrl 2", withCommand: true },
  games: { keys: ["3"], cap: isMac ? "⌘ 3" : "Ctrl 3", withCommand: true },
  trash: { keys: ["4"], cap: isMac ? "⌘ 4" : "Ctrl 4", withCommand: true },
  undo: { keys: ["z"], cap: isMac ? "⌘ Z" : "Ctrl Z", withCommand: true, notInText: true },
  putBack: { keys: ["Backspace"], cap: isMac ? "⌘ ⌫" : "Ctrl ⌫", withCommand: true, notInText: true },
  chat: { keys: ["l"], cap: isMac ? "⌘ L" : "Ctrl L", withCommand: true },
  update: { keys: ["u"], cap: isMac ? "⌘ U" : "Ctrl U", withCommand: true },
  playPause: { keys: [" ", "k"], cap: ["Space", "K"] },
  frameBack: { keys: [","], cap: "," },
  frameForward: { keys: ["."], cap: "." },
  skipBack: { keys: ["ArrowLeft"], cap: "←" },
  skipForward: { keys: ["ArrowRight"], cap: "→" },
  skipFarBack: { keys: ["j"], cap: "J" },
  skipFarForward: { keys: ["l"], cap: "L" },
  hitboxes: { keys: ["h"], cap: "H" },
  di: { keys: ["d"], cap: "D" },
  drift: { keys: ["s"], cap: "S" },
  convert: { keys: ["c"], cap: "Shift C", withShift: true },
  inputs: { keys: ["c"], cap: "C" },
  rhythm: { keys: ["r"], cap: "R" },
  nudgeBack: { keys: ["["], cap: "[" },
  nudgeForward: { keys: ["]"], cap: "]" },
  wholeClip: { keys: ["Escape"], cap: "Esc" },
  plusMinus: { keys: ["p"], cap: "P" },
  frameData: { keys: ["f"], cap: "F" },
  frameDataMode: { keys: ["f"], cap: "Shift F", withShift: true },
  map: { keys: ["m"], cap: "M" },
  trim: { keys: ["t"], cap: isMac ? "⌘ T" : "Ctrl T", withCommand: true },
  finish: { keys: ["Enter"], cap: "Return" },
  startHere: { keys: ["["], cap: "[" },
  endHere: { keys: ["]"], cap: "]" },
  previous: { keys: ["ArrowUp"], cap: "↑" },
  next: { keys: ["ArrowDown"], cap: "↓" },
  // Clicks, so nothing to bind: only for showing.
  selectPart: { keys: [], cap: "Shift drag" },
  selectRange: { keys: [], cap: "Shift click" },
  selectMore: { keys: [], cap: isMac ? "⌘ click" : "Ctrl click" },
  delete: { keys: ["Backspace", "Delete"], cap: isMac ? "⌫" : "Del" },
} satisfies Record<string, Hotkey>;

export type HotkeyId = keyof typeof HOTKEYS;

type Action = {
  down: () => void;
  /** For something that runs while the key is held. */
  up?: () => void;
};

const idsWith = (e: KeyboardEvent) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return (Object.keys(HOTKEYS) as HotkeyId[]).filter((id) => (HOTKEYS[id].keys as string[]).includes(key));
};

/** Those take screenshots, so they never do anything here, whatever a number does without Shift. */
const isScreenshot = (e: KeyboardEvent) => e.shiftKey && (e.metaKey || e.ctrlKey) && (/^(Digit|Numpad)\d$/.test(e.code) || /^\d$/.test(e.key));

const idFor = (e: KeyboardEvent) => {
  if (isScreenshot(e)) return undefined;
  const isCommand = isMac ? e.metaKey : e.ctrlKey;
  // Shift only matters where it makes a different hotkey.
  const ids = idsWith(e).filter((id) => Boolean((HOTKEYS[id] as Hotkey).withCommand) === isCommand);
  return ids.find((id) => Boolean((HOTKEYS[id] as Hotkey).withShift) === e.shiftKey) ?? ids.find((id) => !(HOTKEYS[id] as Hotkey).withShift);
};

/**
 * Whether focus got where it is with Tab. Space then presses that control, as it should; after a
 * click it's the hotkey. (:focus-visible can't tell: any key press turns it on.)
 */
let isTabbedTo = false;
let lastWasTab = false;
window.addEventListener("keydown", (e) => (lastWasTab = e.key === "Tab"), true);
window.addEventListener("pointerdown", () => (lastWasTab = false), true);
window.addEventListener("focusin", () => (isTabbedTo = lastWasTab), true);

const isText = (at: EventTarget | null) => at instanceof Element && at.closest('input:not([type="checkbox"]), textarea, [contenteditable="true"]') !== null;

/** Typing, a dialog or an open menu comes first, and so does a control reached with Tab when it's Space or Enter. */
function isTaken(e: KeyboardEvent, { withCommand, notInText, notWithSelection }: Hotkey): boolean {
  if (e.altKey) return true;
  if (document.querySelector('[role="dialog"], [role="menu"]')) return true;
  if (notWithSelection && window.getSelection()?.toString()) return true;
  if (withCommand) return Boolean(notInText) && isText(e.target);
  if (e.metaKey || e.ctrlKey) return true;
  if (!(e.target instanceof Element)) return false;
  if (isText(e.target)) return true;
  return (e.key === " " || e.key === "Enter") && isTabbedTo;
}

/** Holding a key runs `down` once; repeat it yourself between `down` and `up` if it should. */
export function useHotkeys(actions: Partial<Record<HotkeyId, Action>>) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const id = idFor(e);
      const action = id && latest.current[id];
      if (!action || isTaken(e, HOTKEYS[id])) return;
      e.preventDefault();
      if (e.repeat) return;
      reportHotkey(id);
      action.down();
    };
    const onUp = (e: KeyboardEvent) => {
      // Whatever else is held by now, letting go of the key ends it.
      for (const id of idsWith(e)) latest.current[id]?.up?.();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);
}
