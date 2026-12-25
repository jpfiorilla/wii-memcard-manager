/** One question to Claude: it looks things up until it can answer, and its numbers are checked before he sees them. */
import Anthropic from '@anthropic-ai/sdk'
import type { Scene } from '../preview/scene'
import { knownNumbers, uncheckedNumbers } from './check'
import { describeClip } from './events'
import { systemPrompt } from './prompt'
import { newTrail, runChatTool, toolsFor, type Reach, type Trail } from './tools'
import type { Level, Turn } from './types'

export const MODEL = 'claude-opus-5-6'
/** US dollars for a million tokens: https://platform.claude.com/docs/en/about-claude/pricing */
const PRICE = { input: 4, output: 20, cacheWrite: 4 * 1.25, cacheRead: 4 * 0.05 }
const MOST_ROUNDS = 12
const MOST_TOKENS = 8000
/** Enough to follow what "that" means without paying for a whole evening each time. */
const EARLIER_TURNS = 8

export type Question = {
  client: Anthropic
  scene: Scene
  name: string
  level: Level
  /** Already in words; empty when there are none or it can't use them. */
  notes: string
  earlier: Turn[]
  question: string
  /** The frame he's on, from 1. */
  frame: number
  reach: Reach
  signal?: AbortSignal
  onLook?: (what: string) => void
}
export type Answer = Pick<Turn, 'answer' | 'looked' | 'unchecked' | 'cost' | 'notes'>

const costOf = (u: Anthropic.Usage) =>
  (u.input_tokens * PRICE.input + u.output_tokens * PRICE.output + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead) / 1e6

const textOf = (m: Anthropic.Message) => m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim()

function history(earlier: Turn[]): Anthropic.MessageParam[] {
  return earlier.slice(-EARLIER_TURNS).flatMap((t): Anthropic.MessageParam[] => [
    { role: 'user', content: t.question },
    { role: 'assistant', content: t.wrong === undefined ? t.answer : `${t.answer}\n(They marked this answer wrong${t.wrong ? `: ${t.wrong}` : ''}.)` },
  ])
}

export async function askClaude(q: Question): Promise<Answer> {
  const { client, scene, level, signal } = q
  const trail: Trail = newTrail()
  const clip = describeClip(scene)
  const context = `The clip is "${q.name}".\n${clip}${q.notes ? `\n\nNotes on their play, with ids:\n${q.notes}` : ''}`
  trail.shown.push(context, q.question, ...q.earlier.flatMap((t) => [t.question, ...(t.wrong === undefined && !t.unchecked.length ? [t.answer] : []), t.wrong ?? '']))
  const messages: Anthropic.MessageParam[] = [...history(q.earlier), { role: 'user', content: `${q.question}\n\n(The player is on frame ${q.frame}.)` }]
  trail.frames.push([q.frame, q.frame])

  let cost = 0
  let hasRetried = false
  for (let round = 0; round < MOST_ROUNDS; round++) {
    const isLast = round === MOST_ROUNDS - 1
    const reply = await client.messages.create(
      {
        model: MODEL,
        max_tokens: MOST_TOKENS,
        // Caches everything up to the newest message, so each look costs little more than what it adds.
        cache_control: { type: 'ephemeral' },
        system: [
          { type: 'text', text: systemPrompt(level), cache_control: { type: 'ephemeral' } },
          { type: 'text', text: context, cache_control: { type: 'ephemeral' } },
        ],
        tools: toolsFor(level),
        ...(isLast && { tool_choice: { type: 'none' as const } }),
        messages,
      },
      { signal },
    )
    cost += costOf(reply.usage)
    messages.push({ role: 'assistant', content: reply.content })

    const calls = reply.content.filter((b) => b.type === 'tool_use')
    if (reply.stop_reason === 'tool_use' && calls.length) {
      const results: Anthropic.ToolResultBlockParam[] = []
      for (const call of calls) {
        const before = trail.looked.length
        try {
          results.push({ type: 'tool_result', tool_use_id: call.id, content: await runChatTool(call.name, call.input, { scene, level, reach: q.reach, trail }) })
        } catch (e) {
          results.push({ type: 'tool_result', tool_use_id: call.id, content: e instanceof Error ? e.message : String(e), is_error: true })
        }
        if (trail.looked.length > before) q.onLook?.(trail.looked[trail.looked.length - 1])
      }
      messages.push({ role: 'user', content: results })
      continue
    }

    const answer = textOf(reply)
    if (reply.stop_reason === 'refusal') throw new Error("Claude wouldn't answer that one.")
    if (!answer || reply.stop_reason === 'max_tokens') throw new Error("Claude didn't finish its answer. Try asking again.")
    const unchecked = uncheckedNumbers(answer, knownNumbers(trail.shown, trail.frames), scene.frames.length)
    if (unchecked.length && !hasRetried && !isLast) {
      hasRetried = true
      messages.push({
        role: 'user',
        content: `(From the app, not them. They haven't seen that answer yet. ${unchecked.join(', ')} ${unchecked.length > 1 ? "aren't" : "isn't"} in anything you were shown or looked up. Look it up or leave it out, then give the whole answer again without mentioning this.)`,
      })
      continue
    }
    return { answer, looked: ['what happened in this clip', ...new Set(trail.looked)], unchecked, cost, notes: trail.notes }
  }
  throw new Error("Claude didn't get to an answer. Try asking something smaller.")
}

/** What went wrong, in words he can do something about. */
export function explain(e: unknown): string {
  if (e instanceof Anthropic.APIUserAbortError) return ''
  if (e instanceof Anthropic.AuthenticationError) return "Claude didn't accept that API key."
  if (e instanceof Anthropic.PermissionDeniedError) return "That API key isn't allowed to do this."
  if (e instanceof Anthropic.RateLimitError) return 'Too many questions for your API plan right now. Try again in a minute.'
  if (e instanceof Anthropic.APIConnectionError) return "Couldn't reach Claude. Check your internet connection."
  if (e instanceof Anthropic.APIError) {
    if (e.status === 402 || /credit balance|spend limit|billing/i.test(e.message)) return 'Your API account is out of credit. Add some in the Claude Console.'
    if ((e.status ?? 0) >= 500) return 'Claude is busy right now. Try again in a minute.'
    return `Claude couldn't answer: ${e.message}`
  }
  return e instanceof Error ? e.message : String(e)
}
