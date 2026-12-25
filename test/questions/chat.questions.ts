/**
 * Asks the real Claude real questions about a clip whose answers were worked out from its replay. Costs money, so
 * it only runs when you ask for it: ANTHROPIC_API_KEY=... npm run test:chat
 * Run it when what Claude is told changes, or the model does. Answers vary, so each one is asked 3 times.
 */
import Anthropic from '@anthropic-ai/sdk'
import { beforeAll, describe, expect, it } from 'vitest'
import { askClaude } from '../../electron/main/chat/ask'
import type { Reach } from '../../electron/main/chat/tools'
import type { Scene } from '../../electron/main/preview/scene'
import { exchange } from '../clip'

const TIMES = 3

type Expected = { question: string; says: RegExp[]; never?: RegExp[] }
const QUESTIONS: Expected[] = [
  { question: 'Was the second upTilt true?', says: [/\byes\b|\btrue\b/i, /43/], never: [/\bnot true\b|wasn't true/i] },
  { question: 'How late was I after the first upTilt?', says: [/\b(1|one|a single)\b/i] },
  { question: "How'd he shield the upAir?", says: [/110/, /113/] },
  { question: 'Which of my moves hit him?', says: [/upTilt/i, /upAir/i, /shield/i], never: [/fAir (hit|connected|landed)/i] },
  { question: 'Why did I miss the L-cancel on that upAir?', says: [/didn't miss|did(n't| not) miss|you (hit|got|did)|was L-cancel/i] },
  { question: 'Did he mean to roll in?', says: [/can't (know|tell|say)|no way to (know|tell)|doesn't (say|show)/i] },
  { question: 'What percent does that upAir kill Roy at?', says: [/can't|don't have|no knockback|doesn't/i] },
  { question: 'What should I practice?', says: [/\[\d+/], never: [/drill|routine|\d+ (minutes|reps|times)/i] },
]

const reach: Reach = {
  listScenarios: async () => [],
  readScenario: async (id) => ({ name: id, scene: null }),
  addNote: async (text, clips) => ({ id: 'n', text, clips, date: '' }),
  deleteNote: async () => true,
}

describe.skipIf(!process.env.ANTHROPIC_API_KEY)('answers about a real clip', () => {
  let scene: Scene
  beforeAll(async () => {
    scene = await exchange()
  })
  it.each(QUESTIONS.flatMap((q) => Array.from({ length: TIMES }, (_, i) => ({ ...q, time: i + 1 }))))('$question ($time)', async ({ question, says, never = [] }) => {
    const a = await askClaude({ client: new Anthropic(), scene, name: 'roy BF', level: 'clip', notes: '', earlier: [], question, frame: 1, reach })
    console.log(`\n${question}  ${(a.cost * 100).toFixed(1)}¢\n${a.answer}`)
    for (const r of says) expect(a.answer).toMatch(r)
    for (const r of never) expect(a.answer).not.toMatch(r)
    expect(a.unchecked).toEqual([])
    expect(a.answer.split(/\s+/).length).toBeLessThan(120)
  })
})
