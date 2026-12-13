import fs from "node:fs";
import path from "node:path";
import type { Clip, GameResult } from "./detect";

/**
 * The JSON shape Slippi Dolphin's playback build reads with `-i`, the same format
 * Project Clippi writes for its playback queue.
 */
type DolphinQueue = {
  mode: "queue";
  replay: string;
  isRealTimeMode: boolean;
  outputOverlayFiles: boolean;
  queue: { path: string; startFrame: number; endFrame: number }[];
};

const readJson = <T>(file: string, fallback: T): T => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
};

const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
};

/** Folder per day of play, taken from the replay's own timestamp in its file name when present. */
export function dayFolder(outputDir: string, replayPath: string): string {
  const m = path.basename(replayPath).match(/(\d{4})(\d{2})(\d{2})T/);
  const day = m ? `${m[1]}-${m[2]}-${m[3]}` : new Date(fs.statSync(replayPath).mtimeMs).toISOString().slice(0, 10);
  return path.join(outputDir, day);
}

export function writeResult(outputDir: string, result: GameResult) {
  if (!result.clips.length) return;
  const dir = dayFolder(outputDir, result.path);

  const queueFile = path.join(dir, "queue.json");
  const queue = readJson<DolphinQueue>(queueFile, {
    mode: "queue",
    replay: "",
    isRealTimeMode: false,
    outputOverlayFiles: true,
    queue: [],
  });
  // Re-processing a game replaces its clips instead of duplicating them.
  queue.queue = queue.queue.filter((q) => q.path !== result.path);
  queue.queue.push(...result.clips.map(({ path, startFrame, endFrame }) => ({ path, startFrame, endFrame })));
  queue.queue.sort((a, b) => a.path.localeCompare(b.path) || a.startFrame - b.startFrame);
  writeJson(queueFile, queue);

  const logFile = path.join(dir, "clips.json");
  const log = readJson<Clip[]>(logFile, []).filter((c) => c.path !== result.path);
  log.push(...result.clips);
  log.sort((a, b) => a.path.localeCompare(b.path) || a.startFrame - b.startFrame);
  writeJson(logFile, log);
}

type Ledger = Record<string, { size: number; processedAt: string; clips: number; complete: boolean }>;

export class ProcessedLedger {
  private file: string;
  private data: Ledger;
  constructor(outputDir: string) {
    this.file = path.join(outputDir, ".processed.json");
    this.data = readJson<Ledger>(this.file, {});
  }
  has(replayPath: string, size: number) {
    return this.data[replayPath]?.size === size;
  }
  add(result: GameResult, size: number) {
    this.data[result.path] = {
      size,
      processedAt: new Date().toISOString(),
      clips: result.clips.length,
      complete: result.complete,
    };
    writeJson(this.file, this.data);
  }
}

export function describe(result: GameResult): string {
  const name = path.basename(result.path);
  const head = `${name}  ${result.players.join(" vs ")}  ${result.stage}${result.complete ? "" : "  [no game end]"}`;
  if (result.note) return `${head}\n  ${result.note}`;
  if (!result.clips.length) return `${head}\n  no clips`;
  const lines = result.clips.map(
    (c) =>
      `  ${c.gameTime}  ${c.damage}% ${c.hits} hits${c.quitOut ? " QUIT-OUT" : c.didKill ? " KILL" : ""}  [${c.rules.join(", ")}]  ${c.moves.join(" > ")}  (frames ${c.startFrame}-${c.endFrame})`,
  );
  return [head, ...lines].join("\n");
}
