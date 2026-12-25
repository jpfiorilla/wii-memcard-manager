/**
 * Automatic usage capture for the window (see electron/main/usage.ts for storage and the report).
 *
 * Every click on a control is counted without per-component code. A control's id is, in order:
 *   data-track="..."         set this for controls whose label is data (names, counts)
 *   aria-label / <label>     what MUI already gives most controls
 *   visible text / title
 * prefixed with where it is: the nearest [data-track-area] or open dialog title.
 * Optional data-track-detail="..." is logged with the event but not part of the id.
 *
 * Screens: any element with data-track-view="..." counts as a view when it appears; MUI dialogs
 * count automatically by their title. Every control that appears is also marked "seen" once per
 * session, so the report can list controls that were shown but never used.
 */
type Kind = "click" | "view";

const CONTROL =
  'button, a, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], input[type="checkbox"], input[type="radio"], summary';

const send = (kind: Kind, id: string, detail?: string) => window.ipcRenderer?.send("usage:track", kind, id, detail);

/** Keys are counted apart from clicks, so the report shows which way each thing gets used. */
export const reportHotkey = (id: string) => send("click", `Hotkey > ${id}`);

const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

function dialogTitle(el: Element): string | null {
  const dialog = el.closest('[role="dialog"]');
  if (!dialog) return null;
  const by = dialog.getAttribute("aria-labelledby");
  return text(by ? document.getElementById(by) : dialog.querySelector("h2")) || "Dialog";
}

function area(el: Element): string | null {
  return el.closest("[data-track-area]")?.getAttribute("data-track-area") ?? dialogTitle(el);
}

function label(el: Element): string | null {
  const explicit = el.closest("[data-track]")?.getAttribute("data-track");
  if (explicit) return explicit;
  const aria = el.getAttribute("aria-label");
  if (aria) return aria;
  const input = el as HTMLInputElement;
  if (input.labels?.length) return text(input.labels[0]);
  const labelled = el.getAttribute("aria-labelledby");
  if (labelled) return text(document.getElementById(labelled));
  return text(el).slice(0, 60) || el.getAttribute("title") || null;
}

function controlId(el: Element): string | null {
  const l = label(el);
  if (!l) return null;
  const a = area(el);
  return a && a !== l ? `${a} > ${l}` : l;
}

function findControl(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest("[data-track]") ?? target.closest(CONTROL);
}

const seenThisSession = new Set<string>();
const viewsOnScreen = new Set<string>();
let scanTimer: number | null = null;

function scan() {
  scanTimer = null;
  const newlySeen: string[] = [];
  for (const el of document.querySelectorAll(`${CONTROL}, [data-track]`)) {
    if ((el as HTMLElement).closest("[aria-hidden='true']")) continue;
    const id = controlId(el);
    if (id && !seenThisSession.has(id)) {
      seenThisSession.add(id);
      newlySeen.push(id);
    }
  }
  if (newlySeen.length) window.ipcRenderer?.send("usage:seen", "click", newlySeen);

  // Views: count each time one appears (not while it stays up).
  const now = new Set<string>();
  for (const el of document.querySelectorAll("[data-track-view]")) now.add(el.getAttribute("data-track-view")!);
  for (const d of document.querySelectorAll('[role="dialog"]')) now.add(`Dialog: ${dialogTitle(d)}`);
  for (const v of now) if (!viewsOnScreen.has(v)) send("view", v);
  viewsOnScreen.clear();
  for (const v of now) viewsOnScreen.add(v);
}

let installed = false;

export function installUsageTracking() {
  if (installed || !window.ipcRenderer) return;
  installed = true;

  document.addEventListener(
    "click",
    (e) => {
      const el = findControl(e.target);
      if (!el || (el as HTMLButtonElement).disabled) return;
      const id = controlId(el);
      if (!id) return;
      const input = el as HTMLInputElement;
      const state =
        input.type === "checkbox" || el.getAttribute("role") === "switch"
          ? input.checked || el.getAttribute("aria-checked") === "true"
            ? "on"
            : "off"
          : undefined;
      const detail = el.closest("[data-track-detail]")?.getAttribute("data-track-detail") ?? undefined;
      send("click", id, [state, detail].filter(Boolean).join(" ") || undefined);
    },
    true,
  );

  // Typed fields count once per edit (on commit), not per keystroke.
  document.addEventListener(
    "change",
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
      if (["checkbox", "radio"].includes(el.type)) return; // already counted as a click
      const id = controlId(el);
      if (id) send("click", `${id} (edited)`);
    },
    true,
  );

  new MutationObserver(() => {
    if (scanTimer === null) scanTimer = window.setTimeout(scan, 800);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-track-view", "aria-hidden"] });
  scan();
}
