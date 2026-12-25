#!/usr/bin/env python3
"""Writes electron/main/preview/frameData.json from the frame data libmelee measured in the game.

  pip download melee==0.49.0 --no-deps && unzip melee-*.whl melee/framedata.csv
  python3 scripts/build-frame-data.py melee/framedata.csv

Per internal character id and action state: [length, IASA or 0, first hit frame, last hit frame, ...].
IASA is the first frame you can act. Jabs have none here: libmelee counts the window for the next jab.
"""
import csv, json, sys
from collections import defaultdict
from pathlib import Path

JABS = {44, 45}
OUT = Path(__file__).parent.parent / "electron/main/preview/frameData.json"

frames = defaultdict(dict)
with open(sys.argv[1], newline="") as f:
    for r in csv.DictReader(f):
        frames[int(r["character"]), int(r["action"])][int(r["frame"])] = r

out = defaultdict(dict)
for (character, action), by_frame in sorted(frames.items()):
    iasa = [n for n, r in by_frame.items() if r["iasa"] == "True"]
    hits = sorted(n for n, r in by_frame.items() if any(r[f"hitbox_{i}_status"] == "True" for i in range(1, 5)))
    windows = []
    for n in hits:
        if windows and n == windows[-1] + 1:
            windows[-1] = n
        else:
            windows += [n, n]
    out[character][action] = [max(by_frame), min(iasa) if iasa and action not in JABS else 0, *windows]

OUT.write_text(json.dumps({"source": "libmelee 0.49.0 (LGPL-3.0, see HITBOXES-LICENSE)", "moves": out}, separators=(",", ":")) + "\n")
print(f"{sum(map(len, out.values()))} moves, {OUT.stat().st_size} bytes")
