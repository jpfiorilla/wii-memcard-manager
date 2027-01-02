/** The messages in the header, one at a time. The stories are in docs/stories/messages.md. */
import { useSyncExternalStore, type ReactNode } from "react";
import type { CardRecording } from "@/vite-env";
import type { HotkeyId } from "@/hotkeys";
import { together, wordsFor, type News } from "./words";

export type Message = {
  key: number;
  title: ReactNode;
  body?: string;
  /** Stays until it's closed. */
  isProblem?: true;
  isInTrash?: true;
  still?: CardRecording;
  action?: { label: string; hotkey?: HotkeyId; run: () => void };
  news?: News;
};
type New = Omit<Message, "key">;

/** The last one, and the last problem, which comes back when the other one is gone. */
let now: { latest: Message | null; problem: Message | null } = { latest: null, problem: null };
const listeners = new Set<() => void>();
const set = (next: typeof now) => {
  now = next;
  listeners.forEach((l) => l());
};
let keys = 0;

export function say(message: New): Message {
  const mine = { ...message, key: ++keys };
  set(mine.isProblem ? { latest: null, problem: mine } : { ...now, latest: mine });
  return mine;
}
export const sayProblem = (title: string, body?: string, action?: Message["action"]) => say({ title, body, action, isProblem: true });
export const close = ({ key }: Message) => set({ latest: now.latest?.key === key ? null : now.latest, problem: now.problem?.key === key ? null : now.problem });
export const useMessage = () => {
  const { latest, problem } = useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => now,
  );
  return latest ?? problem;
};

/** A new version on its way that you asked for. The app restarts by itself at the end of it. */
export type Updating = { version: string; progress: number };
let updating: Updating | null = null;
export const setUpdating = (next: Updating | null) => {
  updating = next;
  listeners.forEach((l) => l());
};
export const useUpdating = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => updating,
  );

/** How much of a video is done, from 0 to 1. Whole games take minutes. */
let exporting: number | null = null;
export const setExporting = (next: number | null) => {
  exporting = next;
  listeners.forEach((l) => l());
};
export const useExporting = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => exporting,
  );

const clicks = new Map<number, () => void>();

/** For something that took a while: a Mac notification when you've gone to do something else, or here when you haven't. */
export async function sayWhenDone(message: New & { title: string }) {
  if (!document.hasFocus()) {
    const id = ++keys;
    clicks.set(id, () => message.action?.run());
    if (await window.messages.notify(id, message.title, message.body)) return;
    clicks.delete(id);
  }
  say(message);
}

/** Somewhere a message can take you. */
export type Place = { to: "scenarios" | "clips" | "games"; paths: string[] } | { to: "trash" } | { to: "chat"; about: string };
let goThere: (place: Place) => void = () => {};
/** The main screen says how to get there. */
export const setGoTo = (go: typeof goThere) => void (goThere = go);
export const goTo = (place: Place) => goThere(place);

const show = (news: News) => {
  if (news.about === "deletedOnWii") goTo({ to: "trash" });
  if (news.about === "saved") {
    const to = news.scenarios.length ? "scenarios" : "clips";
    goTo({ to, paths: news[to].map((i) => i.path) });
  }
};

const sayNews = (more: News) => {
  const news = together(now.latest?.news, more);
  const first = news.about === "saved" ? (news.scenarios[0] ?? news.clips[0]) : null;
  say({
    ...wordsFor(news),
    news,
    ...(first && { still: { id: first.path, path: first.path, name: first.name, opponent: null, mtimeMs: 0 } }),
    ...(news.about === "deletedOnWii" && { isInTrash: true }),
    ...(news.about === "other" ? news.isProblem && { isProblem: true } : { action: { label: "Show", run: () => show(news) } }),
  });
};

/** Starts listening to the app behind the window. */
export function listenForNews() {
  window.messages.onSay(sayNews);
  window.messages.onShow((news) => (news.about === "other" ? sayNews(news) : show(news)));
  window.messages.onClicked((id) => {
    clicks.get(id)?.();
    clicks.delete(id);
  });
}
