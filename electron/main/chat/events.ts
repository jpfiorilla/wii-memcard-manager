/**
 * A clip as a list of what happened: which frame, who, what, and how it connects to what came before. The app
 * does this counting so that Claude never has to. Frames are numbered from 1, like in the player.
 */
import { STAGES } from '../../../src/components/preview/stages'
import { ckindName } from '../gcmemcard/tmceExportHeader'
import type { FrameState } from '../preview/frameStates'
import type { ControllerInput } from '../preview/inputs'
import type { Scene } from '../preview/scene'
import { stageNames } from '../assistant/stages'

/** `last` is the last frame of it. */
export type ClipEvent = { frame: number; last: number; who: 'You' | 'Them'; what: string }
type Side = 0 | 1
const WHO = ['You', 'Them'] as const

const BUTTONS: [bit: number, name: string][] = [[1, 'Z'], [2, 'R'], [4, 'L'], [8, 'X'], [16, 'Y'], [32, 'B'], [64, 'A'], [128, 'D-pad up']]
/** Nothing done yet, so not what they did with being able to act. */
const WAITING = new Set(['Stand', 'Fall', 'Tumble'])

/** No end to wait for, but nothing they can do about it either. */
const HELPLESS = new Set(['Knockdown', 'Grabbed', 'Thrown', 'Stunned', 'Shield break', 'Wall bounce', 'Dead', 'Helpless'])

/** The frame they could first act on, from 0, or null when something else came first. */
function freeAt(s: FrameState): number | null {
  const goal = s.iasa ?? (s.kind === 'hitstun' ? s.length : undefined)
  const at = goal === undefined ? -1 : s.counts.findIndex((n) => n >= goal)
  if (at >= 0) return s.from + at
  // They acted on the very frame they could, so it never got counted.
  if (s.iasa !== undefined && s.counts[s.counts.length - 1] === s.iasa - 1) return s.to
  return s.length !== undefined && s.counts[s.counts.length - 1] >= s.length - (s.kind === 'hitstun' ? 1 : 0) ? s.to : null
}

const span = (from: number, to: number) => (to - from > 1 ? `${from + 1}-${to}` : `${from + 1}`)

function eventsOfSide(scene: Scene, side: Side): ClipEvent[] {
  const { frames } = scene
  const mine = scene.states![side]
  const theirs = scene.states![side === 0 ? 1 : 0]
  let free: number | null = null

  /** For a hit on them: whether they could have done anything since the last one. */
  const wasItTrue = (hit: number): string | null => {
    const before = theirs.filter((s) => s.kind === 'hitstun' && s.from < hit && (s.counts[0] === 0 || s.from === 0)).pop()
    if (!before) return null
    for (const s of theirs.filter((t) => t.from >= before.from && t.from < hit)) {
      const out = s.kind === 'open' && !s.iasa && !HELPLESS.has(s.name) ? s.from : s.name === 'Jumpsquat' ? null : freeAt(s)
      if (out !== null && out < hit) return `not true, they could act from ${out + 1}`
    }
    const now = theirs.find((t) => t.from < hit && t.to >= hit)!
    return now.kind === 'hitstun' ? 'true, they were still in hitstun' : `they were still in ${now.name}`
  }

  return mine.map((s) => {
    const parts: string[] = [s.name]
    const isActing = s.kind === 'move' || (s.kind === 'open' && !WAITING.has(s.name))
    if (isActing && free !== null && s.from >= free) {
      const late = s.from - free
      parts.push(late ? `${late} frame${late > 1 ? 's' : ''} after they could act` : 'first frame they could act')
    }
    if (isActing) free = null

    if (s.kind === 'hitstun') {
      const from = frames[Math.max(0, s.from - 1)].percents[side]
      const to = frames[Math.min(frames.length - 1, s.from)].percents[side]
      if (s.counts[0] === 0) parts.push(`hit on ${s.from + 1}`, ...(to > from ? [`${from}% to ${to}%`] : [`at ${to}%`]))
      parts.push(`${s.length} frames`)
    }
    if (s.kind === 'shieldstun' && s.length) parts.push(`${s.length} frames`)
    if (s.name === 'Ledge' && s.ledge && s.to < frames.length) parts.push(`${Math.max(0, s.ledge[1] - s.to)} invul frames left after`)
    if (s.name.endsWith(' land') && s.length) {
      parts.push(`${s.length} frames`, ...(s.lCanceled === undefined ? [] : [s.lCanceled ? 'L-canceled' : 'not L-canceled']))
    }
    for (const [first, last] of s.hits ?? []) {
      const at = s.counts.flatMap((n, i) => (n >= first && n <= last ? [s.from + i] : []))
      if (!at.length) continue
      const until = at[at.length - 1] + 1
      parts.push(`hitboxes out ${span(at[0], until)}`)
      const hit = s.connected?.find(([a]) => a >= at[0] && a < until)?.[0]
      const shielded = theirs.find((t) => t.kind === 'shieldstun' && t.counts[0] <= 1 && t.from >= at[0] && t.from < until)
      if (hit !== undefined) parts.push(`hits on ${hit + 1}`, ...[wasItTrue(hit)].filter((x) => x !== null))
      else if (shielded) parts.push(`hits shield on ${shielded.from + 1}`)
      else if (until < frames.length || at.length > last - first) parts.push(theirs.some((t) => /^(Grabbed|Thrown)$/.test(t.name) && t.from >= at[0] && t.from <= until) ? 'grabs them' : "doesn't hit")
    }
    for (const [a, b] of s.invul ?? []) parts.push(`invul ${span(a, b)}`)
    // Leaving the ground isn't something they got to choose.
    const next = s.name === 'Jumpsquat' ? null : freeAt(s)
    if (next !== null) {
      free = next
      if (next < frames.length) parts.push(`can act from ${next + 1}`)
    }
    const me = frames[s.from].sprites.find((p) => p.you === (side === 0) && !p.follower)
    if (me) parts.push(`at x ${Math.round(me.x)}, y ${Math.round(me.y)}`)
    return { frame: s.from + 1, last: s.to, who: WHO[side], what: parts.join(', ') }
  })
}

export function eventsOf(scene: Scene): ClipEvent[] {
  return ([0, 1] as const)
    .flatMap((side) => eventsOfSide(scene, side))
    .sort((a, b) => a.frame - b.frame)
}

const whole = (n: number) => Math.round(n) || 0

/** The clip in words: who, where, how long, then every event. */
export function describeClip(scene: Scene): string {
  const stage = STAGES[scene.stage]
  const ledge = stage && Math.max(...stage.ground.split(' ').map((p) => Number(p.split(',')[0])))
  const { percents } = scene.frames[0]
  return [
    `You: ${ckindName(scene.hmn)}, ${percents[0]}% at the start. Them: ${ckindName(scene.cpu)}, ${percents[1]}%.`,
    `Stage: ${stageNames(scene.stage)}.${ledge ? ` Ledges at x -${Math.round(ledge)} and ${Math.round(ledge)}, floor at y 0.` : ''}${
      stage?.platforms.length ? ` Platforms: ${stage.platforms.map(([a, b, y]) => `x ${whole(a)} to ${whole(b)} at y ${whole(y)}`).join('; ')}.${stage.moving ? ' They move.' : ''}` : ''
    }`,
    `${scene.frames.length} frames, 60 a second, numbered from 1.`,
    '',
    'frames   who   what',
    ...eventsOf(scene).map((e) => `${(e.last > e.frame ? `${e.frame}-${e.last}` : `${e.frame}`).padEnd(7)}  ${e.who.padEnd(4)}  ${e.what}`),
  ].join('\n')
}

function describeInput(i: ControllerInput | null | undefined): string {
  if (!i) return 'no inputs recorded'
  const [buttons, x, y, cx, cy, trigger] = i
  const held = BUTTONS.filter(([bit]) => buttons & bit).map(([, name]) => name)
  return [
    ...(held.length ? [held.join('+')] : []),
    ...(x || y ? [`stick ${x},${y}`] : []),
    ...(cx || cy ? [`c ${cx},${cy}`] : []),
    ...(trigger ? [`trigger ${trigger}`] : []),
  ].join(' ') || 'nothing'
}

export const MOST_FRAMES = 60

/** Frame by frame: the count into what each is doing, where they are, and what they're pressing. From 1, both ends included. */
export function lookAt(scene: Scene, from: number, to: number): string {
  const count = scene.frames.length
  const first = Math.max(1, Math.min(count, from))
  const last = Math.min(count, Math.max(first, to), first + MOST_FRAMES - 1)
  const rows = ['frame | who: state count/length, x, y, percent, pressing']
  for (let n = first; n <= last; n++) {
    const f = scene.frames[n - 1]
    const sides = ([0, 1] as const).map((i) => {
      const s = scene.states![i].find((v) => n - 1 >= v.from && n - 1 < v.to)
      const p = f.sprites.find((v) => v.you === (i === 0) && !v.follower)
      const at = s?.counts[n - 1 - s.from]
      const isLag = s && n - 1 > s.from && at === s.counts[n - 2 - s.from]
      return `${WHO[i]}: ${s?.name ?? 'gone'} ${at ?? ''}${s?.length ? `/${s.length}` : ''}${isLag ? ' held' : ''}, ${p ? `${p.x.toFixed(1)}, ${p.y.toFixed(1)}` : 'not there'}, ${f.percents[i]}%, ${describeInput(f.inputs?.[i])}`
    })
    rows.push(`${n} | ${sides.join(' | ')}`)
  }
  if (last < to && last < count) rows.push(`Stopped at ${last}. Ask for the rest if you need it.`)
  return rows.join('\n')
}

/** Few enough frames late that it could have been true. */
const NEAR_MISS = 12

/**
 * The one that always fits, then questions about what happened in this clip, the most useful first. Only about moments
 * someone had a choice in: a hit that was true off the last one isn't a question, but what started it is.
 */
export function startersFor(scene: Scene): string[] {
  const events = eventsOf(scene)
  const nameOf = (e: ClipEvent) => e.what.split(',')[0]
  const isHit = (e: ClipEvent) => / hits on /.test(e.what)
  const hits = events.filter((e) => e.who === 'You' && isHit(e))
  const out: string[] = []

  const shielded = events.find((e) => e.who === 'You' && /hits shield/.test(e.what))
  if (shielded && hits.some((h) => h.frame < shielded.frame)) out.push(`How'd they shield my ${nameOf(shielded)}?`)

  const late = hits.findIndex((e, i) => {
    const miss = / hits on (\d+), not true, they could act from (\d+)/.exec(e.what)
    return i > 0 && miss !== null && Number(miss[1]) - Number(miss[2]) <= NEAR_MISS
  })
  if (late > 0) out.push(`Could I have made ${nameOf(hits[late - 1])} into ${nameOf(hits[late])} true?`)

  // Being grabbed or hit out of nothing, not what they got from it.
  const start = events.find((e) => (e.who === 'You' ? nameOf(e) === 'Grabbed' && e.frame > 1 : isHit(e) && !/they were still in/.test(e.what)))
  if (start) out.push(`How'd they get that ${start.who === 'You' ? 'grab' : nameOf(start).replace(/^[A-Z]/, (c) => c.toLowerCase())}?`)

  const you = ckindName(scene.hmn)
  return [`What should ${scene.hmn === scene.cpu ? `my ${you}` : you} have done?`, ...out.slice(0, 2)]
}
