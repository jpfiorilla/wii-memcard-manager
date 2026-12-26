/** What Claude can look at. Each one includes the ones before it. */
export const LEVELS = ['clip', 'notes', 'all'] as const
export type Level = (typeof LEVELS)[number]

export type Turn = {
  id: string
  question: string
  /** The frame it was asked on, from 1. Not on ones from before 1.13.3. */
  frame?: number
  answer: string
  /** Everything it looked at, in words. */
  looked: string[]
  /** Numbers in the answer that aren't in anything it looked at. */
  unchecked: number[]
  /** In US dollars, from what the API said it used. */
  cost: number
  /** Answered on his Claude plan, so it cost nothing extra. */
  isOnPlan?: boolean
  /** Notes saved while answering. */
  notes: { id: string; text: string }[]
  /** Set when he marks it wrong: what he said about it, which can be nothing. */
  wrong?: string
}

export type Note = {
  id: string
  text: string
  date: string
  /** Names of the scenarios it was seen in; none when he said it himself. */
  clips: string[]
}
