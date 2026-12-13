#!/usr/bin/env node
/**
 * Runs before electron-builder. Builds the slp-savestates helper (native/slp-savestates, Rust) that
 * turns D-pad-down presses in a replay into TM-CE savestates, and copies it into
 * build/slp-savestates, which electron-builder ships as Resources/slp-savestates.
 * In CI a failed build is fatal; locally a missing cargo is a warning (savestates are then off).
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const ci = Boolean(process.env.CI)
const crate = path.join(root, 'native/slp-savestates')
const outDir = path.join(root, 'build/slp-savestates')
const exe = process.platform === 'win32' ? 'slp-savestates.exe' : 'slp-savestates'

fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

try {
  execFileSync('cargo', ['build', '--release', '--locked', '--manifest-path', path.join(crate, 'Cargo.toml')], {
    stdio: 'inherit',
  })
} catch (e) {
  const msg = `could not build slp-savestates (${e.message}); D-pad-down savestates will be unavailable`
  if (ci) {
    console.error(`prepare-savestates: ${msg}`)
    process.exit(1)
  }
  console.warn(`prepare-savestates: WARNING: ${msg}`)
  process.exit(0)
}

fs.copyFileSync(path.join(crate, 'target/release', exe), path.join(outDir, exe))
fs.chmodSync(path.join(outDir, exe), 0o755)
console.log(`prepare-savestates: ${path.join(outDir, exe)}`)
