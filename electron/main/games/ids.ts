import type { Game } from './store'

/** What the window calls a game where it would have a scenario's file. */
const PREFIX = 'game:'
export const gameIdOf = (at: string) => (at.startsWith(PREFIX) ? at.slice(PREFIX.length) : null)
/** Like a scenario, so everything that shows one can show a game. */
export const asRecording = ({ id, name, at, them, against, stocks, length, left, winner, stage, you }: Game) => ({
  id: PREFIX + id, path: PREFIX + id, name, opponent: them.ckind, opponentCostume: them.costume, against, mtimeMs: at,
  game: { stage, you: { ckind: you.ckind, costume: you.costume }, length, stocks, left, winner },
})
