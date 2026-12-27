import type { Tries } from '../../../src/components/preview/tries'

/** What Claude can look at. Each one includes the ones before it. */
export const LEVELS = ['clip', 'notes', 'all'] as const
export type Level = (typeof LEVELS)[number]

export type Turn = {
  id: string
  question: string
  /** The frame it was asked on, from 1. Not on ones from before 1.13.3. */
  frame?: number
  answer: string
  /** Where the clip started when it was asked, if it was trimmed by then. Frames count from there. */
  start?: number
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
  /** The moves it tried, for the chart under the answer. */
  tried?: Tries
  offer?: Offer
  /** Set when he marks it wrong: what he said about it, which can be nothing. */
  wrong?: string
}

/** The game is true for anyone. The rest is how he plays, and only used at the levels that say so. */
export type About = 'game' | 'play'

/** Something he said that's worth keeping. Only he can save it. */
export type Offer = {
  text: string
  about: About
  /** It showed that an answer was wrong, so that question is worth asking again. */
  isCorrection: boolean
  /** What he did with it, once he has. */
  said?: 'remember' | 'no'
}

export type Note = {
  id: string
  text: string
  date: string
  /** Names of the scenarios it was seen in; none when he said it himself. */
  clips: string[]
  /** Not on ones from before 1.19, which are all about how he plays. */
  about?: About
  /** Where he said it. */
  from?: { clip: string; frame?: number }
}

/** A question it got wrong once, with what he said about it. Asked again with npm run test:chat. */
export type AskAgain = {
  id: string
  date: string
  clip: string
  question: string
  frame: number
  /** What it said then. */
  was: string
  /** What he said, which a good answer has to agree with. */
  correction: string
}
