/** What Claude can look up while it answers. Which ones it gets depends on the level. */
import { z } from 'zod'
import { ckindFromName, ckindName } from '../gcmemcard/tmceExportHeader'
import { moveData } from '../preview/frameStates'
import type { Scene } from '../preview/scene'
import { AERIALS, GROUNDED, SPECIALS, movesFor, type Tries } from '../../../src/components/preview/tries'
import { describeSpecials, specialsOf } from '../preview/specials'
import { describeTries, tryMoves } from '../preview/whatIf'
import { MOST_FRAMES, describeClip, lookAt } from './events'
import { SKILLS, skillNamed } from './skills'
import type { Level, Note, Offer } from './types'

/** Everything outside the clip itself, so the tools can be tested without files or the app. */
export type Reach = {
  listScenarios: (args: { opponent?: string; stage?: string; since?: string; limit?: number }) => Promise<unknown>
  /** Null when the clip can't be read. */
  readScenario: (id: string) => Promise<{ name: string; scene: Scene | null }>
  addNote: (text: string, clips: string[]) => Promise<Note>
  deleteNote: (id: string) => Promise<boolean>
}

/** What came of answering so far. */
export type Trail = {
  /** In words, for him. */
  looked: string[]
  /** Everything it was shown. */
  shown: string[]
  frames: [from: number, to: number][]
  notes: { id: string; text: string }[]
  /** Other scenarios it looked at: id -> name. */
  clips: Map<string, string>
  tried?: Tries
  offer?: Offer
}
export const newTrail = (): Trail => ({ looked: [], shown: [], frames: [], notes: [], clips: new Map() })

const MOST_PRESSES = 30

const inputs = {
  look: z.object({
    from: z.number().int().min(1).describe('First frame'),
    to: z.number().int().min(1).describe(`Last frame, at most ${MOST_FRAMES} in all`),
  }),
  frame_data: z.object({
    character: z.string().describe('Such as "Marth"'),
    moves: z.array(z.string()).max(12).optional().describe('Such as "upAir", "neutralB" or "shieldbreaker", or "specials" for all of those. Leave out for everything.'),
  }),
  try_moves: z.object({
    from: z.number().int().min(1).describe('First frame they could have pressed it on'),
    to: z.number().int().min(1).describe(`Last frame, at most ${MOST_PRESSES} in all`),
    moves: z.array(z.enum([...AERIALS, ...GROUNDED, ...SPECIALS])).optional().describe('Leave out for all of them, which is usually best'),
    who: z.enum(['you', 'them']).optional().describe('"you" unless given'),
  }),
  offer_note: z.object({
    text: z.string().min(3).max(240).describe('One plain sentence that will make sense without this clip: the situation, then what to do'),
    about: z.enum(['game', 'play']).describe('"game" when it would be true for anyone in that spot, "play" when it is about how they play'),
    is_correction: z.boolean().describe('Whether it shows that an earlier answer of yours in this chat was wrong or missed something'),
  }),
  read_skill: z.object({ name: z.enum(SKILLS.map((s) => s.name) as [string, ...string[]]) }),
  save_note: z.object({
    text: z.string().min(3).max(240).describe('One plain sentence'),
    scenario_ids: z.array(z.string()).min(2).max(20).describe('The scenarios you looked at that show it'),
  }),
  delete_note: z.object({ id: z.string() }),
  list_scenarios: z.object({
    opponent: z.string().optional().describe('Character name'),
    stage: z.string().optional(),
    since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('YYYY-MM-DD'),
    limit: z.number().int().min(1).max(50).optional().describe('25 unless given'),
  }),
  look_at_scenario: z.object({ id: z.string() }),
}
type ToolName = keyof typeof inputs

const ABOUT: Record<ToolName, string> = {
  look: "This clip frame by frame: what each player is doing and how far into it, where they are, their percent and what they're pressing.",
  frame_data: "A character's jumpsquat, and for each move: how many frames it lasts, the first frame they can act on (iasa), and the frames its hitboxes are out. Specials are counted from the press, by the quickest way through them. No damage or knockback.",
  try_moves:
    "What every move would have done instead: the game's hitboxes, put where the player really was, on every frame they could have pressed it, against where the other one really was. Says when it hits, when it misses, and when it's too close to say. It assumes the other player keeps doing what they did. Aerials follow the way they really went. Grounded moves can start from standing, crouching, walking or turning, and slide from however fast they were going. An fSmash faces the other player, since the C-stick turns you around for it; the rest go the way they face. Specials move the way the game moves them, facing the other player, but only some have been worked out: Marth neutralB, sideB and upB, Shine, and Rest. For the rest, use frame_data and say you couldn't try it.",
  offer_note: 'Offer to remember something they told you, for every later chat. They get a Remember button under your answer.',
  read_skill: 'How a good coach would think about one kind of question. The list of them is in your instructions.',
  save_note: 'Remember something you saw in at least two of their scenarios.',
  delete_note: 'Delete a note that turned out wrong.',
  list_scenarios: 'Their scenarios, newest first, with ids.',
  look_at_scenario: 'Everything that happened in another of their scenarios.',
}

const ALWAYS: ToolName[] = ['look', 'frame_data', 'try_moves', 'offer_note', 'read_skill']
const BY_LEVEL: Record<Level, ToolName[]> = {
  clip: ALWAYS,
  notes: [...ALWAYS, 'delete_note'],
  all: [...ALWAYS, 'delete_note', 'save_note', 'list_scenarios', 'look_at_scenario'],
}

export const toolsFor = (level: Level) =>
  BY_LEVEL[level].map((name) => {
    const { $schema: _, ...schema } = z.toJSONSchema(inputs[name])
    return { name, description: ABOUT[name], input_schema: schema as { type: 'object' } }
  })

export function describeMoves(character: string, wanted?: string[]): string {
  const ckind = ckindFromName(character)
  if (ckind === null) throw new Error(`There's no Melee character called "${character}".`)
  const { jumpsquat, moves } = moveData(ckind)
  const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
  const want = wanted?.map(plain).filter(Boolean)
  const picked = moves.filter((m) => m.hits.length && (!want || want.some((w) => plain(m.name).startsWith(w))))
  const all = specialsOf(ckind)
  const specials = all.filter((s) => !want || want.some((w) => w === 'specials' || plain(s.name).startsWith(w) || plain(s.called).startsWith(w)))
  if (!picked.length && !specials.length) return `Nothing on that for ${ckindName(ckind)}. There's data on: ${[...new Set([...moves.filter((m) => m.hits.length), ...all].map((m) => m.name))].join(', ')}.`
  return [
    `${ckindName(ckind)}, jumpsquat ${jumpsquat}`,
    ...picked.map((m) => `${m.name}: ${m.length} frames${m.iasa ? `, iasa ${m.iasa}` : ''}, hitboxes ${m.hits.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', ')}`),
    ...describeSpecials(specials),
  ].join('\n')
}

/** Runs one, and writes down what it saw. Throws words Claude can act on. */
export async function runChatTool(name: string, args: unknown, at: { scene: Scene; level: Level; reach: Reach; trail: Trail }): Promise<string> {
  const { scene, level, reach, trail } = at
  if (!BY_LEVEL[level].includes(name as ToolName)) throw new Error(`There's no tool called ${name}.`)
  const result = await run()
  trail.shown.push(result)
  return result

  async function run(): Promise<string> {
    switch (name as ToolName) {
      case 'look': {
        const { from, to } = inputs.look.parse(args)
        const last = Math.min(scene.frames.length, to, from + MOST_FRAMES - 1)
        if (from > scene.frames.length) throw new Error(`This clip only has ${scene.frames.length} frames.`)
        trail.frames.push([from, last])
        trail.looked.push(`frames ${from} to ${last}`)
        return lookAt(scene, from, to)
      }
      case 'frame_data': {
        const a = inputs.frame_data.parse(args)
        const text = describeMoves(a.character, a.moves)
        trail.looked.push(`${a.character} frame data${a.moves?.length ? `: ${a.moves.join(', ')}` : ''}`)
        return text
      }
      case 'try_moves': {
        const { from, to, moves, who = 'you' } = inputs.try_moves.parse(args)
        const last = Math.min(scene.frames.length, to, from + MOST_PRESSES - 1)
        if (from > last) throw new Error(`This clip has frames 1 to ${scene.frames.length}, and the last frame can't be before the first.`)
        const can = movesFor(who === 'you' ? scene.hmn : scene.cpu)
        const cannot = moves?.filter((m) => !can.includes(m)) ?? []
        if (moves?.length && cannot.length === moves.length) throw new Error(`${cannot.join(' and ')} can't be tried for ${ckindName(who === 'you' ? scene.hmn : scene.cpu)}: how far it moves them isn't worked out. frame_data still has its frames.`)
        const tries = tryMoves(scene, who, from - 1, last - 1, moves)
        if (!tries.rows.some((r) => r.cells.some(Boolean))) throw new Error("They couldn't have started any of those on those frames: they were still in something. Look at when they could act.")
        trail.tried = tries
        trail.frames.push([from, Math.max(last, ...tries.rows.flatMap((r) => r.cells.map((c) => (c?.on ?? 0) + 1)))])
        trail.looked.push(`what ${moves?.length ? moves.join(', ') : 'every move'} would have done, pressed on ${from}${last > from ? ` to ${last}` : ''}`)
        return describeTries(tries)
      }
      case 'offer_note': {
        const { text, about, is_correction } = inputs.offer_note.parse(args)
        trail.offer = { text, about, isCorrection: is_correction }
        return "They'll see it with a Remember button under your answer. Nothing is saved until they press it, so don't say it is."
      }
      case 'read_skill': {
        const skill = skillNamed(inputs.read_skill.parse(args).name)!
        trail.looked.push(`how to think about ${skill.title.toLowerCase()}`)
        return skill.text
      }
      case 'save_note': {
        const { text, scenario_ids } = inputs.save_note.parse(args)
        const clips = [...new Set(scenario_ids)].flatMap((id) => trail.clips.get(id) ?? [])
        if (clips.length < 2) throw new Error('Not saved. It has to be something you saw in at least two scenarios you looked at. For something they told you, use offer_note.')
        const note = await reach.addNote(text, clips)
        trail.notes.push({ id: note.id, text: note.text })
        return 'Saved.'
      }
      case 'delete_note': {
        const { id } = inputs.delete_note.parse(args)
        if (!(await reach.deleteNote(id))) throw new Error(`There's no note with id ${id}.`)
        return 'Deleted.'
      }
      case 'list_scenarios': {
        const a = inputs.list_scenarios.parse(args)
        trail.looked.push('your list of scenarios')
        return JSON.stringify(await reach.listScenarios({ limit: 25, ...a }))
      }
      case 'look_at_scenario': {
        const { id } = inputs.look_at_scenario.parse(args)
        const { name: called, scene: other } = await reach.readScenario(id)
        if (!other) return `${called}: only its first moment is known, so there's nothing to go by.`
        trail.clips.set(id, called)
        trail.looked.push(called)
        return `${called}\n${describeClip(other)}`
      }
    }
  }
}
