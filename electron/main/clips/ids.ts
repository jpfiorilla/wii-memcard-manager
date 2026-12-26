import type { Clip } from './store'

/** What the window calls a clip where it would have a scenario's file. */
const PREFIX = 'clip:'
export const clipIdOf = (gciPath: string) => (gciPath.startsWith(PREFIX) ? gciPath.slice(PREFIX.length) : null)
/** Like a scenario, so everything that shows one can show a clip. */
export const asRecording = ({ id, name, opponent, opponentCostume, against, at }: Clip) => ({ id: PREFIX + id, path: PREFIX + id, name, opponent, opponentCostume, against, mtimeMs: at })
