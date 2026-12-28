import type { Game } from '../games/store'

/** One line of a transcript. `at` is in seconds, and there isn't always one. `name` is who the file says it was. */
export type Line = { at: number | null; name?: string; text: string }
export type Speaker = 'you' | 'coach'
/** Who starts talking on which line. */
export type Turn = { line: number; who: Speaker }

/** Where something was said about. `in` is what the window calls that game or scenario, `frame` counts from 0. */
export type Place = { in: string; frame: number; said: string }
export type Takeaway = { id: string; text: string; /** One of the few to work on. */ isMain: boolean; places: Place[]; /** Lines it came from, both ends included. */ lines: [from: number, to: number][] }

export type Lesson = {
  id: string
  title: string
  /** When it was added. */
  at: number
  lines: Line[]
  turns: Turn[]
  /** False when it couldn't tell who's who, until you say. */
  isSureWho: boolean
  takeaways: Takeaway[]
  /** Whether Claude has been through it, with what it's about as it is now. */
  isRead: boolean
  /** Replays it came with, and games of yours it's about. */
  games: Game[]
  /** Ids of scenarios it's about. */
  scenarios: string[]
  /** Files of the scenarios that were made from it. */
  made: string[]
  /** Off the list, and gone for good after 30 days. */
  deletedAt?: number
}
