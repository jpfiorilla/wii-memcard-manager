import { characters, moves as moveUtils, stages } from "@slippi/slippi-js";
import { SlippiGame } from "@slippi/slippi-js/node";
import type { Config, Rule } from "./config";

/** Melee's first frame index in a Slippi replay. */
const FIRST_FRAME = -123;

export type Clip = {
  path: string;
  startFrame: number;
  endFrame: number;
  rules: string[];
  attacker: string;
  victim: string;
  damage: number;
  hits: number;
  /** Opponent quit out while this combo was still going; counted as a kill. */
  didKill: boolean;
  quitOut: boolean;
  moves: string[];
  /** Seconds into the game where the combo starts, for finding it by eye. */
  gameTime: string;
};

export type GameResult = {
  path: string;
  complete: boolean;
  stage: string;
  players: string[];
  clips: Clip[];
  note?: string;
};

type Player = {
  playerIndex: number;
  port: number;
  characterId: number | null;
  nametag?: string | null;
  displayName?: string | null;
  connectCode?: string | null;
};

const charName = (id: number | null | undefined) =>
  id == null ? "?" : characters.getCharacterName(id);

const label = (p: Player | undefined) => {
  if (!p) return "?";
  const who = p.connectCode || p.displayName || p.nametag || `P${p.port}`;
  return `${who} (${charName(p.characterId)})`;
};

function isMe(p: Player, me: Config["me"]): boolean {
  const lists = [me.characters, me.nametags, me.connectCodes, me.ports];
  if (lists.every((l) => l.length === 0)) return true;
  const lower = (s: string | null | undefined) => (s ?? "").toLowerCase();
  return (
    me.characters.some((c) => lower(c) === lower(charName(p.characterId))) ||
    me.nametags.some((t) => t && lower(t) === lower(p.nametag)) ||
    me.connectCodes.some((c) => c && lower(c) === lower(p.connectCode)) ||
    me.ports.includes(p.port)
  );
}

/**
 * Melee action states the opponent can be in between hits without having acted:
 * falling (0x1D-0x22, they didn't jump/airdodge/etc.), tumble (0x26), damage/hitstun (0x4B-0x5B),
 * and being grabbed, pummeled or thrown (0xDF-0xF3). Anything else (jumping, air dodging,
 * specials, ledge grabs, landing, being knocked down, teching, getting up) means they got to act,
 * so it isn't a combo - it's a tech chase, edgeguard, or neutral exchange.
 */
const isHeldInCombo = (s: number) =>
  (s >= 0x1d && s <= 0x22) || s === 0x26 || (s >= 0x4b && s <= 0x5b) || (s >= 0xdf && s <= 0xf3) || isCoveredAirEscape(s);

/**
 * Escape attempts in the air that you still hit anyway: double jump (0x1B-0x1C), air dodge (0xEC)
 * and the helpless fall after it (0x23-0x25). Landing, teching, ledge grabs and specials still end it.
 */
const isCoveredAirEscape = (s: number) => s === 0x1b || s === 0x1c || s === 0xec || (s >= 0x23 && s <= 0x25);

/**
 * First state where the victim got out between the attacker's first and last hit, or null.
 * Anything they do while still airborne (jump, air dodge, aerial, special) and get hit out of
 * anyway is a covered escape and keeps the combo going; landing, teching, getting knocked down,
 * grabbing the ledge or acting on the ground ends it.
 */
function escapeState(game: SlippiGame, victimIndex: number, hitFrames: number[]): number | null {
  if (hitFrames.length < 2) return null;
  const frames = game.getFrames();
  for (let f = hitFrames[0] + 1; f < hitFrames[hitFrames.length - 1]; f++) {
    const post = frames[f]?.players?.[victimIndex]?.post;
    const s = post?.actionStateId;
    if (s == null || isHeldInCombo(s)) continue;
    if (post?.isAirborne) continue;
    return s;
  }
  return null;
}

function matches(
  rule: Rule,
  c: { hits: number; damage: number; didKill: boolean; victimChar: string; escaped: boolean },
) {
  if (rule.strict && c.escaped) return false;
  if (rule.minHits != null && c.hits < rule.minHits) return false;
  if (rule.minDamage != null && c.damage < rule.minDamage) return false;
  if (rule.requireKill && !c.didKill) return false;
  if (rule.opponentCharacters?.length) {
    const want = rule.opponentCharacters.map((s) => s.toLowerCase());
    if (!want.includes(c.victimChar.toLowerCase())) return false;
  }
  return true;
}

const fmtTime = (frame: number) => {
  const s = Math.max(0, Math.floor((frame - FIRST_FRAME) / 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function analyzeGame(filePath: string, config: Config): GameResult {
  const game = new SlippiGame(filePath);
  const settings = game.getSettings();
  const players = (settings?.players ?? []) as Player[];
  const gameEnd = game.getGameEnd();
  const latest = game.getLatestFrame();
  const lastFrame = latest?.frame ?? FIRST_FRAME;
  const stage = settings?.stageId != null ? stages.getStageName(settings.stageId) : "?";

  const base: GameResult = {
    path: filePath,
    complete: gameEnd != null,
    stage,
    players: players.map(label),
    clips: [],
  };

  if (players.length !== 2) {
    return { ...base, note: `skipped: ${players.length} players (only 1v1 for now)` };
  }

  // Game ended by someone quitting out (L+R+A+Start): slippi-js GameEndMethod.NO_CONTEST is 7.
  const quitterIndex = gameEnd?.gameEndMethod === 7 ? gameEnd.lrasInitiatorIndex ?? null : null;
  // A combo counts as "cut short by a quit-out" if the victim is the one who quit and the combo
  // was still going (or had just ended) when the game ended.
  const QUIT_GRACE_FRAMES = 30;

  const stats = game.getStats();
  for (const combo of stats?.combos ?? []) {
    if (!combo.moves.length) continue;
    // In slippi-js, combo.playerIndex is the player being comboed (Slippi Launcher's kill table
    // relies on this too); moves[].playerIndex is the attacker.
    const attacker = players.find((p) => p.playerIndex === combo.moves[0].playerIndex);
    const victim = players.find((p) => p.playerIndex === combo.playerIndex);
    if (!attacker || !victim || !isMe(attacker, config.me)) continue;

    const endPercent = combo.endPercent ?? combo.currentPercent;
    const damage = Math.round((endPercent - combo.startPercent) * 10) / 10;
    const moveNames: string[] = combo.moves.map((m) => moveUtils.getMoveName(m.moveId));
    const quitOut =
      !combo.didKill &&
      quitterIndex === victim.playerIndex &&
      (combo.endFrame == null || lastFrame - combo.endFrame <= QUIT_GRACE_FRAMES);
    const facts = {
      // Pummels don't count as hits, so a grab with three pummels isn't a "4 hit combo".
      hits: moveNames.filter((n) => !/pummel/i.test(n)).length,
      damage,
      didKill: combo.didKill || quitOut,
      victimChar: charName(victim.characterId),
      escaped: escapeState(game, victim.playerIndex, combo.moves.map((m) => m.frame)) != null,
    };
    const hitRules = config.rules.filter((r) => matches(r, facts)).map((r) => r.name);
    if (!hitRules.length) continue;

    const endFrame = combo.endFrame ?? lastFrame;
    base.clips.push({
      path: filePath,
      startFrame: Math.max(FIRST_FRAME, combo.startFrame - config.padding.before),
      endFrame: Math.min(lastFrame, endFrame + config.padding.after),
      rules: hitRules,
      attacker: label(attacker),
      victim: label(victim),
      damage,
      hits: facts.hits,
      didKill: facts.didKill,
      quitOut,
      moves: moveNames,
      gameTime: fmtTime(combo.startFrame),
    });
  }
  return base;
}
