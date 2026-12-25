import { useState } from "react";

export type CardView = "list" | "grid";
const VIEW_KEY = "card-view";
/** "stills" is what the grid was saved as up to 1.8.2. */
const savedView = (): CardView => (["grid", "stills"].includes(localStorage.getItem(VIEW_KEY) ?? "") ? "grid" : "list");

/** Whether the card shows as names or as stills. Stays that way after a restart. */
export function useCardView() {
  const [view, setView] = useState(savedView);
  const show = (next: CardView) => {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  };
  return [view, show] as const;
}
