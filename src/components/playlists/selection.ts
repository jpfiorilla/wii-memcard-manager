/** Which scenarios are selected, by path. The lead is the one in the player; a range starts at the anchor. */
export type Selection = { lead: string | null; anchor: string | null; others: string[] };

export const NOTHING: Selection = { lead: null, anchor: null, others: [] };
export const only = (path: string | null): Selection => ({ lead: path, anchor: path, others: [] });

/** The selection as it is on the card now, which can have changed since. Something is always selected. */
export function onCard({ lead, anchor, others }: Selection, card: string[]): Selection {
  const has = (path: string | null) => path !== null && card.includes(path);
  const left = others.filter(has);
  if (has(lead)) return { lead, anchor: has(anchor) ? anchor : lead, others: left.filter((p) => p !== lead) };
  return left.length ? { lead: left[0], anchor: left[0], others: left.slice(1) } : only(card[0] ?? null);
}

export type ClickKeys = { shift: boolean; more: boolean };

/**
 * Clicking works as it does in a file list: on its own, with Shift for a range, with Command or Ctrl to add or take out one.
 * Unlike there, clicking one of several selected keeps them all and only moves the player to it.
 */
export function clicked(now: Selection, path: string, { shift, more }: ClickKeys, card: string[]): Selection {
  const selected = now.lead === null ? [] : [now.lead, ...now.others];
  if (shift && now.anchor !== null) {
    const [from, to] = [card.indexOf(now.anchor), card.indexOf(path)].sort((a, b) => a - b);
    const range = card.slice(from, to + 1);
    const kept = more ? selected.filter((p) => !range.includes(p)) : [];
    return { lead: path, anchor: now.anchor, others: [...kept, ...range.filter((p) => p !== path)] };
  }
  if (!more) return selected.includes(path) ? { lead: path, anchor: path, others: selected.filter((p) => p !== path) } : only(path);
  if (!selected.includes(path)) return { lead: path, anchor: path, others: selected };
  const left = selected.filter((p) => p !== path);
  // The last one stays: the player always shows something.
  return left.length ? { lead: left[0], anchor: path, others: left.slice(1) } : now;
}
