"""
Turns libmelee's measured frame data into electron/main/preview/hitboxes.json.
  pip download melee==0.49.0 --no-deps && unzip melee-0.49.0-py3-none-any.whl
  python3 scripts/build-hitboxes.py melee > electron/main/preview/hitboxes.json
Shape: character (CKIND) -> action state -> [first animation frame, [x, y, radius, ...] per frame],
in game units from the character's feet, facing right.
"""
import csv, json, os, sys

CKIND = [8, 2, 0, 1, 4, 5, 6, 19, 11, 12, 14, 14, 13, 16, 17, 15, 10, 7, 9, 18, 21, 22, 20, 24, 3, 25, 23]
folder = sys.argv[1]
rows = lambda name: csv.DictReader(open(os.path.join(folder, name)))
zero = {(r["character"], r["action"]) for r in rows("actiondata.csv") if r["zeroindex"] == "True"}

moves = {}
for r in rows("framedata.csv"):
    boxes = [
        round(float(r[f"hitbox_{i}_{k}"]), 1)
        for i in range(1, 5)
        if r[f"hitbox_{i}_status"] == "True" and float(r[f"hitbox_{i}_size"]) > 0
        for k in ("x", "y", "size")
    ]
    if not boxes or int(r["character"]) == 11:  # Nana has Popo's moves
        continue
    frame = int(r["frame"]) - ((r["character"], r["action"]) in zero)
    moves.setdefault(CKIND[int(r["character"])], {}).setdefault(int(r["action"]), {})[frame] = boxes

out = {}
for ckind, actions in sorted(moves.items()):
    out[ckind] = {}
    for action, frames in sorted(actions.items()):
        first, last = min(frames), max(frames)
        out[ckind][action] = [first, [frames.get(f, []) for f in range(first, last + 1)]]
json.dump(out, sys.stdout, separators=(",", ":"))
