#!/usr/bin/env python3
"""Floor playtest harness: how strong must a party be for each floor of the Hollow Descent, and how long does
that take to reach? Simulates seeded fights and prints a markdown report. By default the party is bare (no gear,
relics, elements or potions: the conservative case); --geared gives every slime the kit a well-prepared player has
at that depth (see KIT below) and compares the two.

    python3 tools/playtest.py                 # default report to stdout
    python3 tools/playtest.py --geared --rarity rare --step 10   # bare vs geared, every 10th floor and the bosses
    python3 tools/playtest.py --rarity rare --trials 30 --out /tmp/playtest.md   # then update docs/ROADMAP.md § 6
    python3 tools/playtest.py --smoothness    # regression check: fails if some floors wall their neighbours
"""
import argparse
import os
import random
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from slime_gacha import attributes, config, dungeon, elements, equipment, items, places, potions
from slime_gacha.battle import BattleSystem
from slime_gacha.gacha import GachaSystem
from slime_gacha.growth import add_xp
from slime_gacha.resources import ResourceManager
from slime_gacha.slime import Slime

CLASSES = ("barbarian", "ranger", "mage", "medic", "rogue")      # a balanced party of five
SEED = 7


def stars_for(rarity: str, level: int) -> int:
    lv = config.STAR_LEVELS[rarity]
    return 1 + sum(1 for t in lv if level >= t)


def make_party(gacha, rarity: str, level: int, stars=None):
    party = []
    for cls in CLASSES:
        s = gacha.make_slime(rarity, cls, stars=stars or stars_for(rarity, level))
        s.stage = 0 if level <= config.LEVEL_CAPS[0] else 1 if level <= config.LEVEL_CAPS[1] else 2
        s.level = level
        s.class_prof = 100.0
        s.hp = s.max_hp
        party.append(s)
    return party


# ---- the kit of a well-prepared player at a given depth (--geared) ------------------------------------------------
# Depth bands: the Armory tier the player can buy (or merge / find), the relics they have levelled, the potion grade
# their lab brews. Deliberately "good but not perfect": relics at level 10 of their stars, one element, no sets chased.
KIT = [  # (deepest floor, armory tier, relic rarity, relic stars, potion grade)
    (10, 1, "common", 1, 1),
    (20, 2, "uncommon", 2, 2),
    (35, 3, "rare", 3, 3),
    (50, 3, "rare", 4, 3),
    (65, 4, "epic", 4, 4),
    (85, 4, "epic", 5, 4),
    (100, 5, "legendary", 5, 5),
]
MAG_CLASSES = ("mage", "medic", "necromancer", "alchemist", "druid", "bard")
POTION_PLAN = dict(atk=("might", "fury", "bulwark", "renewal", "gale", "vigor"),
                   mag=("arcane", "bulwark", "renewal", "vigor", "gale", "ironhide"))
SPELL_FOR = dict(fire="ember", water="water_jet", earth="rock_toss", wind="gust")


EGO_FROM = 85        # below this floor a legendary 5-star party wears ego relics, which lets it grow to level 150


def level_cap(rarity: str, floor: int) -> int:
    """The highest level the party can have: 150 only for a geared legendary party deep enough to wear ego relics."""
    return config.EGO_LEVEL_CAP if GEARED and rarity == "legendary" and floor > EGO_FROM else 100


def kit_for(floor: int):
    return next(k for k in KIT if floor <= k[0])[1:]


def floor_element(info) -> str:
    """The basic element that hurts this floor's enemies most on average (what scouting tells the player)."""
    foes = [BattleSystem.from_enemy(e) for e in info.enemies]
    return max(elements.BASICS, key=lambda el: sum(elements.matchup(el, c.element, getattr(c, "weak", ()), getattr(c, "resists", ()))
                                                  for c in foes))


def best_gear(slot: str, tier: int, main: str) -> str:
    """The Armory piece of that slot and tier (or lower) that suits the class best: its main stat first, then the rest."""
    def score(g):
        st = g.stats
        return (st.get(main, 0) * 3 + st.get("defense", 0) * 2 + st.get("spd", 0) + st.get("hp", 0) * 0.3
                + (st.get("atk", 0) + st.get("mag", 0)) * 0.5, g.tier)
    pool = [g for g in equipment.GEAR.all() if g.slot == slot and g.tier <= tier]
    return max(pool, key=score).key


def equip(party, floor: int, info, uid0: int = 1) -> str:
    """Gear, relics, an element and potions for every slime; returns the floor's element."""
    tier, rarity, stars, grade = kit_for(floor)
    ego = floor > EGO_FROM
    el = floor_element(info)
    rng = random.Random(floor * 7919 + uid0)
    for i, s in enumerate(party):
        main = "mag" if s.archetype in MAG_CLASSES else "atk"
        s.gear = {slot: best_gear(slot, tier, main) for slot in equipment.SLOTS}
        s.items = {}
        for slot in items.SLOTS:
            fits = [b for b in items.BASES.all() if b.slot == slot and s.archetype in b.fits] or \
                   [b for b in items.BASES.all() if b.slot == slot]
            it = items.Item(uid0 + i * 3 + len(s.items), fits[0].key, rarity, stars, level=10)
            for _ in range(config.RARITIES.index(rarity)):
                it.mods.append(items.roll_mod(rng, it.mods))
            for m in it.mods:
                if m["kind"] == "elem_dmg":
                    m["element"] = el                    # the player picks relics that hit the floor's weakness
            if ego and s.rarity == "legendary" and s.stars == config.MAX_STARS:
                it.ego = dict(name="a fallen champion", level=100, archetype=s.archetype)   # fused with a level-100 legendary
            s.items[slot] = it
        if elements.can_master(s):                       # attuned, mastered to its cap, with one spell of that element
            s.attuned = [el]
            s.mastery_xp = {el: config.MASTERY_XP[min(len(config.MASTERY_XP), elements.mastery_cap(s)) - 1]}
            s.spells = [SPELL_FOR[el]]
        s.buffs = [dict(kind=k, grade=grade, bonus=potions.bonus(grade), hours=potions.hours(grade))
                   for k in POTION_PLAN[main][:attributes.potion_slots(s)]] if POTIONS else []
    return el


GEARED = False
POTIONS = True       # geared_report also measures the kit without potions


def fight(floor: int, party, intel: float, rng_seed: int) -> bool:
    info = dungeon.floor_info(SEED, floor, len(party))
    if GEARED:
        equip(party, floor, info)
    for s in party:
        s.hp = s.max_hp
        s.stamina_frac = 1.0
        s.mana_frac = 1.0
    bs = BattleSystem(random.Random(rng_seed), ResourceManager())
    rep = bs.run(party, info.enemies, permadeath=True, synergy=intel, terrain=info.terrain)
    return rep.victory


def win_rate(floor, rarity, level, trials, intel):
    g = GachaSystem(ResourceManager(), random.Random(level * 1000 + floor))
    wins = 0
    for t in range(trials):
        party = make_party(g, rarity, level)
        wins += fight(floor, party, intel, t + 1)
    return wins / trials


def min_level(floor, rarity, trials, intel, target=0.7, cap=None):
    cap = cap or level_cap(rarity, floor)
    lo, hi = 1, cap
    if win_rate(floor, rarity, hi, trials, intel) < target:
        return None
    while lo < hi:                                   # win rate rises with level, so bisect
        mid = (lo + hi) // 2
        if win_rate(floor, rarity, mid, trials, intel) >= target:
            hi = mid
        else:
            lo = mid + 1
    return lo


def smoothness(rarity: str = "common", seeds=range(1, 7), trials: int = 6):
    """How lumpy is the climb? For every floor, compare its required level with the median of its six neighbours.
    Returns (mean |log ratio|, 90th percentile, worst [(dev, seed, floor, level, neighbours)])."""
    import math
    devs, worst = [], []
    global SEED
    keep = SEED
    try:
        for seed in seeds:
            SEED = seed
            lv = {f: (min_level(f, rarity, trials, 1.0) or 100) for f in range(1, dungeon.MAX_FLOOR + 1)}
            for f in range(4, dungeon.MAX_FLOOR - 2):
                nb = sorted(lv[g] for g in range(f - 3, f + 4) if g != f)
                ref = nb[len(nb) // 2]
                d = abs(math.log(lv[f] / ref))
                devs.append(d)
                worst.append((d, seed, f, lv[f], ref))
    finally:
        SEED = keep
    worst.sort(reverse=True)
    return statistics.mean(devs), sorted(devs)[int(0.9 * len(devs))], worst[:5]


def pit_runs_to(level_from: int, level_to: int, rarity: str, depth: int = 3) -> float:
    """Pit runs a party of that rarity needs to climb levels, from the real reward rule (config.pit_xp_per_run)."""
    idx = config.RARITIES.index(rarity)
    total = 0.0
    for lv in range(level_from, level_to):
        need = config.xp_to_next(lv, rarity)
        total += need / config.pit_xp_per_run(need, idx, depth)
    return total


def real_hours(runs: float) -> float:
    """Real hours (live time at 1x) for that many Pit runs: each run is GRIND_TICKS hours inside, and time inside the Pit runs
    places.dilation("grind") times faster than the lobby clock."""
    return runs * config.GRIND_TICKS / places.dilation("grind")


def geared_report(a):
    """Bare vs the KIT, both scouted: the minimum level per floor, and how many levels the kit is worth."""
    global GEARED, POTIONS
    intel = 1 + config.INTEL_POWER_BONUS
    lines = [f"# Geared playtest ({a.rarity} party of {', '.join(CLASSES)}; scouted)", "",
             f"Minimum party level with a >= 70% chance to win ({a.trials} seeded fights per level tested). *Bare*: no gear, relics, "
             "elements or potions. *Geared*: the kit of a well-prepared player at that depth (Armory tier, relics at level 10 of "
             "their stars with an elemental mod on the floor's weakness, attunement and one spell of that element at the mastery "
             "cap, potions of the lab's grade in every slot); see `KIT` in `tools/playtest.py`.", "",
             "| Floor | Boss | Kit (armory tier / relics / potion grade) | Element | Bare | Geared, no potions | Geared | Levels saved |",
             "|---|---|---|---|---|---|---|---|"]
    rows = []
    for f in range(1, dungeon.MAX_FLOOR + 1):
        boss = dungeon.is_boss_floor(f)
        if not (boss or f % a.step == 0 or f == 1):
            continue
        GEARED = False
        bare = min_level(f, a.rarity, a.trials, intel)
        GEARED, POTIONS = True, False
        nopot = min_level(f, a.rarity, a.trials, intel)
        POTIONS = True
        geared = min_level(f, a.rarity, a.trials, intel)
        GEARED = False
        tier, rar, st, grade = kit_for(f)
        el = floor_element(dungeon.floor_info(SEED, f, len(CLASSES)))
        saved = (bare - geared) if bare and geared else None
        rows.append((f, bare, geared, nopot))
        GEARED = True
        cap_g = level_cap(a.rarity, f)
        GEARED = False
        cell = lambda v, cap: v if v else f">{cap}"
        lines.append(f"| {f} | {'BOSS' if boss else ''} | T{tier} / {rar} {st}★{' ego' if a.rarity == 'legendary' and f > EGO_FROM else ''} / G{grade} | {el} | "
                     f"{cell(bare, 100)} | {cell(nopot, cap_g)} | {cell(geared, cap_g)} | {saved if saved is not None else ('-' if not geared else f'≥{101 - geared}')} |")
        print(lines[-1], file=sys.stderr)
    lines += ["", "## Reading it", ""]
    for f, bare, geared, nopot in rows:
        if f in (50, dungeon.MAX_FLOOR):
            lines.append(f"- Floor {f}: level {bare or '>100'} bare, {nopot or '>cap'} geared without potions, {geared or '>cap'} geared.")
    walls = [f for f, _, g, _ in rows if g is None]
    lines.append("- Floors not winnable geared even at the level cap (100; 150 for a legendary party in ego relics below floor "
                 f"{EGO_FROM}): " + (", ".join(map(str, walls)) or "none") + ".")
    text = "\n".join(lines) + "\n"
    if a.out:
        with open(a.out, "w", encoding="utf-8") as fh:
            fh.write(text)
    else:
        print(text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rarity", default="common", choices=config.RARITIES)
    ap.add_argument("--trials", type=int, default=16)
    ap.add_argument("--out", default="")
    ap.add_argument("--step", type=int, default=1, help="report every Nth floor (bosses always)")
    ap.add_argument("--smoothness", action="store_true", help="check how lumpy the climb is (exit 1 if it is too lumpy)")
    ap.add_argument("--geared", action="store_true", help="compare a bare party with the well-prepared kit (KIT), both scouted")
    a = ap.parse_args()
    if a.geared:
        return geared_report(a)
    if a.smoothness:
        mean, p90, worst = smoothness(a.rarity, trials=a.trials)
        print(f"mean deviation from neighbours {mean:.3f}, 90th percentile {p90:.3f} (limits 0.22 / 0.45)")
        for d, s, f, l, r in worst:
            print(f"  seed {s} floor {f}: level {l} vs neighbours' {r}")
        sys.exit(0 if mean <= 0.22 and p90 <= 0.45 else 1)
    lines = [f"# Floor playtest ({a.rarity} party of {', '.join(CLASSES)}; no gear, relics or potions)", "",
             f"Minimum party level with a >= 70% chance to win each floor ({a.trials} seeded fights per level tested; "
             f"stars follow the {a.rarity} star-level table). Pit runs = Gloop Pit depth-3 runs "
             f"({config.GRIND_TICKS} game hours each) to reach that level from level 1; real hours assume the Pit's x{places.dilation('grind'):g} dungeon time at live speed 1x.", "",
             "| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |",
             "|---|---|---|---|---|---|"]
    rows = []
    for f in range(1, dungeon.MAX_FLOOR + 1):
        boss = dungeon.is_boss_floor(f)
        if not (boss or f % a.step == 0 or f == 1):
            continue
        blind = min_level(f, a.rarity, a.trials, 1.0)
        scouted = min_level(f, a.rarity, a.trials, 1 + config.INTEL_POWER_BONUS)
        runs = pit_runs_to(1, blind, a.rarity) if blind else None
        rows.append((f, boss, blind, scouted, runs))
        lines.append(f"| {f} | {'BOSS' if boss else ''} | {blind if blind else '>100'} | {scouted if scouted else '>100'} | "
                     f"{int(runs) if runs else '-'} | {int(real_hours(runs)) if runs else '-'} |")
        print(lines[-1], file=sys.stderr)
    lv = [r[2] for r in rows if r[2]]
    lines += ["", "## Reading it", ""]
    jumps = [(rows[i][0], rows[i][2] - rows[i - 1][2]) for i in range(1, len(rows)) if rows[i][2] and rows[i - 1][2]
             and rows[i][2] - rows[i - 1][2] >= 12]
    for f, _, blind, scouted, _ in rows:
        if f in (50, dungeon.MAX_FLOOR):
            lines.append(f"- Floor {f} needs level {blind or '>100'} unscouted ({scouted or '>100'} scouted).")
    lines.append("- Floors whose requirement jumps by 12+ levels over the previous row: "
                 + (", ".join(f"{f} (+{j})" for f, j in jumps) or "none") + ".")
    unwinnable = [r[0] for r in rows if r[2] is None]
    lines.append("- Floors not winnable even at level 100: " + (", ".join(map(str, unwinnable)) or "none") + ".")
    text = "\n".join(lines) + "\n"
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            f.write(text)
    else:
        print(text)


if __name__ == "__main__":
    main()
