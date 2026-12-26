#!/usr/bin/env node
/** Stands in for Claude Code in tests: takes the same flags, uses the tools it's given over MCP, and answers in the same format. */
import { appendFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const args = process.argv.slice(2)
if (args[0] === 'auth') {
  console.log(JSON.stringify({ loggedIn: !process.env.STAND_IN_SIGNED_OUT }))
  process.exit(process.env.STAND_IN_SIGNED_OUT ? 1 : 0)
}
const after = (flag) => args[args.indexOf(flag) + 1]
let prompt = ''
for await (const chunk of process.stdin) prompt += chunk
const say = (m) => console.log(JSON.stringify(m))
const finish = (result, more = {}) => say({ type: 'result', subtype: 'success', is_error: false, result, ...more })

const [name, server] = Object.entries(JSON.parse(after('--mcp-config')).mcpServers)[0]
const client = new Client({ name: 'stand-in', version: '1' })
await client.connect(new StdioClientTransport({ command: server.command, args: server.args, env: { ...process.env, ...server.env }, stderr: 'ignore' }))
const { tools } = await client.listTools()
say({ type: 'system', subtype: 'init', mcp_servers: [{ name, status: 'connected' }] })
if (process.env.STAND_IN_LOG) appendFileSync(process.env.STAND_IN_LOG, JSON.stringify({ args, prompt, tools: tools.map((t) => t.name) }) + '\n')

if (/signed out/.test(prompt)) {
  say({ type: 'assistant', error: 'authentication_failed', message: { content: [] } })
  finish('Not logged in', { is_error: true })
} else if (/limit/.test(prompt)) finish("You've hit your session limit. It resets at 8pm.", { is_error: true })
else if (/slow/.test(prompt)) await new Promise((r) => setTimeout(r, 60_000))
else if (/made up/.test(prompt) && !/draft/.test(prompt)) finish('It took 987 frames.')
else if (/remember that/.test(prompt)) {
  const [from, to] = (process.env.STAND_IN_TRIES ?? '60-70').split('-').map(Number)
  const tried = await client.callTool({ name: 'try_moves', arguments: { from, to } })
  await client.callTool({ name: 'offer_note', arguments: { text: 'Falling past someone with your back to them, bAir and reverse fAir both cover it.', about: 'game', is_correction: true } })
  if (tried.isError) finish(tried.content[0].text, { is_error: true })
  else finish(process.env.STAND_IN_TAUGHT ?? 'I tried them.')
} else if (/point/.test(prompt)) finish(process.env.STAND_IN_POINTS ?? 'You [never got close](gap across 61) on [61]. They [went this way](path them 40-61). [Not in here](gap up 9000).')
else {
  const looked = await client.callTool({ name: 'look', arguments: { from: 105, to: 118 } })
  if (looked.isError) finish(looked.content[0].text, { is_error: true })
  else finish('They shielded on [110] and your upAir hit on [113].')
}
await client.close()
process.exit(0)
