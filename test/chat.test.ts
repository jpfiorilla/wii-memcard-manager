import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { beforeAll, describe, expect, it } from 'vitest'
import { askClaude, explain } from '../electron/main/chat/ask'
import { askClaudeCode } from '../electron/main/chat/claudeCode'
import { knownNumbers, uncheckedNumbers } from '../electron/main/chat/check'
import { describeClip, eventsOf, lookAt, startersFor } from '../electron/main/chat/events'
import { describeSession, runInSession } from '../electron/main/chat/session'
import { describeNotes } from '../electron/main/chat/store'
import { newTrail, runChatTool, toolsFor, type Reach } from '../electron/main/chat/tools'
import type { Level } from '../electron/main/chat/types'
import type { FrameState } from '../electron/main/preview/frameStates'
import type { Scene } from '../electron/main/preview/scene'
import { DESCRIBE } from '../electron/mcp/tools'
import { piecesOf } from '../src/components/chat/pieces'
import { exchange } from './clip'

let scene: Scene
beforeAll(async () => {
  scene = await exchange()
})
const at = (frame: number, who: string) => eventsOf(scene).find((e) => e.frame === frame && e.who === who)?.what

const saved: string[] = []
const reach: Reach = {
  listScenarios: async () => [{ id: 'a' }],
  readScenario: async (id) => ({ name: `clip ${id}`, scene: id === 'gone' ? null : scene }),
  addNote: async (text, clips) => {
    saved.push(text)
    return { id: 'n1', text, clips, date: '2026-12-25' }
  },
  deleteNote: async (id) => id === 'n1',
}

describe('what happened in a clip', () => {
  it('says which hits were true, how late, and what was L-canceled', () => {
    expect(at(38, 'You')).toMatch(/^upTilt, 1 frame after they could act, .*hits on 43, true, they were still in hitstun/)
    expect(at(73, 'You')).toBe('Turn, first frame they could act, at x -19, y 0')
    expect(at(107, 'You')).toMatch(/hits shield on 113/)
    expect(at(126, 'You')).toMatch(/^upAir land, 7 frames, L-canceled/)
    expect(at(141, 'You')).toMatch(/doesn't hit/)
    expect(at(170, 'You')).toMatch(/hits on 174, not true, they could act from 110/)
  })

  it('says when they could be hit after a tech', () => {
    expect(at(70, 'Them')).toMatch(/^Tech roll, invul 70-89, can act from 110/)
    expect(at(110, 'Them')).toMatch(/^Shield, first frame they could act/)
  })

  it('fits in a few thousand characters, with the stage', () => {
    const text = describeClip(scene)
    expect(text).toMatch(/^You: Marth, 65% at the start\. Them: Roy, 21%\.\nStage: Battlefield\. Ledges at x -68 and 68/)
    expect(text.length).toBeLessThan(4000)
  })

  it('shows frames one by one, but not all of them at once', () => {
    const rows = lookAt(scene, 43, 44).split('\n')
    expect(rows).toHaveLength(3)
    expect(rows[1]).toMatch(/^43 \| You: upTilt 6\/39.*38%/)
    expect(lookAt(scene, 1, 999)).toMatch(/Stopped at 60/)
  })

  it('starts with questions the clip can answer', () => {
    expect(startersFor(scene)).toEqual(['What should Marth have done?', "How'd they shield my upAir?"])
    expect(startersFor({ ...scene, cpu: scene.hmn })[0]).toBe('What should my Marth have done?')
  })

  it('asks about what started it, not the combo that came from it', () => {
    const state = (name: string, kind: FrameState['kind'], from: number, to: number, more: Partial<FrameState> = {}): FrameState => ({ name, kind, from, to, counts: Array.from({ length: to - from }, (_, i) => i), ...more })
    const you = [state('Shield', 'open', 0, 20), state('Grabbed', 'open', 20, 40), state('Hitstun', 'hitstun', 40, 60, { length: 30 }), state('Hitstun', 'hitstun', 60, 90, { length: 40 })]
    const them = [state('Grab', 'move', 10, 40), state('upAir', 'move', 55, 90, { hits: [[5, 8]], connected: [[60, 64]] })]
    const combo = { ...scene, states: [you, them] as Scene['states'] }
    expect(eventsOf(combo).find((e) => e.what.startsWith('upAir'))?.what).toMatch(/true, they were still in hitstun/)
    expect(startersFor(combo)).toEqual(['What should Marth have done?', "How'd they get that grab?"])
  })
})

describe('checking an answer', () => {
  const known = knownNumbers(['110 Them Shield', '113 You upAir hits shield', '38%'], [[70, 80]])
  it('allows what it saw, and how far apart those are', () => {
    expect(uncheckedNumbers('You were 3 frames late: [110], then [113]. It was 38%. See [70-80].', known, 215)).toEqual([])
    expect(uncheckedNumbers('He had 40 frames from [70] to [110].', known, 215)).toEqual([])
  })
  it('catches what came from nowhere', () => {
    expect(uncheckedNumbers('fAir comes out on frame 4 and kills at 95%.', known, 215)).toEqual([4, 95])
    expect(uncheckedNumbers('Look at [150].', known, 215)).toEqual([150])
  })
  it("leaves what words point at out of it, since the app checks that", () => {
    expect(uncheckedNumbers('You [never got close](gap up 171) on [113].', known, 215)).toEqual([])
  })
  it('turns words that point at something into buttons, when the clip has it', () => {
    const pieces = (text: string) => piecesOf(text, 215, (m) => m.does === 'gap')
    expect(pieces('You [never got close](gap up 61) on [61].')).toEqual(['You ', { words: 'never got close', mark: { does: 'gap', way: 'up', at: 60 } }, ' on ', { from: 60, to: 61 }, '.'])
    expect(pieces('[Up here](height you 61), [there](the moon).')).toEqual(['Up here', ', ', 'there', '.'])
  })
  it('always points somewhere when it says here', () => {
    const pieces = (text: string, here?: number) => piecesOf(text, 215, () => true, here)
    const mark = { does: 'at', who: 'both', at: 89 }
    expect(pieces("You leave here, and here's why: where, there. Here!", 89)).toEqual(['You leave ', { words: 'here', mark }, ", and here's why: where, there. ", { words: 'Here', mark }, '!'])
    expect(pieces('You leave [here](at you 61).', 89)).toEqual(['You leave ', { words: 'here', mark: { does: 'at', who: 'you', at: 60 } }, '.'])
    expect(pieces('You leave here.')).toEqual(['You leave here.'])
    expect(piecesOf('You leave here.', 215, () => false, 89).join('')).toBe('You leave here.')
  })
  it('turns bracketed frames into places in the clip', () => {
    expect(piecesOf('Go to [113], or [90-109]. Not [900].', 215)).toEqual(['Go to ', { from: 112, to: 113 }, ', or ', { from: 89, to: 109 }, '. Not ', '900', '.'])
  })
})

describe('what it can look at', () => {
  const names = (level: Level) => toolsFor(level).map((t) => t.name)
  const run = (name: string, args: unknown, level: Level, trail = newTrail()) => runChatTool(name, args, { scene, level, reach, trail })

  it('gets more tools a level at a time, and no others work', async () => {
    expect(names('clip')).toEqual(['look', 'frame_data', 'try_moves', 'offer_note', 'read_skill'])
    expect(names('notes')).toEqual([...names('clip'), 'delete_note'])
    expect(names('all')).toEqual([...names('notes'), 'save_note', 'list_scenarios', 'look_at_scenario'])
    await expect(run('look_at_scenario', { id: 'a' }, 'notes')).rejects.toThrow()
    await expect(run('save_note', { text: 'I roll too much', scenario_ids: ['a', 'b'] }, 'notes')).rejects.toThrow()
  })

  it('has frame data, with grabs on the frame the game has them', async () => {
    expect(await run('frame_data', { character: 'Marth', moves: ['upTilt', 'Grab'] }, 'clip')).toMatch(/jumpsquat 4[^]*upTilt: 39 frames, iasa 32, hitboxes 6-12[^]*Grab: 30 frames, hitboxes 7-8/)
  })

  it('has specials, by either name and counted from the press', async () => {
    expect(await run('frame_data', { character: 'Marth', moves: ['shield breaker'] }, 'clip')).toMatch(/^Marth, jumpsquat 4\nneutralB \(Shieldbreaker\): 44 frames, hitboxes 16-21\./)
    expect(await run('frame_data', { character: 'Fox', moves: ['specials'] }, 'clip')).toMatch(/neutralB on the ground \(Laser\): 40 frames, projectile out on 12[^]*downB \(Shine\): hitboxes 1, invul 1/)
    expect(await run('frame_data', { character: 'Marth' }, 'clip')).toMatch(/fAir: [^]*sideB 2 up/)
  })

  it('only notes a pattern after seeing it in two clips', async () => {
    const trail = newTrail()
    const note = { text: 'Keeps shielding late', scenario_ids: ['a', 'b'] }
    await run('look_at_scenario', { id: 'a' }, 'all', trail)
    await expect(run('save_note', note, 'all', trail)).rejects.toThrow(/at least two/)
    await run('look_at_scenario', { id: 'b' }, 'all', trail)
    expect(await run('save_note', note, 'all', trail)).toBe('Saved.')
    expect(saved).toEqual(['Keeps shielding late'])
  })
})

describe('what they teach it', () => {
  const taught = { id: 'g1', text: 'Reverse fAir covers falling past them', clips: [], date: '2026-12-26', about: 'game' as const, from: { clip: 'falcon PS' } }
  const habit = { id: 'p1', text: 'I roll too much', clips: [], date: '2026-12-25' }

  it('goes along with every question when it is about the game, and only when allowed when it is about them', () => {
    expect(describeNotes([taught, habit], 'clip')).toMatch(/^What they taught you[^]*Reverse fAir[^]*about falcon PS\)$/)
    expect(describeNotes([taught, habit], 'notes')).toMatch(/Reverse fAir[^]*Notes on their play[^]*I roll too much/)
    expect(describeNotes([habit], 'clip')).toBe('')
  })

  it('is only offered, never saved', async () => {
    const trail = newTrail()
    const before = saved.length
    expect(await runChatTool('offer_note', { text: taught.text, about: 'game', is_correction: true }, { scene, level: 'clip', reach, trail })).toMatch(/Nothing is saved until/)
    expect(trail.offer).toEqual({ text: taught.text, about: 'game', isCorrection: true })
    expect(saved.length).toBe(before)
  })
})

describe('asking', () => {
  type Reply = Pick<Anthropic.Message, 'content' | 'stop_reason'>
  /** Answers with each of these in turn, and keeps what it was sent. */
  function pretend(...replies: (Reply | number)[]) {
    const sent: Anthropic.MessageCreateParamsNonStreaming[] = []
    const client = new Anthropic({
      apiKey: 'test',
      maxRetries: 0,
      fetch: async (_url, init) => {
        sent.push(JSON.parse(String(init!.body)))
        const next = replies.shift()!
        if (typeof next === 'number') return Response.json({ type: 'error', error: { type: 'error', message: 'no' } }, { status: next })
        return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 1000 }, ...next })
      },
    })
    return { client, sent }
  }
  const say = (text: string): Reply => ({ content: [{ type: 'text', text, citations: null }], stop_reason: 'end_turn' })
  const look = (from: number, to: number) => ({ content: [{ type: 'tool_use', id: 't', name: 'look', input: { from, to } }], stop_reason: 'tool_use' }) as unknown as Reply
  const q = (client: Anthropic) => ({ client, scene, name: 'roy BF', level: 'clip' as const, notes: '', earlier: [], question: 'How?', frame: 90, reach })

  it('sends back an answer that never points at the moves it names, once', async () => {
    const plain = 'Your upAir hit on [113].'
    const linked = '[Your upAir](move you 113) hit on [113].'
    const { client, sent } = pretend(look(105, 118), say(plain), say(linked))
    expect((await askClaude(q(client))).answer).toBe(linked)
    expect(JSON.stringify(sent[2].messages.at(-1))).toMatch(/"upAir\\*" without pointing at it/)
    const stubborn = pretend(look(105, 118), say('Your up air hit on [113].'), say(plain))
    expect((await askClaude(q(stubborn.client))).answer).toBe(plain)
    const worse = pretend(look(105, 118), say(plain), say(`${linked} That's 987 frames.`))
    expect((await askClaude(q(worse.client))).answer).toBe(plain)
  })

  it('looks closer, then answers', async () => {
    const { client, sent } = pretend(look(105, 118), say('They shielded on [110] and [your upAir](move you 113) hit on [113].'))
    const a = await askClaude(q(client))
    expect(a).toMatchObject({ answer: 'They shielded on [110] and [your upAir](move you 113) hit on [113].', looked: ['what happened in this clip', 'frames 105 to 118'], unchecked: [] })
    expect(a.cost).toBeCloseTo(0.048)
    expect(JSON.stringify(sent[1].messages.at(-1))).toMatch(/113 \| You: upAir/)
  })

  it('sends a made-up number back once, and says so if it stays', async () => {
    const fixed = pretend(say('It took 987 frames.'), say('They shielded on [110].'))
    expect(await askClaude(q(fixed.client))).toMatchObject({ answer: 'They shielded on [110].', unchecked: [] })
    expect(JSON.stringify(fixed.sent[1].messages.at(-1))).toMatch(/987 isn't in anything/)

    const stuck = pretend(say('It took 987 frames.'), say('It took 987 frames.'))
    expect(await askClaude(q(stuck.client))).toMatchObject({ unchecked: [987] })
  })

  it('answers from Claude Code with the same checks', async () => {
    const sessions = new Map<string, unknown>()
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-chat-'))
    const socket = process.platform === 'win32' ? `\\\\.\\pipe\\wmm-test-${process.pid}` : path.join(dir, 's')
    // The app's side of the socket, without the app.
    const app = net.createServer((c) =>
      c.setEncoding('utf8').on('data', async (line: string) => {
        const { tool, args, chat } = JSON.parse(line)
        sessions.set(chat, tool)
        const result = tool === DESCRIBE ? describeSession(chat) : await runInSession(chat, tool, args)
        c.end(JSON.stringify({ ok: true, result }) + '\n')
      }),
    )
    await new Promise<void>((r) => app.listen(socket, r))
    const runner = {
      bin: process.execPath,
      flags: [path.resolve('test/claude-code-stand-in.mjs')],
      env: process.env,
      cwd: dir,
      server: { command: process.execPath, args: [path.resolve('test/claude-code-server.mjs')], env: { SOCKET: socket } },
    }
    const { client: _, ...plain } = q(null as never)
    const a = await askClaudeCode(plain, runner)
    expect(a).toMatchObject({ answer: 'They shielded on [110] and your upAir hit on [113].', looked: ['what happened in this clip', 'frames 105 to 118'], unchecked: [], isOnPlan: true, cost: 0 })
    expect(await askClaudeCode({ ...plain, question: 'made up' }, runner)).toMatchObject({ unchecked: [] })
    await expect(askClaudeCode({ ...plain, question: 'limit' }, runner)).rejects.toThrow(/resets at 8pm/)
    await expect(askClaudeCode({ ...plain, question: 'signed out' }, runner)).rejects.toThrow(/signed out/)
    // A whole game is too long for a command line, so it's in the question.
    const log = path.join(dir, 'log')
    const game = { stocks: [{ who: 'you' as const, from: 0, to: 99, percent: 50, isLost: true }], left: [3, 4] as [number, number], winner: 'them' as const, length: 200 }
    expect((await askClaudeCode({ ...plain, game }, { ...runner, env: { ...process.env, STAND_IN_LOG: log } })).looked[0]).toBe('the whole game')
    const { args, prompt } = JSON.parse(fs.readFileSync(log, 'utf8').split('\n')[0])
    expect(prompt).toContain('This is a whole game')
    expect(prompt).toContain('frames   who   what')
    expect(args.join(' ')).not.toContain('frames   who   what')
    // Over as soon as it's answered.
    for (const token of sessions.keys()) expect(() => describeSession(token)).toThrow(/over/)
    app.close()
  })

  it('says what went wrong in plain words', async () => {
    const errorFor = async (status: number) => askClaude(q(pretend(status).client)).catch(explain)
    expect(await errorFor(401)).toMatch(/didn't accept that API key/)
    expect(await errorFor(402)).toMatch(/out of credit/)
    expect(await errorFor(529)).toMatch(/busy/)
  })
})
