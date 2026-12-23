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
Call them "scenarios". Start with list_scenarios. Every scenario starts a few seconds before the moment it was saved for, and you only know its starting positions and percents, not what happens next: don't claim to know more than the data and the user say.
Names appear in TM:CE's list on the Wii: at most 31 characters, only letters, digits, spaces and - , . ! % ^ ( ). Write dates as YYYY-MM-DD.
Before renaming or deleting several, show the user the list and wait for a yes. Deleted scenarios go to the Trash and restore_scenarios brings them back until the app is closed.`

export const TOOLS = {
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
/** One line of JSON each way over the socket. */
export type ToolRequest = { tool: ToolName; args: unknown }
export type ToolReply = { ok: true; result: unknown } | { ok: false; error: string }
