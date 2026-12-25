import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type Rule = {
  name: string;
  /** Minimum number of hits in the combo (pummels don't count). */
  minHits?: number;
  /** Minimum damage dealt over the combo, in percent. */
  minDamage?: number;
  /** Only combos that end in a stock. */
  requireKill?: boolean;
  /**
   * Only real combos: the opponent never got to act between hits (no tech chases, ledge grabs,
   * landings, jumps, air dodges or specials in between).
   */
  strict?: boolean;
  /** Only against these characters (names as slippi-js prints them, e.g. "Fox"). Empty = any. */
  opponentCharacters?: string[];
};

export type Config = {
  /** Mirror the Wii and clip games. Toggled from the menu bar. */
  enabled: boolean;
  /** Console mirror (replaces Slippi Launcher's). Games are saved under watchDir. */
  mirror?: {
    ip: string;
    port?: number;
    /** Save into watchDir/<console nickname>, like the Launcher does. Default true. */
    useNicknameFolders?: boolean;
    /** Optional: let the Mac sleep after this long with no games even if the Wii is still on. Unset = awake while the Wii is connected. */
    awakeMinutes?: number;
  };
  watchDir: string;
  outputDir: string;
  /** Optional overrides; by default these are found from Slippi Launcher's own install. */
  playback?: { dolphinPath?: string; isoPath?: string };
  /** Which player is you. A player matches if any non-empty list matches. All empty = every player. */
  me: {
    characters: string[];
    /** Your tag in brackets, for tournament replays. */
    tag?: string;
    nametags: string[];
    connectCodes: string[];
    ports: number[];
  };
  rules: Rule[];
  /**
   * D-pad-down savestates: each press of `button` by you becomes a TM-CE savestate of the
   * `frames` before it, written to the app's GCI folder when the game ends. The recording goes
   * into the first `slots` of TM-CE's 6 HMN and 6 CPU recording slots.
   */
  savestates: { enabled: boolean; button: "dpad-down" | "dpad-left" | "dpad-right"; frames: number; slots: number };
  padding: { before: number; after: number };
  /** File must stop growing for this long (and have a game end) before it's processed. */
  settleSeconds: number;
  /** Process anyway if the file stops growing this long without a game end (disconnects, crashes). */
  stalledSeconds: number;
  pollSeconds: number;
  /** Which round of defaults this file has had, so a changed default is carried over only once. */
  defaultsVersion?: number;
};

const DEFAULTS_VERSION = 3;
/** The default `savestates.frames` in each earlier version. New files got it written in, so finding it says nothing about a choice. */
const OLD_SAVESTATE_FRAMES: Record<number, number> = { 1: 360, 2: 420 };

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  watchDir: "~/Slippi/Spectate",
  outputDir: "~/Slippi/Clips",
  me: { characters: [], nametags: [], connectCodes: [], ports: [] },
  rules: [{ name: "kill combo", minHits: 2, requireKill: true, strict: true }],
  savestates: { enabled: true, button: "dpad-down", frames: 390, slots: 2 },
  padding: { before: 120, after: 90 },
  settleSeconds: 5,
  stalledSeconds: 120,
  pollSeconds: 3,
  defaultsVersion: DEFAULTS_VERSION,
};

/** The standalone slp-autoclip tool's config; read once to carry its settings over. */
const LEGACY_CONFIG = path.join(os.homedir(), "code", "slp-autoclip", "config.json");

export function expandHome(p: string): string {
  return p.startsWith("~") ? path.join(os.homedir(), p.slice(1)) : p;
}

/**
 * Reads clipper.json (creating it on first run, from the old slp-autoclip config.json when it
 * exists). Paths are returned expanded; the file keeps whatever the user wrote.
 */
export function loadConfig(file: string): Config {
  if (!fs.existsSync(file)) {
    let seed: Partial<Config> = {};
    try {
      seed = JSON.parse(fs.readFileSync(LEGACY_CONFIG, "utf8"));
      console.log(`[clipper] carried settings over from ${LEGACY_CONFIG}`);
    } catch {
      /* no old tool */
    }
    writeRawConfig(file, { ...DEFAULT_CONFIG, ...seed, enabled: true });
  }
  const saved = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Config>;
  const version = saved.defaultsVersion ?? 1;
  if (version < DEFAULTS_VERSION) {
    if (saved.savestates?.frames === OLD_SAVESTATE_FRAMES[version]) saved.savestates.frames = DEFAULT_CONFIG.savestates.frames;
    saved.defaultsVersion = DEFAULTS_VERSION;
    writeRawConfig(file, saved);
  }
  const raw = { ...DEFAULT_CONFIG, ...saved };
  return {
    ...raw,
    me: { ...DEFAULT_CONFIG.me, ...raw.me },
    savestates: { ...DEFAULT_CONFIG.savestates, ...raw.savestates },
    watchDir: path.resolve(expandHome(raw.watchDir)),
    outputDir: path.resolve(expandHome(raw.outputDir)),
  };
}

/** Changes one top-level key in clipper.json, keeping the rest of the file as written. */
export function setConfigValue<K extends keyof Config>(file: string, key: K, value: Config[K]) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  raw[key] = value;
  writeRawConfig(file, raw);
}

function writeRawConfig(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
}
