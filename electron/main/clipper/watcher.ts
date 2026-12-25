import fs from "node:fs";
import path from "node:path";
import type { Config } from "./config";
import { beginActivity } from "../activity";
import { analyzeGame, type GameResult } from "./detect";
import { ProcessedLedger, describe, writeResult } from "./output";

export function listReplays(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const stat = fs.statSync(dir);
  if (stat.isFile()) return dir.endsWith(".slp") ? [dir] : [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".slp"))
    .map((e) => path.join(e.parentPath, e.name))
    .sort();
}

type Tracked = { size: number; lastChange: number; triedAtSize: number | null };

const log = (msg: string) => console.log(`[clipper] ${msg}`);

/**
 * Polls the watch folder. A replay is processed once it has stopped growing for
 * `settleSeconds` and has a game end, or once it has been idle for `stalledSeconds`
 * without one. Console/spectate replays are written live as the game is played,
 * so "file exists" is not the same as "game over". Returns a function that stops watching.
 */
export function watch(config: Config, onResult: (result: GameResult) => void): () => void {
  const ledger = new ProcessedLedger(config.outputDir);
  const tracked = new Map<string, Tracked>();
  const ignored = new Set<string>();
  const now = () => Date.now();

  // Old replays already in the folder are left alone; a game that was still being written when
  // watching started is picked up normally.
  for (const file of listReplays(config.watchDir)) {
    const st = fs.statSync(file);
    const idleFor = (now() - st.mtimeMs) / 1000;
    if (idleFor > config.stalledSeconds && !ledger.has(file, st.size)) ignored.add(file);
  }

  log(`watching ${config.watchDir} -> ${config.outputDir}`);

  const tick = () => {
    for (const file of listReplays(config.watchDir)) {
      if (ignored.has(file)) continue;
      let st: fs.Stats;
      try {
        st = fs.statSync(file);
      } catch {
        continue;
      }
      if (ledger.has(file, st.size)) continue;

      const t = tracked.get(file);
      if (!t || t.size !== st.size) {
        if (!t) log(`new game: ${path.basename(file)}`);
        tracked.set(file, { size: st.size, lastChange: now(), triedAtSize: null });
        continue;
      }

      const idle = (now() - t.lastChange) / 1000;
      if (idle < config.settleSeconds || (t.triedAtSize === st.size && idle < config.stalledSeconds)) continue;

      const endActivity = beginActivity("Looking for kill combos in your last game");
      try {
        const result = analyzeGame(file, config);
        t.triedAtSize = st.size;
        if (!result.complete && idle < config.stalledSeconds) continue; // still mid-game, just paused
        writeResult(config.outputDir, result);
        ledger.add(result, st.size);
        tracked.delete(file);
        log(describe(result));
        onResult(result);
      } catch (err) {
        t.triedAtSize = st.size;
        if (idle >= config.stalledSeconds) {
          log(`failed to read ${path.basename(file)}: ${(err as Error).message}`);
          tracked.delete(file);
          ignored.add(file);
        }
      } finally {
        endActivity();
      }
    }
  };

  tick();
  const timer = setInterval(tick, config.pollSeconds * 1000);
  return () => {
    clearInterval(timer);
    log("stopped watching");
  };
}
