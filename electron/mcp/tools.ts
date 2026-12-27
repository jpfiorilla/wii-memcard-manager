/**
 * What an AI app (Claude, or anything else that speaks MCP) can do with the scenarios. The tools are
 * offered by electron/mcp/server.ts and carried out by the running app in electron/main/assistant/.
 */
import { homedir, userInfo } from 'node:os'
import path from 'node:path'
import { z } from 'zod'

/** Where the running app listens. Only this computer's user can reach it. */
export const socketPath = () =>
  process.platform === 'win32'
    ? `\\\\.\\pipe\\wii-memcard-manager-${userInfo().username}`
    : path.join(homedir(), '.wii-memcard-manager', 'assistant.sock')

const ids = z.array(z.string()).min(1).max(200)
const playlist = z.string().describe('A playlist id from list_playlists')

export const INSTRUCTIONS = `Wii Memcard Manager keeps Melee practice scenarios (Training Mode Community Edition savestates, .gci files) and puts one playlist of them on a Wii memory card.
Call them "scenarios". Start with list_scenarios. Every scenario starts a few seconds before the moment it was saved for. list_scenarios only has its starting positions and percents; look_at_scenario says what happens in it, move by move, and look_at_frames goes closer. Show them the moment you mean with show_in_player. Don't claim to know more than the data and the user say, and don't give Melee frame data from memory.
When the user talks about their own play, a matchup or a habit, call read_notes: it has what they worked out with Claude inside the app. When they tell you something about their play that would help later, add_note it in their words. The user decides in the app's settings whether you can use notes and whether you can change anything; if a tool says it's off, tell them where to turn it on.
Names appear in TM:CE's list on the Wii: at most 31 characters, only letters, digits, spaces and - , . ! % ^ ( ). Write dates as YYYY-MM-DD.
Before renaming or deleting several, show the user the list and wait for a yes. Deleted scenarios go to the Trash and restore_scenarios brings them back until the app is closed.`

export const TOOLS = {
  look_at_scenario: {
    title: 'Look at a scenario',
    description: 'Everything that happens in one scenario: each move, hit, shield, landing and percent, by frame. "You" is the user.',
    input: { id: z.string() },
    annotations: { readOnlyHint: true },
  },
  look_at_frames: {
    title: 'Look frame by frame',
    description: 'Part of a scenario frame by frame: what each player is doing and how far into it, where they are, their percent and what they press. At most 60 frames at a time.',
    input: { id: z.string(), from: z.number().int().min(1), to: z.number().int().min(1) },
    annotations: { readOnlyHint: true },
  },
  frame_data: {
    title: 'Frame data',
    description: "A Melee character's jumpsquat, and for each move: how many frames it lasts, the first frame they can act on (iasa), and the frames its hitboxes are out. Specials are counted from the press, by the quickest way through them. No damage or knockback.",
    input: { character: z.string(), moves: z.array(z.string()).max(12).optional().describe('Such as "upAir". Leave out for all of them.') },
    annotations: { readOnlyHint: true },
  },
  show_in_player: {
    title: 'Show it in the player',
    description: "Take the player in the user's Wii Memcard Manager window to a frame of a scenario and wait there, or play part of it on a loop when you give `to`. Do this for the moment your answer is about, so they see it.",
    input: { id: z.string(), from: z.number().int().min(1), to: z.number().int().min(1).optional() },
    annotations: { readOnlyHint: true },
  },
  read_notes: {
    title: 'Read Melee notes',
    description: "Notes on how the user plays, kept by Wii Memcard Manager: habits, matchups and things they've worked out.",
    input: {},
    annotations: { readOnlyHint: true },
  },
  add_note: {
    title: 'Add a Melee note',
    description: 'Keep something the user said about their play, in their words, so the app and later chats know it. Not your own guesses.',
    input: { text: z.string().min(3).max(240).describe('One plain sentence') },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  list_scenarios: {
    title: 'List scenarios',
    description:
      "The user's scenarios, newest first: id, name, opponent, stage, date, whether it's on the card now, and where both players start (percent, x and y in game units; the stage's middle is x 0, its floor about y 0). All filters are optional.",
    input: {
      opponent: z.string().optional().describe('Character name, e.g. "Fox"'),
      stage: z.string().optional().describe('Stage name or short name, e.g. "Battlefield" or "BF"'),
      name_contains: z.string().optional(),
      since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('YYYY-MM-DD, inclusive'),
      until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('YYYY-MM-DD, inclusive'),
      playlist: playlist.optional(),
      offset: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(200).optional().describe('100 unless given'),
    },
    annotations: { readOnlyHint: true },
  },
  rename_scenarios: {
    title: 'Rename scenarios',
    description: "Change scenarios' names, both in the app and in TM:CE on the Wii.",
    input: { renames: z.array(z.object({ id: z.string(), name: z.string().min(1).max(31) })).min(1).max(200) },
    annotations: { readOnlyHint: false, destructiveHint: true },
  },
  delete_scenarios: {
    title: 'Delete scenarios',
    description: 'Move scenarios to the Trash. They also leave the card.',
    input: { ids },
    annotations: { readOnlyHint: false, destructiveHint: true },
  },
  restore_scenarios: {
    title: 'Restore deleted scenarios',
    description: 'Bring back scenarios deleted with delete_scenarios since the app was opened.',
    input: { ids },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  list_playlists: {
    title: 'List playlists',
    description: 'Every playlist, which one is on the card now, and how many scenarios fit on the card.',
    input: {},
    annotations: { readOnlyHint: true },
  },
  save_playlist: {
    title: 'Save a playlist',
    description:
      'Make a playlist, or replace one of the user\'s own by giving its id. Give scenario_ids for a hand-picked list in that order, or opponents for one that keeps itself up to date. This does not put it on the card.',
    input: {
      id: z.string().optional().describe('Leave out to make a new one'),
      name: z.string().min(1).max(40),
      scenario_ids: z.array(z.string()).min(1).max(200).optional(),
      opponents: z.array(z.string()).optional().describe('Character names; empty means anyone'),
      shuffle: z.boolean().optional().describe('A new random pick each time the Wii syncs, instead of the newest'),
      count: z.number().int().min(1).max(60).optional(),
    },
    annotations: { readOnlyHint: false, destructiveHint: true },
  },
  delete_playlist: {
    title: 'Delete a playlist',
    description: "Delete one of the user's own playlists. Its scenarios are kept.",
    input: { id: playlist },
    annotations: { readOnlyHint: false, destructiveHint: true },
  },
  put_on_card: {
    title: 'Put a playlist on the card',
    description: 'Make this the playlist on the memory card. The Wii gets it the next time it syncs.',
    input: { playlist },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
} as const

export type ToolName = keyof typeof TOOLS
export type ToolArgs<N extends ToolName> = z.infer<z.ZodObject<(typeof TOOLS)[N]['input']>>

export type ToolsDescription = { instructions: string; tools: { name: string; title: string; description: string; inputSchema: { type: 'object' }; annotations: object }[] }
/** Asked for instead of a tool: what there is, and hello. */
export const DESCRIBE = '__describe'
export const describeTools = (): ToolsDescription => ({
  instructions: INSTRUCTIONS,
  tools: Object.entries(TOOLS).map(([name, t]) => {
    const { $schema: _, ...inputSchema } = z.toJSONSchema(z.object(t.input as z.ZodRawShape))
    return { name, title: t.title, description: t.description, inputSchema: inputSchema as { type: 'object' }, annotations: { ...t.annotations, openWorldHint: false } }
  }),
})

/** One line of JSON each way over the socket. */
export type ToolRequest = { tool: string; args: unknown; chat?: string }
export type ToolReply = { ok: true; result: unknown } | { ok: false; error: string }
