/** What can be taken back since the app was opened, last one first. Command Z always works, and so does Undo in the message about it. */
import { close, say, type Message } from "@/components/messages/messages";

const undos: (() => void)[] = [];

/** Says what happened, with Undo in it. */
export function sayWithUndo(message: Pick<Message, "title" | "body" | "isInTrash">, undo: () => Promise<unknown>) {
  const run = () => {
    const at = undos.indexOf(run);
    if (at < 0) return;
    undos.splice(at, 1);
    close(said);
    void undo();
  };
  undos.push(run);
  const said = say({ ...message, action: { label: "Undo", hotkey: "undo", run } });
}

export const undoLast = () => undos.at(-1)?.();
