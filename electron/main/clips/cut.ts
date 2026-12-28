/** Part of a replay, the way clips and games are kept. */
import type { GameStartType } from '@slippi/slippi-js'
import { motionBetween, withStage, type ReplayFrames } from '../preview/motion'
import type { ClipMotion } from './store'

/** Null when they aren't both there. */
export function cutOf(frames: ReplayFrames, settings: Pick<GameStartType, 'stageId' | 'players'>, you: number, them: number, from: number, length: number): Pick<ClipMotion, 'base' | 'motion'> | null {
  const motion = motionBetween(frames, you, them, from, length)
  if (!motion) return null
  const costume = (port: number) => settings.players.find((p) => p.playerIndex === port)?.characterColor ?? 0
  const base = { stage: settings.stageId ?? 0, hmn: motion.frames[0].hmn[0].ckind, cpu: motion.frames[0].cpu[0].ckind, hmnCostume: costume(you), cpuCostume: costume(them) }
  return { base, motion: withStage(motion, base.stage, from, frames) }
}
