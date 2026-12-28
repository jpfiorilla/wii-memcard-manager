/** A whole game, to play and to talk about. */
import { SlippiGame } from '@slippi/slippi-js/node'
import { FIRST } from '../clips/find'
import type { ArtStore } from '../preview/art'
import { inputsFromFrames } from '../preview/motion'
import { buildScene, type Scene } from '../preview/scene'
import { cutOf } from '../clips/cut'
import type { Game } from './store'

/** They're big, so only the one you're on and the one before it stay. */
const MOST_KEPT = 2
const kept = new Map<string, Promise<Scene>>()

async function read({ replay, you, them, length }: Game, art: ArtStore): Promise<Scene> {
  const game = new SlippiGame(replay)
  const settings = game.getSettings()
  const frames = game.getFrames()
  const part = settings && cutOf(frames, settings, you.port, them.port, FIRST, length)
  if (!part) throw new Error("Can't read this replay")
  const inputs = { hmn: inputsFromFrames(frames, you.port, FIRST, length), cpu: inputsFromFrames(frames, them.port, FIRST, length) }
  return buildScene(part.base, part.motion.frames, art, inputs, part.motion.around)
}

export function sceneOfGame(game: Game, art: ArtStore): Promise<Scene> {
  const known = kept.get(game.id)
  const scene = known ?? read(game, art)
  kept.delete(game.id)
  kept.set(game.id, scene)
  if (!known) scene.catch(() => kept.delete(game.id))
  for (const old of [...kept.keys()].slice(0, -MOST_KEPT)) kept.delete(old)
  return scene
}
