/** What there was out of shield after someone was plus on it. Worked out in electron/main/preview/outOfShield.ts. */
import type { AERIALS } from "./tries";

export type PunishMove = "grab" | "upSmash" | "upB" | "shine" | (typeof AERIALS)[number];
export type Punish = {
  /** The frame it hit the shield. */
  from: number;
  who: "you" | "them";
  /** The first frame they could act, and the first one the other could. */
  free: number;
  until: number;
  /** Every move that would have hit, and the last frame they could have started it. The one with the most time first. */
  moves: { move: PunishMove; last: number }[];
  /** They got them for it, even if it was a little late. */
  isTaken?: true;
};

/** Less time than this and it was never realistic. */
const ENOUGH = 3;

/** How long they had for a move. */
export const framesFor = ({ free }: Punish, { last }: Punish["moves"][number]) => last - free + 1;

/** The ones they had time for and didn't take. */
export const missedIn = (punishes: Punish[] = []) => punishes.filter((p) => !p.isTaken && p.moves.some((m) => framesFor(p, m) >= ENOUGH));

/** What there still was on that frame, the one with the most time. Undefined once it's too late. */
export const punishAt = ({ moves }: Punish, at: number) => moves.find((m) => m.last >= at);
