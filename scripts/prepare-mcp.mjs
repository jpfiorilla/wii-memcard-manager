#!/usr/bin/env node
/**
 * Bundles electron/mcp/server.ts, the MCP server AI apps start, into build/mcp:
 *   server.mjs                  for any app that takes an MCP config
 *   Wii Memcard Manager.mcpb    the same server as a one-click extension for the Claude app
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { zipSync, strToU8 } from 'fflate'
import sharp from 'sharp'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'build/mcp')
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })

const server = path.join(out, 'server.mjs')
await build({
  entryPoints: [path.join(root, 'electron/mcp/server.ts')],
  outfile: server,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  define: { __APP_VERSION__: JSON.stringify(version) },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
})

const manifest = {
  manifest_version: '0.3',
  name: 'wii-memcard-manager',
  display_name: 'Wii Memcard Manager',
  version,
  description: 'Organize your Melee practice scenarios by talking to Claude.',
  author: { name: 'jpfiorilla', url: 'https://github.com/jpfiorilla/wii-memcard-manager' },
  icon: 'icon.png',
  server: {
    type: 'node',
    entry_point: 'server.mjs',
    mcp_config: { command: 'node', args: ['${__dirname}/server.mjs'], env: {} },
  },
  tools_generated: true,
  compatibility: { platforms: ['darwin', 'win32'], runtimes: { node: '>=18.0.0' } },
}
fs.writeFileSync(
  path.join(out, 'Wii Memcard Manager.mcpb'),
  zipSync({
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'server.mjs': fs.readFileSync(server),
    'icon.png': await sharp(path.join(root, 'build/icon.png')).resize(512, 512).png().toBuffer(),
  }),
)
console.log(`prepare-mcp: ${out} (${version})`)
