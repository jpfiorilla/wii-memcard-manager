/** A real exchange, Marth against Roy on Battlefield, with nothing in it that says who played. */
import clip from './fixtures/clips/marth-roy-battlefield.json'
import type { Inputs } from '../electron/main/preview/inputs'
import type { Motion } from '../electron/main/preview/motion'
import { buildScene, type Scene } from '../electron/main/preview/scene'

export const exchange = (): Promise<Scene> => {
  const { stage, hmn, cpu } = clip
  const motion = clip.motion as unknown as Motion
  return buildScene({ stage, hmn, cpu, hmnCostume: 0, cpuCostume: 0 }, motion.frames, { load: async () => new Map() }, clip.inputs as unknown as Inputs, motion.around)
}
