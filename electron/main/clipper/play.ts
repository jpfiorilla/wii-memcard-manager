import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Config } from "./config";
import { expandHome } from "./config";
import type { Clip } from "./detect";

const launcherDir = path.join(os.homedir(), "Library", "Application Support", "Slippi Launcher");

/** Slippi Launcher's playback Dolphin, unless config.playback.dolphinPath says otherwise. */
function findDolphin(config: Config): string {
  if (config.playback?.dolphinPath) return expandHome(config.playback.dolphinPath);
  const playbackDir = path.join(launcherDir, "playback");
  const app = fs.existsSync(playbackDir) ? fs.readdirSync(playbackDir).find((f) => f.endsWith(".app")) : undefined;
  if (!app) throw new Error(`no playback Dolphin found in ${playbackDir} - set playback.dolphinPath in clipper.json`);
  const macosDir = path.join(playbackDir, app, "Contents", "MacOS");
  const bin = fs.readdirSync(macosDir)[0];
  return path.join(macosDir, bin);
}

/** The Melee ISO the Launcher is set to use, read from its settings file. */
function findIso(config: Config): string {
  if (config.playback?.isoPath) return expandHome(config.playback.isoPath);
  for (const name of fs.existsSync(launcherDir) ? fs.readdirSync(launcherDir) : []) {
    const file = path.join(launcherDir, name);
    if (!fs.statSync(file).isFile() || fs.statSync(file).size > 1_000_000) continue;
    const m = fs.readFileSync(file, "utf8").match(/"isoPath"\s*:\s*"([^"]+)"/);
    if (m) return JSON.parse(`"${m[1]}"`);
  }
  throw new Error("couldn't find the Melee ISO in Slippi Launcher's settings - set playback.isoPath in clipper.json");
}

function loadClips(outputDir: string): Clip[] {
  if (!fs.existsSync(outputDir)) return [];
  return fs
    .readdirSync(outputDir)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .flatMap((d) => {
      const file = path.join(outputDir, d, "clips.json");
      return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Clip[]) : [];
    });
}

/** "Game_20261206T142948.slp" -> "2026-12-06" */
const dayOf = (c: Clip) => {
  const m = path.basename(c.path).match(/(\d{4})(\d{2})(\d{2})T/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
};

/**
 * Plays clips back to back in Slippi's playback Dolphin.
 *   (default)       the most recent day you played
 *   --all           everything
 *   --month 2026-12 one month
 *   --vs PINO       only against this connect code / name (substring)
 */
/** Returns a one-line summary of what was played, or why nothing was. Throws if Dolphin or the ISO can't be found. */
export function play(config: Config, args: string[]): string {
  const opt = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  let clips = loadClips(config.outputDir).sort((a, b) => a.path.localeCompare(b.path) || a.startFrame - b.startFrame);
  if (!clips.length) return `no clips in ${config.outputDir} yet`;

  const month = opt("--month");
  const vs = opt("--vs")?.toLowerCase();
  if (month) clips = clips.filter((c) => dayOf(c).startsWith(month));
  else if (!args.includes("--all")) {
    const lastDay = dayOf(clips[clips.length - 1]);
    clips = clips.filter((c) => dayOf(c) === lastDay);
  }
  if (vs) clips = clips.filter((c) => c.victim.toLowerCase().includes(vs));
  if (!clips.length) return "no clips match";

  const dolphin = findDolphin(config);
  const iso = findIso(config);
  const queueFile = path.join(os.tmpdir(), `slp-autoclip-queue-${Date.now()}.json`);
  fs.writeFileSync(
    queueFile,
    JSON.stringify(
      {
        mode: "queue",
        replay: "",
        isRealTimeMode: false,
        outputOverlayFiles: true,
        queue: clips.map(({ path, startFrame, endFrame }) => ({ path, startFrame, endFrame })),
      },
      null,
      2,
    ),
  );

  console.log(`playing ${clips.length} clips`);
  for (const c of clips) console.log(`  ${c.gameTime} vs ${c.victim}  ${c.damage}%  ${c.moves.join(" > ")}`);
  console.log(`dolphin: ${dolphin}\niso: ${iso}\nqueue: ${queueFile}`);

  const child = spawn(dolphin, ["-i", queueFile, "-e", iso], { stdio: "ignore", detached: true });
  child.on("error", (err) => console.log(`failed to start Dolphin: ${err.message}`));
  child.unref();
  return `playing ${clips.length} clip${clips.length === 1 ? "" : "s"}`;
}
