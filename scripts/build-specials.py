#!/usr/bin/env python3
"""Writes electron/main/preview/specials.json: every special, with its frames counted from the press.

  pip download melee==0.49.0 --no-deps && unzip melee-*.whl
  python3 scripts/build-specials.py melee

libmelee measured each action state by itself. A special is often two or three of them in a row, so the ones
that make it up are listed here, shortest way through: a charge let go of right away, a laser fired once.
How long a part takes when the next one cuts it short, when projectiles come out and when they're invulnerable
were counted in replays. What neither has is from meleeframedata.com, by way of FightCore: `given` and `shot`.
"""
import csv, json, sys
from collections import defaultdict
from pathlib import Path

CKIND = [8, 2, 0, 1, 4, 5, 6, 19, 11, 12, 14, 14, 13, 16, 17, 15, 10, 7, 9, 18, 21, 22, 20, 24, 3, 25, 23]
OUT = Path(__file__).parent.parent / "electron/main/preview/specials.json"
folder = Path(sys.argv[1])
rows = lambda name: csv.DictReader(open(folder / name, newline=""))
zero = {(int(r["character"]), int(r["action"])) for r in rows("actiondata.csv") if r["zeroindex"] == "True"}

frames = defaultdict(dict)
for r in rows("framedata.csv"):
    frames[CKIND[int(r["character"])], int(r["action"])].setdefault(
        int(r["frame"]), any(r[f"hitbox_{i}_status"] == "True" for i in range(1, 5)))
is_zero = {(CKIND[c], a) for c, a in zero}


class Part:
    """One action state. `lasts` cuts it short, `begins` is its first animation frame when that isn't 0 or 1."""
    def __init__(self, action, lasts=None, begins=None, hits=None):
        self.action, self.lasts, self.begins, self.hits = action, lasts, begins, hits


P = Part
def one(name, called, ground=None, air=None, **more):
    return dict(name=name, called=called, ground=ground, air=air, **more)

UNKNOWN = "Its frames aren't known here."
HELD = "Counts letting go right away. Holding it moves the hitboxes back by as long as it's held."
SHINE = "Can be jumped out of from frame 4. Letting go of it takes 18 more."
FALCON_SIDE = "These frames only touch them. Then the punch hits 4 frames later, and it's over after 24."
PROJECTILE = "What it throws has its own hitboxes, and they aren't known here."


# Roy's swings in the air were cut short in libmelee, and are the same as on the ground.
LASTS = {"1": 29, "2": 40, "3": 46, "4": 50}


def dancing_blade(swings):
    out = []
    for name, ground, air, hits in swings:
        lasts = LASTS[name.split(" ")[1] if " " in name else "1"] + (10 if name == "sideB 4 down" else 0)
        out.append(one(name, "Dancing Blade", [P(ground, lasts, hits=hits)], [P(air, lasts, hits=hits)],
                       **({} if name == "sideB" else {"note": "Counted from when this swing starts."})))
    return out


def sword(charge, counter_note, up):
    first, release = charge
    return [
        one("neutralB", "Shieldbreaker" if up == 5 else "Flare Blade", [P(341, first), P(343, hits=release)], [P(345, first), P(347, 33, hits=release)], note=HELD),
        *dancing_blade([("sideB", 349, 358, [(6, 8)]), ("sideB 2 up", 350, 359, None), ("sideB 2 side", 351, 360, None), ("sideB 3 up", 352, 361, None),
                        ("sideB 3 side", 353, 362, None), ("sideB 3 down", 354, 363, None), ("sideB 4 up", 355, 364, None), ("sideB 4 side", 356, 365, None), ("sideB 4 down", 357, 366, None)]),
        one("upB", "Dolphin Slash" if up == 5 else "Blazer", [P(367)], [P(368)], **({"invul": [5, 5]} if up == 5 else {})),
        one("downB", "Counter", [P(369)], [P(371)], note=counter_note),
    ]


def spacie(start, travel, laser):
    return [
        one("neutralB", "Laser", [P(341, 6), P(342, laser[0]), P(343)], [P(344, 4), P(345, laser[1]), P(346)], shot=(laser[2], laser[3]), note=PROJECTILE),
        one("sideB", "Illusion" if start == 19 else "Phantasm", [P(347, start), P(348, 4, hits=[(3, 4)]), P(349, 40, hits=[(1, 2)])], [P(350, start), P(351, 4, hits=[(3, 4)]), P(352, 40, hits=[(1, 2)])]),
        one("upB", "Firefox" if start == 19 else "Firebird", [P(353, 42), P(355, travel, hits=[(1, travel)]), P(358, 20, hits=[])], [P(354, 42), P(356, travel, hits=[(1, travel)]), P(358, 20, hits=[])]),
        one("downB", "Shine", [P(360)], [P(365)], invul=[1, 1], note=SHINE, isOpen=True),
    ]


mario = lambda shot: [
    one("neutralB", shot, [P(343)], [P(344)], shot=(14, 14), note=PROJECTILE),
    one("sideB", "Cape" if shot == "Fireball" else "Super Sheet", [P(345)], [P(346)]),
    one("upB", "Super Jump Punch", [P(347)], [P(348)], **({"invul": [3, 6]} if shot == "Fireball" else {"invul": [3, 3]})),
    one("downB", "Tornado", [P(349)], [P(350)]),
]
link = lambda arrow: [
    one("neutralB", "Bow", given=(arrow[0], []), shot=(arrow[1],), note="Counts letting go right away. " + PROJECTILE),
    one("sideB", "Boomerang", [P(350)], [P(353)], shot=(27, 27), note=PROJECTILE),
    one("upB", "Spin Attack", [P(356)], [P(357)]),
    one("downB", "Bomb", [P(358)], [P(359)], note="In hand on 16."),
]
falcon = lambda names, down: [
    one("neutralB", names[0], [P(347)], [P(348)]),
    one("sideB", names[1], [P(349)], [P(351)], isTouch=True, note=FALCON_SIDE),
    one("upB", names[2], [P(353)], [P(354)], isTouch=True, note="A grab."),
    one("downB", names[3], [P(357, 39), P(358, down, hits=[])], [P(359, 29), P(361, 29, hits=[])]),
]

SPECIALS = {
    0: falcon(["Falcon Punch", "Raptor Boost", "Falcon Dive", "Falcon Kick"], 30),
    1: [one("neutralB", "Giant Punch", [P(372)], [P(377)], note="Counted from letting go of it."), one("sideB", "Headbutt", [P(379)], [P(380)]),
        one("upB", "Spinning Kong", [P(381)], [P(382)], invul=[3, 5]), one("downB", "Hand Slap", [P(383, 13), P(384, 26), P(385, 20)])],
    2: spacie(19, 30, (10, 10, 12, 10)),
    3: [one("neutralB", "Chef", [P(353)], [P(354)]), one("sideB", "Judge", [P(355)], [P(364)]), one("upB", "Fire", [P(373)], [P(374)]), one("downB", "Oil Panic", [P(375)], [P(378)], note="It absorbs on 5-37.")],
    4: [one("neutralB", "Swallow", [P(353)], isTouch=True, note="A grab, and it goes on for as long as it's held."), one("sideB", "Hammer", given=(59, [[22, 28]])),
        one("upB", "Final Cutter", given=(0, [[23, 24]]), note="It hits again on the way down and on landing."), one("downB", "Stone", given=(78, [[30, 47]]), note="Counts coming out of it right away.")],
    5: [one("neutralB", "Fire Breath", [P(341), P(342), P(343)], [P(344), P(345), P(346)], shot=(23, 23), note=PROJECTILE), one("sideB", "Koopa Klaw", [P(347)], [P(353)]),
        one("upB", "Whirling Fortress", [P(359)], [P(360)]), one("downB", "Bowser Bomb", [P(361)], [P(362)], note="It hits on the way down and again on landing. When depends on how high he is.", isOpen=True)],
    6: link((42, 18)),
    7: [one("neutralB", "Fireball", [P(341)], [P(342)], shot=(17, 17), note=PROJECTILE),
        one("sideB", "Green Missile", [P(343, 17), P(347, 4), P(351, 40, begins=4)], [P(349, 17), P(353, 4), P(351, 40, begins=4)], note=HELD),
        one("upB", "Super Jump Punch", [P(355)], [P(356)], invul=[5, 8]), one("downB", "Cyclone", [P(357)], [P(358)])],
    8: mario("Fireball"),
    9: sword((11, [(5, 10)]), "Counters hits on 5-29.", 5),
    10: [one("neutralB", "Shadow Ball", [P(341, 17), P(345)], [P(346, 17), P(350)], shot=(17, 17), note=PROJECTILE), one("sideB", "Confusion", [P(351)], [P(352)]),
         one("upB", "Teleport", given=(32, []), note="No hitboxes."), one("downB", "Disable", [P(359)], [P(360)], shot=(15, 15), note=PROJECTILE)],
    11: [one("neutralB", "PK Flash", given=(109, [[64, 77]]), note="Counts letting go as soon as he can."), one("sideB", "PK Fire", [P(356)], [P(357)], shot=(20, 20), note=PROJECTILE),
         one("upB", "PK Thunder", given=(0, []), shot=(19,), note="How long it lasts depends. Hitting himself with it is a move of its own, with hitboxes 1-35."),
         one("downB", "PSI Magnet", given=(59, []), note="No hitboxes. It absorbs from 10, and this counts letting go right away.")],
    12: [one("neutralB", "Toad", [P(365)], [P(367)], note="Counters hits on 10-30."), one("sideB", "Peach Bomber", given=(46, [[21, 31]]), note="On the ground. In the air it hits 31-41 and lasts 56."),
         one("upB", "Parasol", [P(361)], [P(363)], invul=[3, 3]), one("downB", "Turnip", [P(352)], note="In hand from the first frame.")],
    13: [one("neutralB", "Thunder Jolt", given=(57, []), shot=(18,), note=PROJECTILE), one("sideB", "Skull Bash", [P(350)], note="Counted from letting go of it."),
         one("upB", "Quick Attack", [P(353), P(354)], [P(356), P(357)], isOpen=True), one("downB", "Thunder", given=(109, []), shot=(20,), note="It hits around him when it reaches him, on 40 if he stands still.")],
    14: [one("neutralB", "Ice Shot", [P(341)], [P(342)], shot=(17, 17), note=PROJECTILE), one("sideB", "Squall Hammer", [P(344)], [P(346)], note="With Nana. When Popo hits alone isn't measured."),
         one("upB", "Belay", given=(89, [[17, 59]])), one("downB", "Blizzard", [P(357)], [P(358)], shot=(16, 16), note=PROJECTILE)],
    15: [one("neutralB", "Rollout", [], note=UNKNOWN), one("sideB", "Pound", [P(363)], [P(364)]), one("upB", "Sing", [P(365)], [P(366)]),
         one("downB", "Rest", [P(371)], invul=[1, 26])],
    16: [one("neutralB", "Charge Shot", [P(343, 13), P(346)], [P(347, 13), P(348)], shot=(15, 15), note=PROJECTILE), one("sideB", "Missile", [P(350)], [P(352)], note="Not a smash missile or a homing one: which this is isn't known. " + PROJECTILE),
         one("upB", "Screw Attack", [P(353)], [P(354)], invul=[1, 3]), one("downB", "Bomb", [P(355)], [P(356)], shot=(10, 10), note=PROJECTILE)],
    17: [one("neutralB", "Egg Lay", [P(346)], [P(351)], isTouch=True, note="A grab."), one("sideB", "Egg Roll", [], note=UNKNOWN), one("upB", "Egg Throw", [P(364)], [P(365)], shot=(18, 18), note=PROJECTILE),
         one("downB", "Yoshi Bomb", [P(366)], [P(368)], note="It keeps hitting until he lands, and the stars hit after that.", isOpen=True)],
    18: [one("neutralB", "Naryu's Love", [P(341)], [P(342)]), one("sideB", "Din's Fire", [P(343), P(344), P(345)], [P(346), P(347), P(348)], note="The soonest it can go off is 60. " + PROJECTILE),
         one("upB", "Farore's Wind", [P(349)], [P(352)], isOpen=True, note="It hits again where she comes out. When isn't measured."), one("downB", "Transform", [P(355)], [], invul=[34, 43], isOpen=True, note="Sheik is there on 44.")],
    19: [one("neutralB", "Needles", [P(341, 7), P(344, 40)], [P(345, 7), P(348, 40)], shot=(11, 11), note="Thrown right away. " + PROJECTILE), one("sideB", "Chain", [P(349)], [P(352)], isOpen=True, note="It stays out for as long as it's held."),
         one("upB", "Vanish", [P(355, 35), P(356, 20), P(357, 39)], [P(358, 35), P(359, 20), P(360, 39)], invul=[18, 55], note="The explosion on 36 has hitboxes of its own, which aren't known here."), one("downB", "Transform", [P(361)], [P(363, 36, hits=[])], invul=[27, 36], isOpen=True, note="Zelda is there on 37.")],
    20: spacie(15, 22, (24, 16, 23, 13)),
    21: link((38, 14)),
    22: mario("Pills"),
    23: sword((11, [(5, 10)]), "Counters hits on 8-20.", 9),
    24: [one("neutralB", "Thunder Jolt", [P(341)], [P(342)], shot=(18, 18), note=PROJECTILE), one("sideB", "Skull Bash", [P(350)], note="Counted from letting go of it."),
         one("upB", "Agility", [P(353)], [P(356)], isOpen=True, note="No hitboxes."), one("downB", "Thunder", given=(109, []), shot=(20,), note="It hits around him when it reaches him, on 40 if he stands still.")],
    25: falcon(["Warlock Punch", "Gerudo Dragon", "Dark Dive", "Wizard's Foot"], 38),
}


def build(ckind, parts):
    """[actions, [frames before it, first animation frame]], length and hits, from the press."""
    seq, hits, before = [], [], 0
    for p in parts:
        data = frames.get((ckind, p.action), {})
        begins = p.begins if p.begins is not None else 0 if (ckind, p.action) in is_zero else 1
        # Counting from 0, the frames libmelee lists are one earlier than the count.
        shift = before + 1 - begins
        lasts = p.lasts or (max(data) if data else None)
        if lasts is None:
            sys.exit(f"No length for {ckind} {p.action}")
        own = [(a, b) for a, b in p.hits] if p.hits is not None else None
        if own is not None:
            hits += [n + before for a, b in own for n in range(a, b + 1)]
        else:
            hits += [n + shift for n, is_out in data.items() if is_out and n + shift <= before + lasts]
        seq.append([p.action, before, begins])
        before += lasts
    windows = []
    for n in sorted(set(hits)):
        if windows and n == windows[-1][1] + 1:
            windows[-1][1] = n
        else:
            windows.append([n, n])
    return dict(parts=seq, length=before, hits=windows)


out = {}
for ckind, moves in SPECIALS.items():
    out[ckind] = []
    for m in moves:
        base = {k: m[k] for k in ("name", "called")}
        rest = {k: m[k] for k in ("invul", "note", "isOpen", "isTouch") if k in m}
        shot = m.get("shot")
        for i, (where, parts) in enumerate((("ground", m["ground"]), ("air", m["air"]))):
            if parts:
                out[ckind].append({**base, "where": where, **build(ckind, parts), **({"shot": shot[i]} if shot else {}), **rest})
        if not m["ground"] and not m["air"]:
            length, hits = m.get("given", (0, []))
            out[ckind].append({**base, "length": length, "parts": [], "hits": hits, **({"shot": shot[0]} if shot else {}), **rest})
OUT.write_text(json.dumps({"source": "libmelee 0.49.0 (LGPL-3.0, see HITBOXES-LICENSE), and replays", "specials": out}, separators=(",", ":")) + "\n")
print(f"{sum(map(len, out.values()))} specials, {OUT.stat().st_size} bytes")
