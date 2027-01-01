"""Pit XP is tied to the XP a level costs, so the climb is about the same length for every rarity."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from slime_gacha import config
from tests.test_delves import rich, party, members


class TestPitEconomy(unittest.TestCase):
    def _run(self, rarity, level, depth=3, seed=131):
        g = rich(seed)
        pid = party(g, rarity=rarity, strong=False)
        for s in members(g, pid):
            s.stage = 1 if level <= 30 else 2
            s.level = level
            s.hp = s.max_hp
        rep = g.grind(pid, depth, 1).runs[0]
        return g, pid, rep

    def test_a_won_run_pays_the_xp_need_over_the_runs_per_level(self):
        for rarity, level in (("common", 25), ("rare", 20), ("legendary", 15)):
            g, pid, rep = self._run(rarity, level)
            if not rep.victory:
                self.skipTest(f"{rarity} party lost the sample fight")
            mem = members(g, pid)
            need = sum(config.xp_to_next(level, s.rarity) for s in mem) / len(mem)
            runs = config.PIT_RUNS_PER_LEVEL * (1 + config.PIT_RARITY_RUNS * config.RARITIES.index(rarity))
            self.assertAlmostEqual(rep.xp, need / runs, delta=need / runs * 0.03 + 2, msg=rarity)

    def test_rarer_slimes_need_proportionally_more_runs_per_level(self):
        need = config.xp_to_next(40)
        runs = [need * (2 ** i) / config.pit_xp_per_run(need * (2 ** i), i, 3) for i in range(5)]
        self.assertEqual([round(r / runs[0], 2) for r in runs], [1.0, 1.5, 2.0, 2.5, 3.0])

    def test_deeper_pits_pay_more(self):
        need = 1000
        pays = [config.pit_xp_per_run(need, 0, d) for d in range(1, 6)]
        self.assertEqual(pays, sorted(pays))
        self.assertLess(pays[0], pays[2])
        self.assertGreater(pays[4], pays[2])

    def test_the_climb_to_floor_50_is_a_matter_of_days_not_months(self):
        import sys as _s
        _s.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
        import playtest as pt
        for rarity, level in (("common", 63), ("rare", 40), ("legendary", 22)):
            hours = pt.real_hours(pt.pit_runs_to(1, level, rarity))
            self.assertLess(hours, 200, (rarity, hours))             # at the x3 dungeon rate


if __name__ == "__main__":
    unittest.main()


class TestRarityXpFactor(unittest.TestCase):
    def test_the_factor_is_the_level_cost_over_the_extra_fights_like_the_pit(self):
        from slime_gacha import config
        f = [config.rarity_xp_factor(r) for r in config.RARITIES]
        self.assertEqual(f[0], 1.0)
        self.assertEqual(f, sorted(f))                                  # rarer slimes always earn more
        self.assertAlmostEqual(f[4], 16 / 3)
        self.assertAlmostEqual(f[2], 4 / 2)

    def test_descent_xp_scales_with_rarity_but_not_with_stars(self):
        from tests.test_delves import rich, party, members

        def xp(rarity, stars):
            g = rich(81)
            pid = party(g, strong=False, stars=stars, rarity=rarity, name="X")
            for s in members(g, pid):
                s.stage, s.level = 2, 20
                s.hp = s.max_hp
                s.xp = s.total_xp = 0
            g.rng.random = lambda: 0.99
            g.enter_dungeon(pid)
            g.delve_next(pid)
            return sum(s.total_xp for s in members(g, pid))
        common, rare, legendary = xp("common", 2), xp("rare", 2), xp("legendary", 2)
        self.assertGreater(rare, common)
        self.assertGreater(legendary, rare)
        self.assertEqual(xp("common", 1), xp("common", 5))


class TestGearedPlaytest(unittest.TestCase):
    """tools/playtest.py --geared (roadmap task 1): the kit is legal and makes the party stronger."""

    def setUp(self):
        import sys as _s
        _s.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
        import playtest
        self.pt = playtest

    def test_the_kit_is_what_a_player_can_have(self):
        import random
        from slime_gacha import attributes, config, dungeon, elements, equipment, items
        from slime_gacha.gacha import GachaSystem
        from slime_gacha.resources import ResourceManager
        pt = self.pt
        g = GachaSystem(ResourceManager(), random.Random(1))
        for floor, rarity, level in ((8, "common", 12), (40, "rare", 45), (100, "legendary", 100)):
            party = pt.make_party(g, rarity, level)
            bare = [dict(s.max_stats()) for s in party]
            el = pt.equip(party, floor, dungeon.floor_info(pt.SEED, floor, len(party)))
            tier, rar, stars, grade = pt.kit_for(floor)
            for s, b in zip(party, bare):
                self.assertTrue(all(equipment.GEAR.get(k).tier <= tier for k in s.gear.values()))
                for it in s.items.values():
                    self.assertEqual((it.rarity, it.stars, it.level), (rar, stars, 10))
                    self.assertIsNone(items.can_wield(s, it), (s.archetype, it.label()))
                    self.assertTrue(all(m.get("element", el) == el for m in it.mods))
                self.assertLessEqual(len(s.buffs), attributes.potion_slots(s))
                self.assertTrue(all(bf["grade"] == grade for bf in s.buffs))
                if elements.can_master(s):
                    self.assertEqual(s.attuned, [el])
                    self.assertLessEqual(elements.basic_level(s, el), elements.mastery_cap(s))
                for k in ("hp", "defense"):
                    self.assertGreater(s.max_stats()[k], b[k])
            if rarity == "legendary":
                self.assertTrue(all(s.ego_ascended for s in party))           # ego relics: level 150 is open
        self.assertEqual(pt.kit_for(1), pt.KIT[0][1:])
        self.assertEqual(pt.kit_for(config.EGO_LEVEL_CAP and 100), pt.KIT[-1][1:])

    def test_the_kit_lowers_the_level_a_floor_needs(self):
        pt = self.pt
        from slime_gacha import config
        intel = 1 + config.INTEL_POWER_BONUS
        try:
            pt.GEARED = False
            bare = pt.min_level(30, "rare", 4, intel)
            pt.GEARED = True
            geared = pt.min_level(30, "rare", 4, intel)
        finally:
            pt.GEARED = False
        self.assertIsNotNone(geared)
        self.assertLess(geared, bare)
