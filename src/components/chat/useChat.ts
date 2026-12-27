import { useCallback, useEffect, useState } from "react";
import type { CardRecording, ChatSettings, ChatState } from "@/vite-env";

/** A question that hasn't been answered yet. */
export type Pending = { recordingId: string; question: string; looked: string | null };

const READ_AGAIN_MS = 500;

/**
 * The chat about one scenario. Lives above the tabs, so an answer keeps coming while you're looking at
 * something else. Null until it's been read.
 */
export function useChat(recording: CardRecording | null, isOpen: boolean) {
  const [state, setState] = useState<{ id: string; chat: ChatState } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<{ recordingId: string; question: string; text: string } | null>(null);
  const id = recording?.id ?? null;
  const path = recording?.path ?? null;
  /** Its frames are counted from there, so the ones in the answers change with it. */
  const start = recording?.trim?.from ?? 0;

  const refresh = useCallback(async () => {
    if (!id || !path) return;
    const chat = await window.chat.get(path).catch(() => null);
    if (chat) setState({ id, chat });
  }, [id, path]);

  /** Which one a question was last opened in the Claude app about. */
  const [openedFor, setOpenedFor] = useState<string | null>(null);

  const isAnswering = pending !== null;
  useEffect(() => {
    if (!isOpen || !id || !path) return;
    let isCurrent = true;
    let again: ReturnType<typeof setTimeout>;
    const read = () =>
      window.chat
        .get(path)
        .then((chat) => isCurrent && setState({ id, chat }))
        // Its files can be in the middle of being written. Without another go the tab would stay empty.
        .catch(() => isCurrent && (again = setTimeout(read, READ_AGAIN_MS)));
    void read();
    return () => {
      isCurrent = false;
      clearTimeout(again);
    };
    // Again when an answer lands, since it may be for this one.
  }, [isOpen, id, path, start, isAnswering]);

  useEffect(() => window.chat.onConnected(() => void refresh()), [refresh]);
  useEffect(() => window.chat.onLooked((looked) => setPending((p) => p && { ...p, looked })), []);

  const ask = async (question: string, frame: number) => {
    if (!recording || pending) return;
    setError(null);
    if (state?.chat.settings.answers === "app") {
      const r = await window.chat.askInApp(recording.path, question, frame);
      if (r.ok) setOpenedFor(recording.id);
      else setError({ recordingId: recording.id, question, text: r.error });
      return;
    }
    setPending({ recordingId: recording.id, question, looked: null });
    const r = await window.chat.ask(recording.path, question, frame).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
    if (r.ok) setState((now) => (now?.id === recording.id ? { ...now, chat: { ...now.chat, turns: r.turns } } : now));
    else if (r.error) setError({ recordingId: recording.id, question, text: r.error });
    setPending(null);
  };
  const change = async (next: Partial<ChatSettings>) => {
    await window.chat.setSettings(next);
    await refresh();
  };
  const markWrong = async (turnId: string, why: string | null) => {
    if (!recording) return;
    const turns = await window.chat.markWrong(recording.path, turnId, why);
    setState((now) => (now?.id === recording.id ? { ...now, chat: { ...now.chat, turns } } : now));
  };
  const answerOffer = async (turnId: string, text: string | null) => {
    if (!recording) return;
    const turns = await window.chat.answerOffer(recording.path, turnId, text);
    setState((now) => (now?.id === recording.id ? { ...now, chat: { ...now.chat, turns } } : now));
  };
  const clear = async () => {
    if (!recording) return;
    await window.chat.clear(recording.path);
    setError(null);
    await refresh();
  };

  return {
    chat: state && state.id === id ? state.chat : null,
    /** Whatever it's answering, even when it's about another scenario. */
    pending,
    error: error?.recordingId === id ? error : null,
    ask,
    stop: () => void window.chat.stop(),
    change,
    isOpenInApp: openedFor !== null && openedFor === id,
    markWrong,
    answerOffer,
    clear,
    refresh,
  };
}
export type Chat = ReturnType<typeof useChat>;
