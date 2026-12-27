//! slp-savestates: for every time you pressed the clip button (D-pad down by default) in a Slippi
//! replay, writes a Training Mode CE savestate (.gci) of the seconds leading up to the press, with
//! you as the human and your opponent as the CPU replaying their inputs. Same approach as Melee
//! Improover, built on Aitch's tm_replay library.
//!
//! Usage: slp-savestates --slp <replay.slp> --out <folder> (--port <0-3> | --code <CONNECT#123>)
//!                       [--frames 360] [--slots 2] [--button dpad-down|dpad-left|dpad-right]
//!                       [--at <frame> [--named <frame>]] [--stamp 2026-12-18] [--time 2026-12-18T21:40:05]
//! Presses less than half of that apart are one moment, and make one savestate that goes on to the last of them.
//! If you die within two seconds of the start, it starts once you're off the respawn platform instead.
//! --at makes one that ends on that frame instead, counted like Slippi (the game starts on -123),
//! and --named is the frame its name gets the time from.
//! --port picks you by port (the app works it out for offline games with no connect codes).
//! --stamp ends each file name, e.g. "falco FoD 2.22 - 2026-12-18.gci".
//! --time is when the game started on your clock. Replays keep it in UTC, which TM-CE would show as is.
//! Prints one JSON object per press: {"frame":..,"file":..,"name":..} or {"frame":..,"error":..}.

use slp_parser::*;
use std::path::{Path, PathBuf};
use tm_replay::*;

/// Connect codes are null-terminated Shift JIS; the "#" in them is the full-width one (0x81 0x94).
fn connect_code(bytes: &[u8]) -> String {
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    let (mut out, mut i) = (String::new(), 0);
    while i < end {
        if bytes[i] == 0x81 && bytes.get(i + 1) == Some(&0x94) {
            out.push('#');
            i += 2;
        } else {
            if bytes[i].is_ascii() {
                out.push(bytes[i] as char);
            }
            i += 1;
        }
    }
    out
}

fn json_str(s: &str) -> String {
    let mut out = String::from("\"");
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn stage_short(stage: Stage) -> &'static str {
    match stage {
        Stage::FinalDestination => "FD",
        Stage::Battlefield => "BF",
        Stage::YoshisStory => "YS",
        Stage::DreamLandN64 => "DL",
        Stage::PokemonStadium => "PS",
        Stage::FountainOfDreams => "FoD",
        _ => "XX",
    }
}

/// The opponent's name the way John writes it in his own savestate names (lowercase shorthand).
fn opponent_name(c: Option<CharacterColour>) -> &'static str {
    use Character::*;
    match c.map(|c| c.character()) {
        Some(Fox) => "fox",
        Some(Falco) => "falco",
        Some(CaptainFalcon) => "falcon",
        Some(Sheik) => "sheik",
        Some(Zelda) => "zelda",
        Some(Peach) => "peach",
        Some(Jigglypuff) => "puff",
        Some(Marth) => "marth",
        Some(Roy) => "roy",
        Some(Samus) => "samus",
        Some(Luigi) => "luigi",
        Some(Mario) => "mario",
        Some(DrMario) => "doc",
        Some(DonkeyKong) => "dk",
        Some(Ganondorf) => "ganon",
        Some(Popo) | Some(Nana) => "ics",
        Some(Yoshi) => "yoshi",
        Some(Mewtwo) => "mewtwo",
        Some(Link) => "link",
        Some(YoungLink) => "ylink",
        Some(Pikachu) => "pika",
        Some(Pichu) => "pichu",
        Some(MrGameAndWatch) => "gnw",
        Some(Bowser) => "bowser",
        Some(Kirby) => "kirby",
        Some(Ness) => "ness",
        None => "unknown",
    }
}

/// "2026-12-18T21:40:05"
fn parse_time(s: &str) -> Option<Time> {
    let n: Vec<u16> = s.split(['-', 'T', ':']).map(|p| p.parse().ok()).collect::<Option<_>>()?;
    let [year, month, day, hour, minute, second] = n[..] else { return None };
    let in_range = (1..=12).contains(&month) && (1..=31).contains(&day) && hour < 24 && minute < 60 && second < 60;
    in_range.then(|| {
        Time::from(TimeFields {
            year,
            month: month as u8,
            day: day as u8,
            hour: hour as u8,
            minute: minute as u8,
            second: second as u8,
        })
    })
}

/// Dying this soon after the start (two seconds) means the start is worth moving.
const DEAD_AIR_WITHIN: usize = 120;
/// Never leave less than this before the press (one second).
const SHORTEST: usize = 60;

/// Dead, or coming down on or standing on the respawn platform.
fn is_gone(f: &Frame) -> bool {
    use StandardActionState::*;
    matches!(
        f.state,
        ActionState::Standard(
            DeadDown | DeadLeft | DeadRight | DeadUp | DeadUpStar | DeadUpStarIce | DeadUpFall
                | DeadUpFallHitCamera | DeadUpFallHitCameraFlat | DeadUpFallIce | DeadUpFallHitCameraIce
                | Rebirth | RebirthWait
        )
    )
}

/// If you die right after the start, start once you're off the respawn platform instead: there's
/// nothing to practice before that. `can_start` is needed because tm_replay looks backwards from a
/// frame it can't start on, which would land before the death again.
fn skip_dead_air(start: usize, press: usize, gone: impl Fn(usize) -> bool, can_start: impl Fn(usize) -> bool) -> usize {
    // Where the savestate would really start.
    let actual = (0..=start).rev().find(|&i| can_start(i)).unwrap_or(start);
    let Some(died) = (actual..press.min(start + DEAD_AIR_WITHIN + 1)).find(|&i| gone(i)) else { return start };
    (died..press)
        .find(|&i| !gone(i) && can_start(i))
        .filter(|&back| press - back >= SHORTEST)
        .unwrap_or(start)
}

/// Presses close together are about the same moment, so they make one savestate: (first press, last press).
/// It starts where the first one would have and goes on to the last, so nothing any of them had is lost.
/// "Close" is less than half a savestate from the first, which is when two would mostly be the same.
fn moments(presses: &[usize], window: usize) -> Vec<(usize, usize)> {
    let mut out: Vec<(usize, usize)> = Vec::new();
    for &press in presses {
        match out.last_mut() {
            Some((first, last)) if press - *first < window / 2 => *last = press,
            _ => out.push((press, press)),
        }
    }
    out
}

fn run() -> Result<(), String> {
    let args: Vec<String> = std::env::args().collect();
    let opt = |name: &str| args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned();
    let slp = opt("--slp").ok_or("missing --slp")?;
    let out = PathBuf::from(opt("--out").ok_or("missing --out")?);
    let port: Option<usize> = opt("--port").map(|s| s.parse().map_err(|_| "bad --port")).transpose()?;
    let code = opt("--code").map(|c| c.to_uppercase());
    if port.is_none() && code.is_none() {
        return Err("missing --port or --code".into());
    }
    let stamp = opt("--stamp");
    // TM-CE has 6 recording slots each for HMN and CPU; the recording goes into the first N.
    let slots: usize = opt("--slots").map(|s| s.parse().map_err(|_| "bad --slots")).transpose()?.unwrap_or(2);
    let window: usize = opt("--frames").map(|s| s.parse().map_err(|_| "bad --frames")).transpose()?.unwrap_or(360);
    let button = match opt("--button").as_deref().unwrap_or("dpad-down") {
        "dpad-down" => buttons_mask::D_PAD_DOWN,
        "dpad-left" => buttons_mask::D_PAD_LEFT,
        "dpad-right" => buttons_mask::D_PAD_RIGHT,
        other => return Err(format!("unknown --button {other}")),
    };

    let mut game = read_game(Path::new(&slp)).map_err(|e| format!("could not read replay: {e:?}"))?;
    if let Some(time) = opt("--time") {
        game.info.start_time = parse_time(&time).ok_or("bad --time")?;
    }
    let (lo, hi) = game.info.low_high_ports().ok_or("not a 1v1 game")?;
    let code_of = |p: usize| connect_code(&game.info.connect_codes[p]).to_uppercase();
    let is_me = |p: usize| match (port, &code) {
        (Some(want), _) => p == want,
        (None, Some(c)) => &code_of(p) == c,
        (None, None) => false,
    };
    let (me, opp, human) = if is_me(lo) {
        (lo, hi, HumanPort::HumanLowPort)
    } else if is_me(hi) {
        (hi, lo, HumanPort::HumanHighPort)
    } else {
        let who = code.clone().unwrap_or_else(|| format!("port {}", port.unwrap_or(0) + 1));
        return Err(format!("{who} is not in this game ({} vs {})", code_of(lo), code_of(hi)));
    };

    let frames = game.frames[me].as_ref().ok_or("no frames for your port")?;
    let at: Option<i64> = opt("--at").map(|s| s.parse().map_err(|_| "bad --at")).transpose()?;
    let named: Option<i64> = opt("--named").map(|s| s.parse().map_err(|_| "bad --named")).transpose()?;
    let presses: Vec<usize> = match at {
        Some(at) => vec![usize::try_from(at + 123).ok().filter(|&i| i < frames.len()).ok_or("--at is not in the game")?],
        None => (1..frames.len())
            .filter(|&i| frames[i].buttons_mask & button != 0 && frames[i - 1].buttons_mask & button == 0)
            .collect(),
    };
    if presses.is_empty() {
        return Ok(());
    }
    let everyone: Vec<_> = [&game.frames[me], &game.frames[opp], &game.follower_frames[me], &game.follower_frames[opp]]
        .into_iter()
        .flatten()
        .collect();
    let can_start = |i: usize| everyone.iter().all(|f| f.get(i).is_some_and(good_frame));
    std::fs::create_dir_all(&out).map_err(|e| format!("could not create {}: {e}", out.display()))?;

    let base = Path::new(&slp).file_stem().and_then(|s| s.to_str()).unwrap_or("game").to_string();
    let theirs = opponent_name(game.info.starting_character_colours[opp]);
    let stage = stage_short(game.info.stage);
    // The day the game was played, so savestates from different days can be told apart in the list.
    let day = match game.info.start_time.fields() {
        TimeFields { month: 0, .. } => String::new(),
        t => format!(" {:04}-{:02}-{:02}", t.year, t.month, t.day),
    };

    for (n, &(press, last)) in moments(&presses, window).iter().enumerate() {
        let start = skip_dead_air(press.saturating_sub(window), press, |i| is_gone(&frames[i]), can_start);
        let duration = last - start;
        // Shown in TM-CE's savestate list: max 31 ASCII characters.
        let secs = named.unwrap_or(press as i64 - 123).max(0) / 60;
        // TM-CE only allows letters, digits, spaces and - , . ! % ^ ( ) in names, so no colon.
        // Opponent first, like John's own names; then only facts from the replay (stage, game clock),
        // never a description of the situation.
        let moment = format!("{theirs} {stage} {}.{:02}", secs / 60, secs % 60);
        let mut name = format!("{moment}{day}");
        name.retain(valid_filename_char);
        name.truncate(31);
        match construct_tm_replay_from_slp_slots(&game, human, start, duration, &name, 0, slots) {
            Ok(bytes) => {
                // Readable in the GCI folder: the moment and the day it was made, or the
                // replay's name when no stamp is given. " (2)" etc. keeps it unique.
                let stem = match &stamp {
                    Some(st) => format!("{moment} - {st}"),
                    None => format!("{moment} - {base}-{}", n + 1),
                };
                let mut file = out.join(format!("{stem}.gci"));
                let mut copy = 2;
                while file.exists() {
                    file = out.join(format!("{stem} ({copy}).gci"));
                    copy += 1;
                }
                std::fs::write(&file, &bytes).map_err(|e| format!("could not write {}: {e}", file.display()))?;
                println!(
                    "{{\"frame\":{press},\"file\":{},\"name\":{}}}",
                    json_str(&file.to_string_lossy()),
                    json_str(&name)
                );
            }
            Err(e) => println!("{{\"frame\":{press},\"error\":{}}}", json_str(&format!("{e:?}"))),
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{moments, skip_dead_air};

    #[test]
    fn presses_close_together_are_one_moment() {
        // Three presses at the end of a stock, from a real game, and one from earlier in it.
        assert_eq!(moments(&[5545, 8237, 8253, 8374], 389), [(5545, 5545), (8237, 8374)]);
        assert_eq!(moments(&[1000, 1193, 1194], 389), [(1000, 1193), (1194, 1194)]);
        assert_eq!(moments(&[], 389), []);
    }

    /// Mashing doesn't make one that never ends: it's counted from the first.
    #[test]
    fn a_long_row_of_presses_is_more_than_one() {
        assert_eq!(moments(&[1000, 1150, 1300, 1450], 389), [(1000, 1150), (1300, 1450)]);
    }

    /// Dead or on the platform for these frames, with the press at 1000 and the start 420 before it.
    fn start_with(gone: std::ops::Range<usize>) -> usize {
        skip_dead_air(580, 1000, |i| gone.contains(&i), |i| !gone.contains(&i))
    }

    #[test]
    fn dying_early_starts_after_the_respawn() {
        assert_eq!(start_with(600..800), 800);
        assert_eq!(start_with(700..900), 900);
    }

    #[test]
    fn already_dead_at_the_start_counts_too() {
        assert_eq!(start_with(500..700), 700);
    }

    #[test]
    fn dying_later_is_part_of_the_moment() {
        assert_eq!(start_with(701..900), 580);
        assert_eq!(start_with(2000..2100), 580);
    }

    #[test]
    fn a_press_during_or_right_after_the_respawn_keeps_the_death() {
        assert_eq!(start_with(600..1100), 580);
        assert_eq!(start_with(600..941), 580);
        assert_eq!(start_with(600..940), 940);
    }

    #[test]
    fn waits_for_a_frame_it_can_start_on() {
        let start = skip_dead_air(580, 1000, |i| (600..800).contains(&i), |i| !(600..815).contains(&i));
        assert_eq!(start, 815);
    }
}

fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1);
    }
}
