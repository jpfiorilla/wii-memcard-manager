/** Turns your D-pad right presses in a finished game into clips. */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { SlippiGame } from '@slippi/slippi-js/node'
import { stageShort } from '../assistant/stages'
import type { Config } from '../clipper/config'
import { localTime } from '../clipper/localTime'
import { findMe } from '../clipper/savestates'
import { inputsFromFrames, motionBetween } from '../preview/motion'
import { pressesIn, spansOf, type Span } from './find'
import { shortName } from './names'
import { addClip, isKnown, setLookedAt, type Clip } from './store'

/** Same one each time, so looking through a replay again doesn't make it twice. */
const idOf = (replay: string, { press }: Span) => crypto.createHash('sha1').update(`${path.basename(replay)}:${press}`).digest('hex').slice(0, 16)

/** The clips it made. */
export async function makeClips(replay: string, config: Config): Promise<Clip[]> {
  const slp = await fs.readFile(replay)
  const presses = pressesIn(slp)
  const made: Clip[] = []
  if (presses.right.length) {
    const me = await findMe(replay, 'dpad-right', config)
    const spans = 'error' in me ? [] : spansOf(presses, me.playerIndex)
    if ('error' in me) console.log(`[clips] nothing from ${path.basename(replay)} (${me.error})`)
    else if (spans.length) {
      const game = new SlippiGame(replay)
      const settings = game.getSettings()
      const frames = game.getFrames()
      const them = settings?.players.find((p) => p.playerIndex !== me.playerIndex)
      const you = settings?.players.find((p) => p.playerIndex === me.playerIndex)
      const playedAt = me.startAt ? localTime(me.startAt) : null
      for (const span of spans) {
        const id = idOf(replay, span)
        if (!settings || !them || !you || (await isKnown(id))) continue
        const length = span.to - span.from + 1
        const motion = motionBetween(frames, me.playerIndex, them.playerIndex, span.from, length)
        if (!motion) continue
        const [hmn, cpu] = [motion.frames[0].hmn[0].ckind, motion.frames[0].cpu[0].ckind]
        const seconds = Math.max(0, Math.floor(span.press / 60))
        const clip: Clip = {
          ...span,
          id,
          name: [shortName(cpu), stageShort(settings.stageId ?? 0), `${Math.floor(seconds / 60)}.${String(seconds % 60).padStart(2, '0')}`, playedAt?.slice(0, 10)].filter(Boolean).join(' '),
          replay,
          at: (me.startAt ? Date.parse(me.startAt) : (await fs.stat(replay)).mtimeMs) + Math.round((span.press / 60) * 1000),
          opponent: cpu,
          opponentCostume: them.characterColor ?? 0,
          ...(me.against && { against: me.against }),
        }
        await addClip(clip, {
          base: { stage: settings.stageId ?? 0, hmn, cpu, hmnCostume: you.characterColor ?? 0, cpuCostume: them.characterColor ?? 0 },
          motion,
          inputs: { hmn: inputsFromFrames(frames, me.playerIndex, span.from, length), cpu: inputsFromFrames(frames, them.playerIndex, span.from, length) },
        })
        made.push(clip)
      }
    }
  }
  await setLookedAt(replay, slp.length)
  return made
}
