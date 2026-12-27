import type { Clip } from './store'

/** What the window calls a clip where it would have a scenario's file. */
const PREFIX = 'clip:'
export const clipIdOf = (gciPath: string) => (gciPath.startsWith(PREFIX) ? gciPath.slice(PREFIX.length) : null)
/** Like a scenario, so everything that shows one can show a clip. */
export const asRecording = ({ id, name, opponent, opponentCostume, against, at, punish, trim }: Clip) => ({ id: PREFIX + id, path: PREFIX + id, name, opponent, opponentCostume, against, mtimeMs: at, ...(punish && { punish: { move: punish.move, plus: punish.plus, at: Math.max(0, punish.at - (trim?.from ?? 0)) } }), ...(trim && { trim }) })

/** When a frame of the game happened, going by the start of the game in the save's name (TMREC_12262026_204531_…), which is on your clock. */
export function momentIn(saveName: string, frame: number): number | null {
  const [, month, day, year, hour, minute, second] = (/^TMREC_(\d\d)(\d\d)(\d{4})_(\d\d)(\d\d)(\d\d)/.exec(saveName) ?? []).map(Number)
  return year ? new Date(year, month - 1, day, hour, minute, second).getTime() + Math.round((frame / 60) * 1000) : null
}
