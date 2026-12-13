import fs from "node:fs";
import path from "node:path";
import { powerSaveBlocker } from "electron";
import {
  ConnectionEvent,
  ConnectionStatus,
  ConsoleConnection,
  Ports,
  SlpFileWriter,
  SlpFileWriterEvent,
} from "@slippi/slippi-js/node";
import type { ConnectionDetails } from "@slippi/slippi-js/node";
import type { Config } from "./config";

const log = (msg: string) => console.log(`[clipper] mirror: ${msg}`);

export type MirrorStatus = "waiting" | "connected" | "recording";

let recording = false;
let lastDataAt = 0;
/** True while a game is being written. A game with no data for a minute (Wii turned off mid-game) no longer counts. */
export const isRecording = () => recording && Date.now() - lastDataAt < 60_000;

/** slippi-js prints every failed connection attempt (with stack traces) itself; keep the log readable. */
let silenced = false;
function silenceLibraryNoise() {
  if (silenced) return;
  silenced = true;
  const noisy = /^(Connection on port|Attempted connection to)/;
  for (const level of ["log", "error", "warn"] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      if (typeof args[0] === "string" && noisy.test(args[0])) return;
      if (args[0] instanceof Error && noisy.test(args[0].message)) return;
      original(...args);
    };
  }
}

/**
 * Keeps the Mac from idle-sleeping while the Wii is connected (the same assertion `caffeinate -i`
 * makes, held by this app instead of a child process), and lets it sleep once the Wii is off.
 * Closing the lid still sleeps it.
 */
let blockerId: number | null = null;
function setAwake(on: boolean, why: string) {
  if (on && blockerId === null) {
    blockerId = powerSaveBlocker.start("prevent-app-suspension");
    log(`keeping the Mac awake (${why})`);
  } else if (!on && blockerId !== null) {
    powerSaveBlocker.stop(blockerId);
    blockerId = null;
    log(`Mac can sleep again (${why})`);
  }
}

/**
 * Mirrors a Wii running Slippi Nintendont to .slp files, like Slippi Launcher's Console Mirror,
 * except it never gives up. Exactly one connection attempt exists at a time: each attempt gets
 * a fresh ConsoleConnection, and a dead one is torn down before the next is scheduled.
 * Returns a function that stops mirroring.
 */
export function startMirror(config: Config, onStatus: (s: MirrorStatus) => void): () => void {
  const m = config.mirror;
  if (!m?.ip) throw new Error("mirror.ip is not set in clipper.json");
  const port = m.port ?? Ports.DEFAULT;
  const baseFolder = config.watchDir;
  fs.mkdirSync(baseFolder, { recursive: true });
  silenceLibraryNoise();

  let stopped = false;
  let status: MirrorStatus = "waiting";
  const setStatus = (s: MirrorStatus) => {
    if (s === status || stopped) return;
    status = s;
    onStatus(s);
  };

  const writer = new SlpFileWriter({ folderPath: baseFolder, consoleNickname: "unknown" });
  writer.on(SlpFileWriterEvent.NEW_FILE, (file: string) => {
    recording = true;
    setStatus("recording");
    log(`recording ${path.basename(file)}`);
  });
  writer.on(SlpFileWriterEvent.FILE_COMPLETE, (file: string) => {
    recording = false;
    setStatus("connected");
    log(`saved ${path.basename(file)}`);
  });

  let current: ConsoleConnection | null = null;
  let generation = 0;
  let retryTimer: NodeJS.Timeout | null = null;
  let retryDelay = 2;
  let connected = false;
  let failuresInARow = 0;
  let lastActivityAt = 0;
  let awakeTimer: NodeJS.Timeout | null = null;
  // By default the Mac stays awake for as long as the Wii is connected. Setting awakeMinutes
  // lets it sleep after that long with no games, even with the Wii still on.
  if (m.awakeMinutes != null) {
    const awakeMs = m.awakeMinutes * 60_000;
    awakeTimer = setInterval(() => {
      if (blockerId !== null && !isRecording() && Date.now() - lastActivityAt > awakeMs) {
        setAwake(false, `no games for ${m.awakeMinutes} min`);
      }
    }, 60_000);
  }

  // slippi-js's emitter has no removeAllListeners; each on() returns its own unsubscribe function.
  let unsubscribe: Array<() => void> = [];
  const teardown = (conn: ConsoleConnection) => {
    for (const off of unsubscribe) off();
    unsubscribe = [];
    conn.on(ConnectionEvent.ERROR, () => {}); // swallow late errors from the dead socket
    try {
      conn.disconnect();
    } catch {
      // already gone
    }
  };

  const fail = (gen: number, reason: string) => {
    if (gen !== generation || stopped) return; // a stale attempt; already handled
    generation++; // invalidate everything from this attempt
    if (current) teardown(current);
    current = null;
    if (connected) {
      log(`lost connection (${reason}) - reconnecting`);
      setAwake(false, "Wii disconnected");
      connected = false;
      recording = false;
      retryDelay = 2;
      failuresInARow = 1; // already announced; don't also log "not reachable"
    }
    setStatus("waiting");
    failuresInARow++;
    if (failuresInARow === 1) log(`Wii not reachable (${reason}) - will keep trying quietly`);
    if (retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      attempt();
    }, retryDelay * 1000);
    retryDelay = Math.min(retryDelay * 2, 30);
  };

  const attempt = () => {
    if (stopped) return;
    const gen = ++generation;
    const conn = new ConsoleConnection();
    current = conn;

    unsubscribe.push(conn.on(ConnectionEvent.HANDSHAKE, (details: ConnectionDetails) => {
      if (gen !== generation) return;
      const nick = details.consoleNick?.trim();
      // slippi-js re-handshakes on its own every so often; only a fresh connection counts as activity.
      if (!connected) {
        log(`connected to ${nick || m.ip} (Nintendont ${details.version})`);
        lastActivityAt = Date.now();
        setAwake(true, "Wii connected");
      }
      connected = true;
      if (!isRecording()) setStatus("connected");
      failuresInARow = 0;
      retryDelay = 2;
      if (m.useNicknameFolders !== false && nick) {
        const folder = path.join(baseFolder, nick);
        fs.mkdirSync(folder, { recursive: true });
        writer.updateSettings({ consoleNickname: nick, folderPath: folder });
      }
    }));
    unsubscribe.push(conn.on(ConnectionEvent.STATUS_CHANGE, (s: ConnectionStatus) => {
      if (s === ConnectionStatus.DISCONNECTED) fail(gen, "disconnected");
    }));
    unsubscribe.push(conn.on(ConnectionEvent.ERROR, (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      fail(gen, msg.match(/E[A-Z]{3,}/)?.[0] ?? msg);
    }));
    unsubscribe.push(conn.on(ConnectionEvent.DATA, (data: Uint8Array) => {
      if (gen !== generation) return;
      lastDataAt = lastActivityAt = Date.now();
      setAwake(true, "game in progress");
      writer.write(data);
    }));

    conn.connect(m.ip, port).catch((err: unknown) => fail(gen, err instanceof Error ? err.message : String(err)));
  };

  log(`connecting to ${m.ip}:${port}, saving to ${baseFolder}`);
  attempt();

  return () => {
    stopped = true;
    generation++;
    if (retryTimer) clearTimeout(retryTimer);
    if (awakeTimer) clearInterval(awakeTimer);
    if (current) teardown(current);
    current = null;
    connected = false;
    recording = false;
    setAwake(false, "mirroring turned off");
    log("stopped");
  };
}
