/** Games in a row against the same person, for the headings in the Games tab. The stories are in docs/stories/games.md. */
import type { CardRecording } from "@/vite-env";

/** Longer than this between two games, and it's another set. */
const BREAK_MS = 15 * 60_000;

export type GameSet = { games: CardRecording[]; /** Yours, then theirs. */ score: [number, number] };

/** What's known best about them, or only who they played. */
const whoIs = ({ against, opponent }: CardRecording) => against?.code ?? against?.tag ?? against?.nametag ?? `${opponent}`;
export const nameOf = ({ against }: CardRecording) => against?.tag ?? against?.code ?? against?.nametag ?? null;

const endOf = (r: CardRecording) => r.mtimeMs + ((r.game?.length ?? 0) / 60) * 1000;

/** Newest first, the way they come. */
export function bySet(games: CardRecording[]): GameSet[] {
  const sets: GameSet[] = [];
  for (const game of games) {
    const last = sets.at(-1);
    const next = last?.games.at(-1);
    if (last && next && whoIs(next) === whoIs(game) && next.mtimeMs - endOf(game) < BREAK_MS) last.games.push(game);
    else sets.push({ games: [game], score: [0, 0] });
    const { score } = sets.at(-1)!;
    if (game.game?.winner) score[game.game.winner === "you" ? 0 : 1]++;
  }
  return sets;
}
