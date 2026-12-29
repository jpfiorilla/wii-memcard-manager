#!/usr/bin/env python3
"""Builds electron/main/preview/outOfShield.json: how everyone jumps and double jumps, and how their upB moves off the ground.

  curl -sSL https://static.crates.io/crates/ssbm_utils/ssbm_utils-0.4.0.crate | tar xz
  pip download melee==0.49.0 --no-deps && unzip melee*.whl
  python3 scripts/build-out-of-shield.py ssbm_utils-0.4.0/src/enums/character.rs melee/framedata.csv

Jump speeds, gravity and drift are from ssbm_utils (Apache-2.0), upB is from libmelee. Both keyed by CKIND.
"""
import csv, json, re, sys
from pathlib import Path

# The order libmelee and the game count them in, by CKIND.
INTERNAL = [2, 3, 1, 24, 4, 5, 6, 17, 0, 18, 16, 8, 9, 12, 10, 15, 13, 14, 19, 7, 22, 20, 21, 26, 23, 25]
# The ones that hit right out of the ground: CKIND -> action.
UP_B = {1: 381, 3: 373, 5: 359, 6: 356, 7: 355, 8: 347, 9: 367, 16: 353, 21: 356, 22: 347, 23: 367}
FRAMES = 14

rust = Path(sys.argv[1]).read_text()
jumps = {}
air_jumps = {}
for block in re.findall(r"= Attributes \{(.*?)\n    \};", rust, re.S):
    f = dict(re.findall(r"(\w+): (-?[\d.]+)", block))
    # Everyone but Puff and Kirby has one, and four of them go up by their animation (electron/main/preview/jumps.ts).
    dj = re.findall(r"(dj_x_speed|dj_force_multiplier): DJType::Normal\(([\d.]+)\)", block)
    if len(dj) == 2 and int(f["index"]) in INTERNAL:
        air_jumps[INTERNAL.index(int(f["index"]))] = [float(v) for _, v in dj]
    if int(f["index"]) in INTERNAL:
        jumps[INTERNAL.index(int(f["index"]))] = [float(f[k]) for k in ("sh_jump_force", "fh_jump_force", "gravity", "max_fall_speed", "air_speed", "air_accel", "friction", "max_walk_speed", "air_friction")]

rows = list(csv.DictReader(open(sys.argv[2])))
up_b = {}
for ckind, action in UP_B.items():
    x = y = 0
    path = []
    for r in [r for r in rows if int(r["character"]) == INTERNAL[ckind] and int(r["action"]) == action][:FRAMES]:
        x += float(r["locomotion_x"])
        y += float(r["locomotion_y"])
        path.append([round(x, 2), round(y, 2)])
    up_b[ckind] = [action, path]
out = Path(__file__).parent.parent / "electron/main/preview/outOfShield.json"
out.write_text(json.dumps({"jumps": dict(sorted(jumps.items())), "airJumps": dict(sorted(air_jumps.items())), "upB": up_b}, separators=(",", ":")) + "\n")
print(len(jumps), "jumps,", len(up_b), "upBs")
