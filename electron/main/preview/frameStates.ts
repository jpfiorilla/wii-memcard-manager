/**
 * What each character is doing on every frame, in Melee words: which move, how far into it, when they
 * can act, and whether they're in hitstun, in shieldstun or invulnerable. Hitstun, shieldstun and
 * landing lag come from the replay; how long moves last from frameData.json. See docs/frame-data-plan.md.
 */
import { characters } from './art'
import charactersData from './characters.json'
import data from './frameData.json'
import type { FighterPose } from './readSavestate'

/** Length, IASA (0 when it has none), then the first and last frame of each hit. */
type Move = [length: number, iasa: number, ...hits: number[]]
const moves = (data as unknown as { moves: Record<string, Record<string, Move>> }).moves
const actions = charactersData.actions as string[]

/** Internal character id (what replay frames and frameData.json use) -> CKIND. */
export const CKIND_BY_INTERNAL = [8, 2, 0, 1, 4, 5, 6, 19, 11, 12, 14, 14, 13, 16, 17, 15, 10, 7, 9, 18, 21, 22, 20, 24, 3, 25, 23]
const FOX = 2
const FALCO = 20
const LINK = 6
const PEACH = 12
/** By CKIND. */
const JUMPSQUATS = [4, 5, 3, 4, 3, 8, 6, 4, 4, 4, 5, 4, 5, 5, 3, 5, 3, 5, 6, 3, 5, 4, 4, 5, 3, 6]

/**
 * By CKIND, fThrow, bThrow, upThrow and dThrow: how long they last on someone who weighs 100. From FightCore, and the same
 * in every throw in 155 replays. G&W is measured, since he has Mario's there. The rest only show a count: DK carries them,
 * and Kirby goes up with them.
 */
const THROWS: (number | null)[][] = [
  [39, 49, 43, 39], [null, 39, 43, 59], [33, 38, 38, 43], [69, null, 69, null], [null, null, 79, 87], [59, 39, 43, 39], [39, 39, 49, 49],
  [27, 66, 39, 39], [27, 66, 39, 39], [31, 44, 44, 42], [74, 49, 69, 49], [52, 52, 55, 49], [33, 49, 49, 64], [43, 49, 43, 47],
  [49, 39, 59, 49], [35, 49, 41, 84], [41, 41, 41, 41], [39, 43, 43, 43], [49, 49, 49, 64], [47, 47, 57, 57], [33, 38, 38, 43],
  [39, 39, 49, 49], [27, 66, 39, 39], [31, 44, 44, 42], [43, 49, 43, 47], [39, 49, 43, 39],
]
const THROW_F = 219

const everyone = (move: Move) => Object.fromEntries(JUMPSQUATS.map((_, ckind) => [ckind, move]))
const each = (length: number, ...ckinds: number[]) => Object.fromEntries(ckinds.map((ckind): [number, Move] => [ckind, [length, 0]]))
/**
 * What libmelee doesn't have, or is a frame off on, by action and then CKIND. Measured in 155 replays. Airdodges and dash attacks are from FightCore, and Marth's ledge attack from SmashWiki. Some start from 0, and those are one less here, like libmelee's.
 */
const MORE: Record<number, Record<number, Move>> = {
  // Airdodge
  236: { ...everyone([49, 0]), ...each(48, 7, 8, 11, 14, 22), ...each(39, 10) },
  // Shield drop
  180: { ...each(15, 0, 3, 5, 9, 10, 16), ...each(14, 1, 2, 8, 19, 20), ...each(13, 12, 15) },
  // Pummel
  217: { ...each(23, 0, 2, 9, 10, 19), ...each(24, 6, 12), ...each(29, 3, 15) },
  // Dash attack
  50: {
    1: [54, 0, 9, 20], 4: [63, 60, 9, 43], 5: [59, 56, 10, 17], 7: [63, 59, 4, 4, 10, 10, 16, 16, 22, 22, 29, 29, 37, 37],
    8: [48, 38, 6, 25], 15: [39, 39, 4, 14], 17: [43, 42, 10, 23], 23: [57, 40, 12, 15],
  },
  // Getups, face up and face down
  186: everyone([29, 0]),
  194: everyone([29, 0]),
  // Getup rolls
  188: everyone([35, 0]),
  189: everyone([35, 0]),
  // Techs and tech rolls
  199: each(25, 12),
  200: each(39, 3, 12),
  201: each(39, 3, 12),
  // Rolls and spotdodge
  233: each(31, 22),
  234: each(31, 22),
  235: { ...each(22, 22), ...each(27, 11) },
  // Marth's ledge attack over 100%
  256: { 9: [68, 0, 38, 41] },
}
function movesOf(ckind: number): Record<string, Move> {
  const more = Object.entries(MORE).flatMap(([action, by]) => (by[ckind] ? [[action, by[ckind]]] : []))
  return { ...moves[CKIND_BY_INTERNAL.indexOf(ckind)], ...Object.fromEntries(more) }
}

/** Frames into the scenario, up to but not including the second one. */
type Range = [from: number, to: number]
/** What a character is doing for a stretch of frames. */
export type FrameState = {
  from: number
  to: number
  name: string
  /** "open" has no end to wait for: standing, dashing, falling. */
  kind: 'move' | 'hitstun' | 'shieldstun' | 'open'
  /** The count on each frame. It holds in hitlag, like the move does. */
  counts: number[]
  /** How long it lasts, when that's known. */
  length?: number
  /** The first frame they can act on, for a move that lets them before it's over. */
  iasa?: number
  /** The first and last count of each hit. */
  hits?: [number, number][]
  invul?: Range[]
  /** For hitstun that ended on the floor, teched or not: the frame they hit it, and them lying there. `o` is an index into Scene.outlines, and `t` goes after moving it to where they are. */
  down?: { at: number; o: number; t: string }
  /** Holding a smash. */
  charging?: Range[]
  /** From a hit connecting until its hitboxes are gone. */
  connected?: Range[]
  /** For an aerial's landing. */
  lCanceled?: boolean
  /** For a missed L-cancel: frames late, or early when it's below 0. Null when they never pressed it, and missing when that isn't known. */
  lMissedBy?: number | null
  /** From grabbing the ledge until the invul it gives is over. They keep what's left when they let go. Can start before the clip does. */
  ledge?: Range
  /** For a getup: where its invul ends, whether that's its own or the rest of the ledge's. */
  invulTo?: number
}

/** What the game calls it -> what we do. The first match wins. */
const NAMES: [RegExp, string][] = [
  [/^Dead/, 'Dead'],
  [/^Rebirth|^Entry/, 'Respawn'],
  [/^Attack1/, 'Jab'],
  [/^AttackDash/, 'Dash attack'],
  [/^AttackS3/, 'fTilt'],
  [/^AttackHi3/, 'upTilt'],
  [/^AttackLw3/, 'dTilt'],
  [/^AttackS4/, 'fSmash'],
  [/^AttackHi4/, 'upSmash'],
  [/^AttackLw4/, 'dSmash'],
  [/^AttackAirN/, 'nAir'],
  [/^AttackAirF/, 'fAir'],
  [/^AttackAirB/, 'bAir'],
  [/^AttackAirHi/, 'upAir'],
  [/^AttackAirLw/, 'dAir'],
  [/^LandingAirN/, 'nAir land'],
  [/^LandingAirF/, 'fAir land'],
  [/^LandingAirB/, 'bAir land'],
  [/^LandingAirHi/, 'upAir land'],
  [/^LandingAirLw/, 'dAir land'],
  [/^LandingFallSpecial/, 'Landing lag'],
  [/^Landing/, 'Land'],
  [/^DamageFall/, 'Tumble'],
  [/^DamageSong|^FuraFura|^DamageIce|^DamageBind|^Bury/, 'Stunned'],
  [/^ShieldBreak/, 'Shield break'],
  [/^Thrown/, 'Thrown'],
  [/^Capture|^Shouldered|^Yoshi|^Kirby|^Swallow/, 'Grabbed'],
  [/^CatchAttack/, 'Pummel'],
  [/^CatchDash$/, 'Dash grab'],
  [/^Catch(Wait|Pull|DashPull|Cut)/, 'Holding'],
  [/^Catch/, 'Grab'],
  [/^ThrowF/, 'fThrow'],
  [/^ThrowB/, 'bThrow'],
  [/^ThrowHi/, 'upThrow'],
  [/^ThrowLw/, 'dThrow'],
  [/^GuardReflect/, 'Powershield'],
  [/^GuardOff/, 'Shield drop'],
  [/^Guard/, 'Shield'],
  [/^EscapeAir/, 'Airdodge'],
  [/^Escape$/, 'Spotdodge'],
  [/^Escape/, 'Roll'],
  [/^KneeBend/, 'Jumpsquat'],
  [/^PassiveWallJump/, 'Walljump'],
  [/^JumpAerial/, 'Double jump'],
  [/^Jump/, 'Jump'],
  [/^FallSpecial/, 'Helpless'],
  [/^Fuwafuwa/, 'Float'],
  [/^Fall|^Pass$|^MissFoot/, 'Fall'],
  [/^Dash/, 'Dash'],
  [/^Run|^TurnRun/, 'Run'],
  [/^Walk/, 'Walk'],
  [/^Turn/, 'Turn'],
  [/^Wait|^Ottotto/, 'Stand'],
  [/^Appeal/, 'Taunt'],
  [/^FlyReflect|^Stop(Wall|Ceil)/, 'Wall bounce'],
  [/^Squat/, 'Crouch'],
  [/^CliffJump/, 'Ledge jump'],
  [/^CliffAttack/, 'Ledge attack'],
  [/^CliffEscape/, 'Ledge roll'],
  [/^CliffClimb/, 'Ledge getup'],
  [/^Cliff/, 'Ledge'],
  [/^DownAttack/, 'Getup attack'],
  [/^DownStand/, 'Getup'],
  [/^DownFow|^DownBack/, 'Getup roll'],
  [/^Down/, 'Knockdown'],
  [/^PassiveStand/, 'Tech roll'],
  [/^Passive/, 'Tech'],
  [/^Rebound/, 'Clank'],
  [/^Special(Air)?S/, 'sideB'],
  [/^Special(Air)?Hi|^ItemParasol/, 'upB'],
  [/^Special(Air)?Lw/, 'downB'],
  [/^Special(Air)?N|^Eat/, 'neutralB'],
]

const COMMON = 341
const HITSTUN: [number, number] = [75, 91]
const DAMAGE_AIR: [number, number] = [84, 86]
const DAMAGE_FLY: [number, number] = [87, 91]
const SHIELDSTUN = 181
const LANDING_AERIAL: [number, number] = [70, 74]
const LANDING_DAIR = 74
const LANDING_SPECIAL = 43
const LANDING = 42
/** Landing with nothing out. By CKIND where it isn't 4: DK, Bowser and Ganon. Measured in 396 replays, Bowser from SmashWiki. */
const EMPTY_LANDING: Record<number, number> = { 1: 5, 5: 6, 25: 5 }
/** Hitting the floor without a tech, face up or down. They can't get up before it's over. */
const BOUNCES = [183, 191]
const BOUNCE_LENGTH = 26
const JUMPSQUAT = 24
const SMASHES: [number, number] = [58, 64]
const LANDING_LENGTH = 30
/** Their sideB says when the next hit of it can start, not when they can act. */
const HAS_CHAIN = [9, 23]
/** Grabbing the ledge takes this long, less for Link. */
const LEDGE_GRAB = 7
const LINK_LEDGE_GRAB = 3
/** Invul goes on this long after that. Both are the same in SmashWiki and in 388 replays. */
const LEDGE_INVUL = 30
const SHIELDSTUN_LENGTH = 20

const isIn = (action: number, [first, last]: [number, number]) => action >= first && action <= last
const gameName = (p: FighterPose) => actions[p.action] || characters[p.ckind]?.specials[p.action] || ''

/** Includes the extra jumps Puff and Kirby have. */
export const isDoubleJump = (p: FighterPose) => gameName(p).startsWith('JumpAerial')

function nameOf(p: FighterPose): string {
  const name = NAMES.find(([pattern]) => pattern.test(gameName(p)))?.[1] ?? (p.action < COMMON ? 'Item' : 'Special')
  // Their names are the wrong way around for her: this is the turnip, and the other one is Toad.
  if (p.ckind === PEACH && (name === 'neutralB' || name === 'downB')) return name === 'neutralB' ? 'downB' : 'neutralB'
  if (p.ckind !== FOX && p.ckind !== FALCO) return name
  return name === 'downB' ? 'Shine' : name === 'neutralB' ? 'Laser' : name
}

type MoveData = { name: string; length: number; iasa?: number; hits: [number, number][] }

const LUIGI = 7
/** These count from 0 in the game, so they're a frame later than libmelee says. Compared with replays. */
const countsFrom0 = (ckind: number, name: string) => name === 'Grab' || name === 'Dash grab' || (ckind === LUIGI && name === 'Jab')

/**
 * What libmelee has on a character's moves, by our names. Specials are in specials.ts, because they're often a few
 * of these in a row.
 */
export function moveData(ckind: number): { jumpsquat: number; moves: MoveData[] } {
  const all = Object.entries(movesOf(ckind)).filter(([action]) => Number(action) < COMMON)
  return {
    jumpsquat: JUMPSQUATS[ckind],
    moves: all.map(([action, [length, iasa, ...hits]]) => {
      const name = nameOf({ ckind, action: Number(action) } as FighterPose)
      const extra = countsFrom0(ckind, name) ? 1 : 0
      return {
        name,
        length: length + extra,
        ...(iasa && { iasa: iasa + extra }),
        hits: hits.flatMap((n, i) => (i % 2 ? [] : [[n + extra, hits[i + 1] + extra] as [number, number]])),
      }
    }),
  }
}

const isHit = (p: FighterPose) => isIn(p.action, HITSTUN)
const isStuck = (p: FighterPose) => isHit(p) && (Boolean(p.lag) || (p.stun ?? 0) > 0)
const SLACK = 0.01

/** Whether this frame carries on from the one before, or starts something new. */
export function isSameState(before: FighterPose, p: FighterPose): boolean {
  if (isHit(before) && isHit(p)) {
    if (isStuck(before) !== isStuck(p)) return false
    // Another hit: hitlag starts again, or there's more hitstun than there was.
    return (p.lag ?? 0) <= (before.lag ?? 0) && (p.stun ?? 0) <= (before.stun ?? 0)
  }
  // A special going from the ground to the air changes state partway through.
  const goesOn = p.action >= COMMON && before.action >= COMMON && p.animFrame > 1 + SLACK && nameOf(p) === nameOf(before)
  return (p.action === before.action || goesOn) && p.animFrame >= before.animFrame - SLACK
}

/** How much the game's own counter goes up a frame: faster is a shorter landing, shieldstun or throw. */
function speedOf(run: FighterPose[]): number | null {
  const free = run.filter((p) => !p.lag)
  const last = Math.min(2, free.length - 1)
  const step = last > 0 ? free[last].animFrame - free[last - 1].animFrame : 0
  return step > 0 ? step : null
}

/** Frame by frame, not moving on in hitlag. */
function countFrames(run: FighterPose[]): number[] {
  let n = 0
  return run.map((p) => (p.lag ? n : ++n))
}

type Timing = Pick<FrameState, 'name' | 'kind' | 'counts' | 'length' | 'iasa' | 'hits'>

function timingOf(run: FighterPose[]): Timing {
  const [first] = run
  const { action, ckind } = first
  const name = nameOf(first)
  if (isHit(first)) {
    if (!isStuck(first)) return { name: isIn(action, DAMAGE_FLY) ? 'Tumble' : isIn(action, DAMAGE_AIR) ? 'Fall' : 'Stand', kind: 'open', counts: countFrames(run) }
    const total = Math.round(first.stun ?? 0)
    // They can act on the frame it gets to the end, like IASA.
    return { name: 'Hitstun', kind: 'hitstun', counts: run.map((p) => total - Math.round(p.stun ?? 0)), length: total }
  }
  const speed = speedOf(run)
  const timed = (of: number): Timing => {
    const length = speed === null ? NaN : of / speed
    return Number.isFinite(length) ? { name, kind: 'move', counts: countFrames(run), length: Math.round(length) } : { name, kind: 'open', counts: countFrames(run) }
  }
  if (action === SHIELDSTUN) {
    return { name: 'Shieldstun', kind: 'shieldstun', counts: countFrames(run), ...(speed && { length: Math.floor(SHIELDSTUN_LENGTH / speed) }) }
  }
  // Link's dAir landing is twice as long as the others.
  if (isIn(action, LANDING_AERIAL)) return timed(ckind === LINK && action === LANDING_DAIR ? LANDING_LENGTH * 2 : LANDING_LENGTH)
  if (action === LANDING_SPECIAL) return timed(LANDING_LENGTH)
  if (action === LANDING) return { name, kind: 'open', counts: countFrames(run), iasa: (EMPTY_LANDING[ckind] ?? 4) + 1 }
  if (BOUNCES.includes(action)) return { name, kind: 'open', counts: countFrames(run), iasa: BOUNCE_LENGTH + 1 }
  if (action === JUMPSQUAT) return { name, kind: 'move', counts: countFrames(run), length: JUMPSQUATS[ckind] }

  const throwLength = THROWS[ckind]?.[action - THROW_F]
  // Throws are slower on heavier characters, and the counter's speed says by how much.
  if (throwLength && speed) return { name, kind: 'move', counts: run.map((p) => Math.round(p.animFrame / speed)), length: Math.ceil((throwLength + 1) / speed - SLACK) - 1 }

  const move = movesOf(ckind)[action]
  if (!move) return { name, kind: 'open', counts: countFrames(run) }
  const [length, listed, ...hits] = move
  const iasa = action >= COMMON && HAS_CHAIN.includes(ckind) && name === 'sideB' ? 0 : listed
  // Some start counting from 0.
  const extra = first.animFrame < 1 - SLACK ? 1 : 0
  const counts = run.map((p) => Math.round(p.animFrame) + extra)
  // For specials the length already includes that frame. Some go on longer than it says.
  const ends = length + (action < COMMON ? extra : 0)
  return {
    name,
    kind: 'move',
    counts,
    length: Math.max(ends, ...counts),
    ...(iasa && { iasa: iasa + extra }),
    ...(hits.length && { hits: hits.flatMap((n, i) => (i % 2 ? [] : [[n + extra, hits[i + 1] + extra] as [number, number]])) }),
  }
}

/** Runs of frames where `is` holds. */
function rangesWhere(run: FighterPose[], is: (p: FighterPose, i: number) => boolean): Range[] {
  const out: Range[] = []
  run.forEach((p, i) => {
    if (!is(p, i)) return
    const last = out[out.length - 1]
    if (last?.[1] === i) last[1] = i + 1
    else out.push([i, i + 1])
  })
  return out
}

/**
 * Letting go of the ledge is like IASA: the first frame they can be off it, two after the grab is over. And what's
 * left of the invul stays with whatever they do next. Getups have invul of their own, and whichever ends later counts.
 */
function withLedge(states: FrameState[], all: FighterPose[]): FrameState[] {
  let ledge: Range | undefined
  return states.map((s): FrameState => {
    if (s.name === 'Ledge') {
      const grab = all[s.from].ckind === LINK ? LINK_LEDGE_GRAB : LEDGE_GRAB
      const length = grab + LEDGE_INVUL
      let to = s.from
      while (to < all.length && to < s.from + length && all[to].invul) to++
      // Cut off at the start, so there's no telling when they grabbed it.
      if (s.from === 0 && to < length) return s
      ledge = [s.from, to === all.length ? s.from + length : to]
      return { ...s, iasa: grab + 2, length, ledge }
    }
    if (ledge && s.from >= ledge[1]) ledge = undefined
    const kept = { ...s, ...(ledge && { ledge }) }
    if (!s.name.startsWith('Ledge') || !all[s.from].invul) return kept
    let to = s.from
    while (to < all.length && all[to].invul) to++
    // Cut off at either end, so there's no telling how long it is.
    return s.from === 0 || to === all.length ? kept : { ...kept, invulTo: to }
  })
}

/**
 * The game lands airdodges and everything that leaves you helpless the same way. A good wavedash is in the ground on the
 * frame of the airdodge, so it comes right after a jump and there's no airdodge to see.
 */
function landingName(before: FrameState[]): string {
  const last = before[before.length - 1]
  const from = last?.name === 'Helpless' ? before[before.length - 2] : last
  if (!from) return 'Landing lag'
  return last.name === 'Helpless' || /B$/.test(from.name) ? `${from.name} land` : 'Waveland'
}

/** `lead` and `tail` are the frames around the scenario that its first and last states also cover. */
export function statesOf(poses: FighterPose[], lead: FighterPose[] = [], tail: FighterPose[] = []): FrameState[] {
  const all = [...lead, ...poses, ...tail]
  const states: FrameState[] = []
  for (let from = 0, to = 0; from < all.length; from = to) {
    to = from + 1
    while (to < all.length && isSameState(all[to - 1], all[to])) to++
    const run = all.slice(from, to)
    const timing = { ...timingOf(run), ...(run[0].action === LANDING_SPECIAL && { name: landingName(states) }) }
    const shift = (ranges: Range[]) => ranges.map(([a, b]): Range => [a + from, b + from])
    const invul = shift(rangesWhere(run, (p) => Boolean(p.invul)))
    const charging = isIn(run[0].action, SMASHES) ? shift(rangesWhere(run, (p, i) => i > 0 && !p.lag && !run[i - 1].lag && p.animFrame === run[i - 1].animFrame)) : []
    const before = states[states.length - 1]
    if (before?.kind === 'open' && timing.kind === 'open' && before.name === timing.name) {
      const counted = before.counts[before.counts.length - 1]
      before.counts.push(...timing.counts.map((n) => n + counted))
      before.to = to
      if (invul.length) before.invul = [...(before.invul ?? []), ...invul]
      continue
    }
    const lCanceled = run.find((p) => p.lCancel !== undefined)?.lCancel
    states.push({ from, to, ...timing, ...(lCanceled !== undefined && { lCanceled }), ...(invul.length && { invul }), ...(charging.length && { charging }) })
  }

  const inside = (n: number) => Math.max(0, Math.min(poses.length, n - lead.length))
  const clip = (ranges?: Range[]) => ranges?.map(([a, b]): Range => [inside(a), inside(b)]).filter(([a, b]) => b > a)
  return withLedge(states, all).flatMap((s) => {
    const from = inside(s.from)
    const to = inside(s.to)
    if (to <= from) return []
    const start = from + lead.length - s.from
    return [{ ...s, from, to, counts: s.counts.slice(start, start + to - from), ...(s.invul && { invul: clip(s.invul) }), ...(s.charging && { charging: clip(s.charging) }), ...(s.ledge && { ledge: s.ledge.map((n) => n - lead.length) as Range }), ...(s.invulTo && { invulTo: s.invulTo - lead.length }) }]
  })
}

/** Marks the hits that put `theirs` in hitstun. Being in hitlag too tells them from a projectile landing meanwhile. */
export function withConnections(mine: FrameState[], theirs: FrameState[], poses: FighterPose[]): FrameState[] {
  const starts = theirs.filter((t) => t.kind === 'hitstun' && t.counts[0] === 0).map((t) => t.from)
  return mine.map((s) => {
    const connected = (s.hits ?? []).flatMap(([first, last]): Range[] => {
      const frames = s.counts.flatMap((n, i) => (n >= first && n <= last ? [s.from + i] : []))
      const at = frames.find((f) => starts.includes(f) && poses[f].lag)
      return at === undefined ? [] : [[at, frames[frames.length - 1] + 1]]
    })
    return connected.length ? { ...s, connected } : s
  })
}
