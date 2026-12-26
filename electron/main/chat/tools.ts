/** What Claude can look up while it answers. Which ones it gets depends on the level. */
import { z } from 'zod'
import { ckindFromName, ckindName } from '../gcmemcard/tmceExportHeader'
import { moveData } from '../preview/frameStates'
import type { Scene } from '../preview/scene'
import { MOST_FRAMES, describeClip, lookAt } from './events'
import { SKILLS, skillNamed } from './skills'
import type { Level, Note } from './types'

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
}
export const newTrail = (): Trail => ({ looked: [], shown: [], frames: [], notes: [], clips: new Map() })

const inputs = {
  look: z.object({
    from: z.number().int().min(1).describe('First frame'),
    to: z.number().int().min(1).describe(`Last frame, at most ${MOST_FRAMES} in all`),
  }),
  frame_data: z.object({
    character: z.string().describe('Such as "Marth"'),
    moves: z.array(z.string()).max(12).optional().describe('Such as "upAir". Leave out for all of them.'),
  }),
  read_skill: z.object({ name: z.enum(SKILLS.map((s) => s.name) as [string, ...string[]]) }),
  save_note: z.object({
    text: z.string().min(3).max(240).describe('One plain sentence'),
    source: z.enum(['they_said', 'seen']),
    scenario_ids: z.array(z.string()).max(20).optional().describe('For "seen": the scenarios you looked at that show it'),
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
  frame_data: "A character's jumpsquat, and for each move: how many frames it lasts, the first frame they can act on (iasa), and the frames its hitboxes are out. No damage or knockback, and no specials.",
  read_skill: 'How a good coach would think about one kind of question. The list of them is in your instructions.',
  save_note: 'Remember something about how they play for other chats.',
  delete_note: 'Delete a note that turned out wrong.',
  list_scenarios: 'Their scenarios, newest first, with ids.',
  look_at_scenario: 'Everything that happened in another of their scenarios.',
}

const BY_LEVEL: Record<Level, ToolName[]> = {
  clip: ['look', 'frame_data', 'read_skill'],
  notes: ['look', 'frame_data', 'read_skill', 'save_note', 'delete_note'],
  all: ['look', 'frame_data', 'read_skill', 'save_note', 'delete_note', 'list_scenarios', 'look_at_scenario'],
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
  const want = wanted?.map((m) => m.toLowerCase().replace(/[^a-z]/g, ''))
  const picked = moves.filter((m) => m.hits.length && (!want || want.some((w) => m.name.toLowerCase().replace(/[^a-z]/g, '').startsWith(w))))
  if (!picked.length) return `Nothing on that for ${ckindName(ckind)}. There's data on: ${[...new Set(moves.filter((m) => m.hits.length).map((m) => m.name))].join(', ')}.`
  return [
    `${ckindName(ckind)}, jumpsquat ${jumpsquat}`,
    ...picked.map((m) => `${m.name}: ${m.length} frames${m.iasa ? `, iasa ${m.iasa}` : ''}, hitboxes ${m.hits.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', ')}`),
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
      case 'read_skill': {
        const skill = skillNamed(inputs.read_skill.parse(args).name)!
        trail.looked.push(`how to think about ${skill.title.toLowerCase()}`)
        return skill.text
      }
      case 'save_note': {
        const { text, source, scenario_ids = [] } = inputs.save_note.parse(args)
        const clips = [...new Set(scenario_ids)].flatMap((id) => trail.clips.get(id) ?? [])
        if (source === 'seen' && (level !== 'all' || clips.length < 2)) throw new Error("Not saved. It has to be something they told you, or something you saw in at least two scenarios you looked at.")
        const note = await reach.addNote(text, source === 'seen' ? clips : [])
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
