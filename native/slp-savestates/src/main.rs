//! slp-savestates: for every time you pressed the clip button (D-pad down by default) in a Slippi
//! replay, writes a Training Mode CE savestate (.gci) of the seconds leading up to the press, with
//! you as the human and your opponent as the CPU replaying their inputs. Same approach as Melee
//! Improover, built on Aitch's tm_replay library.
//!
//! Usage: slp-savestates --slp <replay.slp> --out <folder> --code <CONNECT#123>
//!                       [--frames 360] [--slots 2] [--button dpad-down|dpad-left|dpad-right]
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

fn run() -> Result<(), String> {
    let args: Vec<String> = std::env::args().collect();
    let opt = |name: &str| args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned();
    let slp = opt("--slp").ok_or("missing --slp")?;
    let out = PathBuf::from(opt("--out").ok_or("missing --out")?);
    let code = opt("--code").ok_or("missing --code")?.to_uppercase();
    // TM-CE has 6 recording slots each for HMN and CPU; the recording goes into the first N.
    let slots: usize = opt("--slots").map(|s| s.parse().map_err(|_| "bad --slots")).transpose()?.unwrap_or(2);
    let window: usize = opt("--frames").map(|s| s.parse().map_err(|_| "bad --frames")).transpose()?.unwrap_or(360);
    let button = match opt("--button").as_deref().unwrap_or("dpad-down") {
        "dpad-down" => buttons_mask::D_PAD_DOWN,
        "dpad-left" => buttons_mask::D_PAD_LEFT,
        "dpad-right" => buttons_mask::D_PAD_RIGHT,
        other => return Err(format!("unknown --button {other}")),
    };

    let game = read_game(Path::new(&slp)).map_err(|e| format!("could not read replay: {e:?}"))?;
    let (lo, hi) = game.info.low_high_ports().ok_or("not a 1v1 game")?;
    let code_of = |p: usize| connect_code(&game.info.connect_codes[p]).to_uppercase();
    let (me, opp, human) = if code_of(lo) == code {
        (lo, hi, HumanPort::HumanLowPort)
    } else if code_of(hi) == code {
        (hi, lo, HumanPort::HumanHighPort)
    } else {
        return Err(format!("{code} is not in this game ({} vs {})", code_of(lo), code_of(hi)));
    };

    let frames = game.frames[me].as_ref().ok_or("no frames for your port")?;
    let presses: Vec<usize> = (1..frames.len())
        .filter(|&i| frames[i].buttons_mask & button != 0 && frames[i - 1].buttons_mask & button == 0)
        .collect();
    if presses.is_empty() {
        return Ok(());
    }
    std::fs::create_dir_all(&out).map_err(|e| format!("could not create {}: {e}", out.display()))?;

    let base = Path::new(&slp).file_stem().and_then(|s| s.to_str()).unwrap_or("game").to_string();
    let theirs = opponent_name(game.info.starting_character_colours[opp]);
    let stage = stage_short(game.info.stage);

    for (n, &press) in presses.iter().enumerate() {
        let start = press.saturating_sub(window);
        let duration = press - start;
        // Shown in TM-CE's savestate list: max 31 ASCII characters.
        let secs = press.saturating_sub(123) / 60;
        // TM-CE only allows letters, digits, spaces and - , . ! % ^ ( ) in names, so no colon.
        // Opponent first, like John's own names; then only facts from the replay (stage, game clock),
        // never a description of the situation.
        let mut name = format!("{theirs} {stage} {}.{:02}", secs / 60, secs % 60);
        name.retain(valid_filename_char);
        name.truncate(31);
        match construct_tm_replay_from_slp_slots(&game, human, start, duration, &name, 0, slots) {
            Ok(bytes) => {
                // Readable in the GCI folder; the game file name keeps it unique.
                let file = out.join(format!("{name} - {base}-{}.gci", n + 1));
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

fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1);
    }
}
