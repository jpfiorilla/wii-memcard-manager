/** What happened in a game or a scenario, short enough to give Claude a whole set of them. It can only point at what's on here. */
import { clock } from '../../../src/components/preview/clock'
import { ckindName } from '../gcmemcard/tmceExportHeader'
import { stageNames } from '../assistant/stages'
import { eventsOf } from '../chat/events'
import type { Scene } from '../preview/scene'

/** Things nobody talks about on their own. */
const SMALL = /^(Stand|Fall|Tumble|Jumpsquat|Jump|Walk|Dash|Run|Turn|Landing|Land|Crouch|Shield|Platform drop|Shieldstun|Thrown|Grabbed)\b/
const KEPT = [/^hits/, /^doesn't hit/, /^not L-canceled/, /% to \d+%/, /^grabs them/]

export type Moment = { id: string; frame: number }

/** `key` is what it's called in front of every id, like "A". */
export function describeMoments(scene: Scene, key: string, name: string, isGame: boolean): { text: string; moments: Moment[] } {
  const moments: Moment[] = []
  const dead = [false, false]
  const rows: { frame: number; what: string }[] = []
  for (const e of eventsOf(scene)) {
    const [did, ...rest] = e.what.split(', ')
    if (SMALL.test(did)) continue
    const where = /x (-?\d+), y (-?\d+)/.exec(e.what)
    rows.push({ frame: e.frame - 1, what: [`${e.who} ${did}`, ...rest.filter((r) => KEPT.some((k) => k.test(r))).map((r) => r.replace(/ on \d+$/, '')), ...(where ? [`at ${where[1]},${where[2]}`] : [])].join(', ') })
  }
  scene.frames.forEach((f, frame) => {
    f.sprites.forEach((s) => {
      if (s.follower) return
      const i = s.you ? 0 : 1
      if (s.isGone && !dead[i]) rows.push({ frame, what: `${s.you ? 'You lose' : 'They lose'} a stock at ${f.percents[i]}%` })
      dead[i] = Boolean(s.isGone)
    })
  })
  rows.sort((a, b) => a.frame - b.frame)
  const lines = rows.map(({ frame, what }) => {
    const id = `${key}${moments.length + 1}`
    moments.push({ id, frame })
    return `${id} ${isGame ? clock(frame) : `${(frame / 60).toFixed(1)}s`} ${what}`
  })
  const { percents } = scene.frames[0]
  return {
    moments,
    text: `${isGame ? 'Game' : 'Scenario'} ${key}, "${name}": you are ${ckindName(scene.hmn)}, they are ${ckindName(scene.cpu)}, on ${stageNames(scene.stage)}, ${isGame ? clock(scene.frames.length) : `${(scene.frames.length / 60).toFixed(1)} seconds`} long${isGame ? '' : `, starting at ${percents[0]}% and ${percents[1]}%`}.\n${lines.join('\n')}`,
  }
}
