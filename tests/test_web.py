"""The JSON command API used by the browser (webapi.py) and the local server (serve.py)."""
import json
import os
import sys
import threading
import unittest
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from slime_gacha.webapi import HANDLERS, Session, snapshot


def session(seed=8, pulls=10, gel=500):
    s = Session()
    assert s.call("new_game", {"seed": seed})["ok"]
    s.game.wallet.add("white_gel", gel)
    s.game.wallet.add("food", 300)
    s.game.wallet.add("essence", 300)
    s.game.needs.auto_care = False
    s.game.forage = False
    if pulls:
        assert s.call("pull", {"n": pulls, "pay": "white_gel"})["ok"]
    return s


class TestEnvelope(unittest.TestCase):
    def test_needs_a_game_first(self):
        r = Session().call("state")
        self.assertFalse(r["ok"])
        self.assertIn("No game", r["error"])

    def test_new_game_and_state_are_json_serialisable(self):
        s = Session()
        r = s.call("new_game", {"seed": 1, "party_size": 10})
        self.assertTrue(r["ok"])
        self.assertEqual(r["state"]["party_size"], 10)
        json.dumps(r)                                  # the whole envelope must serialise
        s.call("pull", {"n": 1, "pay": "free"})
        json.dumps(s.call("state"))

    def test_bad_party_size_is_an_error_not_a_crash(self):
        r = Session().call("new_game", {"party_size": 7})
        self.assertFalse(r["ok"])
        self.assertIn("multiple of 5", r["error"])

    def test_domain_errors_become_ok_false(self):
        s = session(pulls=0)
        r = s.call("pull", {"n": 1, "pay": "free"})
        self.assertTrue(r["ok"])
        r = s.call("pull", {"n": 1, "pay": "free"})
        self.assertFalse(r["ok"])
        self.assertIn("free pull", r["error"])
        self.assertIsNotNone(r["state"])               # UI can still render
        self.assertFalse(s.call("feed", {"id": 999})["ok"])
        self.assertFalse(s.call("hunt", {"id": 1, "zone": "mars"})["ok"])
        self.assertFalse(s.call("nope")["ok"])
        self.assertFalse(s.call("feed", {})["ok"])

    def test_call_json_roundtrip(self):
        s = session(pulls=1)
        out = json.loads(s.call_json("state", "{}"))
        self.assertTrue(out["ok"])
        out = json.loads(s.call_json("feed", json.dumps({"id": s.game.slimes()[0].id})))
        self.assertTrue(out["ok"])


class TestSaveLoad(unittest.TestCase):
    def test_save_in_response_reloads_into_a_fresh_session(self):
        s = session()
        sid = s.game.slimes()[0].id
        s.call("party_create", {"name": "A"})
        s.call("party_fill", {"pid": 1})
        s.call("wait", {"hours": 5})
        res = s.call("wait", {"hours": 1})
        save = json.loads(json.dumps(res["save"]))      # as the browser stores it
        t = Session()
        self.assertTrue(t.call("load", {"save": save})["ok"])
        a, b = res["state"], t.call("state")["state"]
        self.assertEqual(a["tick"], b["tick"])
        self.assertEqual([x["id"] for x in a["slimes"]], [x["id"] for x in b["slimes"]])
        self.assertEqual(a["parties"], b["parties"])
        self.assertEqual(a["wallet"], b["wallet"])


class TestCommands(unittest.TestCase):
    def test_colony_commands(self):
        s = session()
        sl = s.game.slimes()
        a, b = sl[0].id, sl[1].id
        for cmd, args in [("feed", dict(id=a)), ("pet", dict(id=a)), ("sleep", dict(id=a)), ("wake", dict(id=a)),
                          ("stance", dict(id=a, stance="defend")), ("rest", dict(id=a)), ("wake", dict(id=a)),
                          ("hunt", dict(id=b, zone="meadow")), ("recall", dict(id=b)),
                          ("auto_care", dict(on=True)), ("wait", dict(hours=3)), ("compat", dict(a=a, b=b)),
                          ("council", {})]:
            r = s.call(cmd, args)
            self.assertTrue(r["ok"], (cmd, r["error"]))
        self.assertEqual(s.call("stance", dict(id=a, stance="defend", _sel=a))["state"]["slimes"][0]["behavior"], "defend")
        self.assertEqual(s.call("wait", dict(hours=500))["log"][0], "72 hour(s) pass.")   # clamped

    def test_party_and_spar_and_battle_payload(self):
        s = session()
        r = s.call("party_create", {"name": "Vanguard"})
        self.assertTrue(r["ok"])
        self.assertEqual(s.call("party_fill", {"pid": 1})["log"], ["Added 5 slime(s) to the party."])
        st = s.call("state")["state"]
        self.assertTrue(st["parties"][0]["full"])
        a, b = st["parties"][0]["members"][:2]
        r = s.call("spar", {"a": a, "b": b, "discipline": "sword"})
        self.assertTrue(r["ok"])
        self.assertNotIn("battle", r["result"])                         # the duel report arrives when the duellists are back
        self.assertFalse(s.call("spar", {"a": a, "b": a, "discipline": "sword"})["ok"])
        away = s.call("state")["state"]["away"]
        self.assertTrue(any(x["kind"] == "expedition" and x["hours"] > 0 for x in away))     # the duellists are away with the hours left
        s.call("wait", {"hours": 3})
        r = s.call("skirmish", {"pid": 1, "tier": 1})
        self.assertTrue(r["ok"])
        self.assertNotIn("battle", r["result"])                         # the party is away: the report comes with it
        self.assertTrue(r["state"]["held"])
        w = s.call("wait", {"hours": r["state"]["held"][0]["hours"]})
        bat = w["state"]["reports"][0]["battles"][0]
        self.assertIn("log", bat)
        self.assertIn("victory", bat)
        for rep in w["state"]["reports"]:
            s.call("ack_report", {"id": rep["id"]})
        self.assertEqual(s.call("state")["state"]["reports"], [])

    def test_dungeon_commands(self):
        s = session()
        s.call("party_create", {"name": "V"})
        s.call("party_fill", {"pid": 1})
        plan = s.call("scout_plan", {"pid": 1, "first": 1, "last": 2})
        self.assertTrue(plan["ok"])
        self.assertGreater(plan["result"]["safe"], 0)
        r = s.call("scout", {"pid": 1, "first": 1, "last": 2, "hours": plan["result"]["safe"]})
        self.assertTrue(r["ok"], r["error"])
        self.assertIn("complete", r["result"])
        self.assertFalse(s.call("scout", {"pid": 1, "first": 1, "last": 2, "hours": 1})["ok"])   # below the minimum
        self.assertFalse(s.call("scout", {"pid": 1, "first": 5, "last": 5, "hours": 8})["ok"])   # floors not walked
        s.call("wait", {"hours": 48})                                                          # the scouts come home
        for sl in s.game.slimes():
            sl.hp, sl.state, sl.grounded = sl.max_hp, "idle", False
            sl.needs.v.update({k: 90.0 for k in sl.needs.v})
            sl.emotions.clear()
        g = s.call("grind", {"pid": 1, "depth": 2, "runs": 2})
        self.assertTrue(g["ok"], g["error"])
        self.assertNotIn("battle", g["result"])                          # held until the party is back
        self.assertTrue(g["state"]["held"])
        w = s.call("wait", {"hours": 72})
        self.assertTrue(w["state"]["reports"][0]["battles"])
        s.call("ack_report", {"id": w["state"]["reports"][0]["id"]})
        for sl in s.game.slimes():
            sl.hp, sl.state, sl.grounded, sl.sanity = sl.max_hp, "idle", False, 100.0
            sl.needs.v.update({k: 90.0 for k in sl.needs.v})
            sl.emotions.clear()
        s.call("party_fill", {"pid": 1})                                                        # (a scout may have fallen)
        e = s.call("enter_dungeon", {"pid": 1})
        self.assertTrue(e["ok"], e["error"])
        self.assertIn("1", e["state"]["dungeon"]["delves"])
        self.assertTrue(e["state"]["dungeon"]["delves"]["1"]["can_leave"])          # still at the entrance
        self.assertFalse(s.call("enter_dungeon", {"pid": 1, "start": 6})["ok"])
        self.assertTrue(e["state"]["parties"][0]["in_delve"])
        self.assertFalse(s.call("rest", {"id": s.game.party_members(1)[0].id})["ok"])      # locked in
        n = s.call("delve_next", {"pid": 1})
        self.assertTrue(n["ok"])
        self.assertNotIn("battle", n["result"])                          # the floor report arrives when the party is ready again
        busy = n["state"]["dungeon"]["delves"]["1"]["ready_in"]
        self.assertGreater(busy, 0)                                                             # the floor took game hours: the party is away
        w = s.call("wait", {"hours": busy})                                                     # ... until they pass
        self.assertTrue(w["state"]["reports"][0]["battles"][0]["log"])
        c = s.call("delve_camp", {"pid": 1, "hours": 2})
        self.assertTrue(c["ok"] or "not inside" in c["error"])
        d = c["state"]["dungeon"]["delves"].get("1")
        if d and not d["can_leave"]:
            self.assertFalse(s.call("leave_dungeon", {"pid": 1})["ok"])               # mid-segment: no way out

    def test_academy_town_council_commands(self):
        s = session()
        g = s.game
        sch = g.gacha.make_slime("rare", "barbarian", stars=3)
        g.roster[sch.id] = sch
        r = s.call("study", {"id": sch.id, "element": "fire"})
        self.assertTrue(r["ok"], r["error"])
        s.call("wait", {"hours": 4})
        sch.mastery_xp["fire"] = 130
        self.assertTrue(s.call("learn", {"id": sch.id, "spell": "ember"})["ok"])
        self.assertFalse(s.call("research_preview", {"id": sch.id, "a": "ember", "b": "ember"})["ok"])
        self.assertTrue(s.call("forget", {"id": sch.id, "spell": "ember"})["ok"])
        self.assertTrue(s.call("buy_gear", {"key": "wooden_club"})["ok"])
        self.assertTrue(s.call("equip", {"id": sch.id, "key": "wooden_club"})["ok"])
        v = [x for x in s.call("state")["state"]["slimes"] if x["id"] == sch.id][0]
        self.assertEqual(v["gear"], {"weapon": "wooden_club"})
        self.assertTrue(s.call("unequip", {"id": sch.id, "slot": "weapon"})["ok"])
        self.assertTrue(s.call("upgrade", {"key": "rest_area"})["ok"])
        self.assertFalse(s.call("upgrade", {"key": "castle"})["ok"])
        pv = s.call("merge_preview", {"target": g.slimes()[0].id, "donor": g.slimes()[1].id})
        self.assertTrue(pv["ok"])
        self.assertIn("xp", pv["result"])
        m = s.call("merge", {"target": g.slimes()[0].id, "donor": g.slimes()[1].id})
        self.assertTrue(m["ok"])
        self.assertGreater(m["state"]["stress"], 0)

    def test_every_command_is_registered_and_snapshot_has_ui_data(self):
        for cmd in ("pull", "hunt", "spar", "scout", "scout_plan", "leave_dungeon", "specialize", "grind",
                    "enter_dungeon", "delve_next", "delve_camp",
                    "study", "learn", "research", "upgrade", "buy_gear", "equip", "merge", "council", "mediate"):
            self.assertIn(cmd, HANDLERS)
        st = session()._ok([], {})["state"]
        for key in ("wallet", "slimes", "parties", "buildings", "dungeon", "gear", "zones", "disciplines",
                    "elements", "library", "free_pull", "stress", "rates", "stances", "spec", "outlooks"):
            self.assertIn(key, st)
        self.assertEqual(len(st["dungeon"]["floors"]), 10)
        self.assertIn("spec_options", st["slimes"][0])
        self.assertIn("outlook", st["slimes"][0])
        self.assertIn("progress", st["slimes"][0])


class TestUiWiring(unittest.TestCase):
    """The page's buttons and the commands it sends must all exist (a dropped handler leaves a button that silently does nothing)."""
    @classmethod
    def setUpClass(cls):
        import re
        with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "app.js"), encoding="utf-8") as f:
            cls.js = f.read()
        body = cls.js[cls.js.index("const A = {"):]
        cls.handlers = set(re.findall(r"^  ([a-z_0-9]+): ", body, re.M))
        cls.re = re

    def test_every_button_has_a_handler(self):
        used = set(self.re.findall(r'data-act="([a-z_0-9]+)"', self.js))
        self.assertEqual(sorted(used - self.handlers), [])

    def test_every_command_the_page_sends_exists(self):
        sent = set(self.re.findall(r"\bact\('([a-z_0-9]+)'", self.js)) | set(self.re.findall(r"backend\.call\('([a-z_0-9]+)'", self.js))
        self.assertEqual(sorted(c for c in sent if c not in HANDLERS and c not in ("new_game", "load", "peek_save", "slime_detail")), [])

    def test_one_slime_trains_from_its_card_and_relics_and_gear_have_their_own_screens(self):
        tabs = self.js[self.js.index("function drawer(s)"):self.js.index("function dOverview(")]
        self.assertIn("['train', 'Train']", tabs)
        for act in ("drill_me", "spar_me", "learn_me", "study"):              # the Train tab drills, spars, studies and learns
            self.assertIn(f'data-act="{act}"', self.js[self.js.index("function dTrain("):self.js.index("function dMind(")])
        self.assertIn("['relics', 'Relics']", self.js)
        self.assertNotIn("function relicGearSection", self.js)               # relic and gear upkeep left Merge & destroy
        self.assertNotIn('data-act="drill" ', self.js)                       # no second, Academy-side drill picker
        rift = self.js[self.js.index("function riftAll()"):self.js.index("function riftAll()") + 4000]
        self.assertNotIn("Relic vault", rift)

    def test_the_first_game_tour_starts_on_a_new_colony_and_can_be_skipped_or_replayed(self):
        newgame = self.js[self.js.index("  newgame: "):].split("\n", 1)[0]
        self.assertIn("TOUR.start()", newgame)                        # a new colony opens the tour (once per browser)
        self.assertIn("TOUR.paint()", self.js[self.js.index("function render()"):self.js.index("function renderNow()")])
        self.assertIn('data-tour="skip"', self.js)
        self.assertIn('data-act="tour"', self.js)                     # Menu > Tutorial replays it
        targets = self.re.findall(r"target: '([^']+)'", self.js[self.js.index("const TOUR = {"):])
        for t in targets:                                             # every step points at a control the page really draws
            for act in self.re.findall(r'data-act="([a-z_0-9]+)"', t):
                self.assertIn(act, self.handlers, t)


class TestServer(unittest.TestCase):
    def test_http_roundtrip_and_static_files(self):
        import serve
        from http.server import ThreadingHTTPServer
        srv = ThreadingHTTPServer(("127.0.0.1", 0), serve.Handler)
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{port}"
            self.assertTrue(json.load(urllib.request.urlopen(base + "/api/ping"))["ok"])
            html = urllib.request.urlopen(base + "/").read().decode()
            self.assertIn("Slime Gacha", html)
            for f in ("app.js", "backend.js", "style.css"):
                self.assertEqual(urllib.request.urlopen(f"{base}/{f}").status, 200)
            with self.assertRaises(urllib.error.HTTPError):
                urllib.request.urlopen(base + "/../serve.py")
            req = urllib.request.Request(base + "/api", data=json.dumps({"cmd": "new_game", "args": {"seed": 1}}).encode(),
                                         headers={"Content-Type": "application/json"})
            self.assertTrue(json.load(urllib.request.urlopen(req))["ok"])
            req = urllib.request.Request(base + "/api", data=json.dumps({"cmd": "pull", "args": {"n": 1, "pay": "free"}}).encode())
            r = json.load(urllib.request.urlopen(req))
            self.assertTrue(r["ok"])
            self.assertEqual(len(r["state"]["slimes"]), 1)
        finally:
            srv.shutdown()
            srv.server_close()


class TestOpenCardSurvivesBackgroundCalls(unittest.TestCase):
    """The open slime card keeps its full view through calls that do not name it (the live clock's background sync): it
    used to fall back to the short view, and the card sat on 'Loading...' until the page was reloaded."""
    def test_sync_without_the_marker_keeps_the_open_card_full(self):
        se = Session()
        se.call("new_game", {})
        se.game.wallet.add("white_gel", 500)
        se.game.pull(3, "white_gel")
        sid = se.game.slimes()[0].id
        r = se.call("state", {"_sel": sid})
        card = lambda r: next(v for v in r["state"]["slimes"] if v["id"] == sid)
        self.assertTrue(card(r)["detail"])
        self.assertTrue(card(se.call("sync", {}))["detail"])               # no marker: the open card stays full
        self.assertTrue(card(se.call("state", {}))["detail"])
        self.assertFalse(card(se.call("state", {"_sel": None}))["detail"])  # the card was closed


class TestTroublemakerNote(unittest.TestCase):
    """The open card says why a slime is a troublemaker (or one brawl from it), with the colony's real limit."""
    def test_brawler_close_and_disliked(self):
        se = Session()
        se.call("new_game", {"seed": 7})                                  # a fixed colony
        g = se.game
        g.wallet.add("white_gel", 2000)
        g.pull(10, "white_gel")
        a, *others = g.slimes()
        limit = g.fight_limit()
        card = lambda: next(v for v in se.call("state", {"_sel": a.id})["state"]["slimes"] if v["id"] == a.id)
        self.assertIsNone(card()["trouble"])
        a.fights = {o.id: g.day for o in others[:limit]}                  # as many as the limit: one brawl from it
        t = card()["trouble"]
        self.assertTrue(t["close"] and not t["brawler"])
        self.assertEqual((t["fights"], t["limit"], t["days"]), (limit, 2, 30))   # a colony this small counts as 20: limit 2
        a.fights[others[limit].id] = g.day
        t = card()["trouble"]
        self.assertTrue(t["brawler"] and not t["close"])
        self.assertEqual(t["brawler"], g.unwelcome(a))


if __name__ == "__main__":
    unittest.main()


class TestWhatASlimeIsTraining(unittest.TestCase):
    """The head badge shows a book with the style a slime is training: the spar's own style, kept with the trip."""
    def test_a_spar_keeps_its_style_and_a_party_drill_shows_each_members_own_field(self):
        from slime_gacha.webapi import Session, slime_view
        se = Session()
        se.new_game(9)
        g = se.game
        g.wallet.add("white_gel", 20000)
        se.call("pull", dict(n=30, pay="white_gel"))
        idle = [s for s in g.slimes() if s.state == "idle" and not s.in_dungeon]
        a, b, c = idle[:3]
        self.assertTrue(se.call("spar", dict(a=a.id, b=b.id, discipline="archery"))["ok"])
        self.assertEqual(slime_view(g, a)["train_style"], "archery")       # not its class's own style
        self.assertIsNone(slime_view(g, c)["train_style"])                # not training
        se.call("party_create", dict(name="P"))
        pid = se.call("state", {})["state"]["parties"][0]["id"]
        se.call("party_fill", dict(pid=pid))
        self.assertTrue(se.call("party_train", dict(pid=pid, tier=1))["ok"])
        for sid in g.parties.get(pid).members:
            v = slime_view(g, g.roster[sid])
            self.assertEqual(v["train_style"], v["discipline"])


class TestSlimViews(unittest.TestCase):
    def test_state_is_slim_until_a_card_is_opened(self):
        s = session(pulls=20)
        light = s.call("state")
        self.assertIsNone(light["save"])                                  # a read changes nothing: no save to send
        v = light["state"]["slimes"][0]
        self.assertFalse(v["detail"])
        self.assertNotIn("power_parts", v)
        self.assertIn("value", v["prof"])                                 # avatars still get proficiency
        sid = v["id"]
        one = s.call("slime_detail", {"id": sid})["result"]["slime"]
        self.assertIn("power_parts", one)
        full = s.call("state", {"_sel": sid})["state"]["slimes"]
        self.assertTrue(next(x for x in full if x["id"] == sid)["detail"])
        self.assertEqual(sum(1 for x in full if x["detail"]), 1)
        self.assertIsNotNone(s.call("wait", {"hours": 1})["save"])        # a change does carry the save


class TestColonyChronicle(unittest.TestCase):
    """The Retire window (Colony Chronicle) reads its numbers from the state."""

    def test_state_counts_every_grave_not_only_the_last_fifty(self):
        se = session(pulls=0)
        g = se.game
        g.graveyard = [dict(id=1000 + i, name=f"G{i}", archetype="mage", rarity="common", stars=1, level=1, tick=0, cause="test")
                       for i in range(60)]
        g.sacrifices = 4
        st = se.call("state")["state"]
        self.assertEqual(st["fallen"], 60)
        self.assertEqual(len(st["graveyard"]), 50)
        self.assertEqual(st["keeper"]["gentle"]["sacrifices"], 4)
        self.assertIn("best_floor", st["dungeon"])

    def test_the_retire_window_is_drawn(self):
        app = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "app.js"), encoding="utf-8").read()
        self.assertIn("if (m.type === 'retire') return retireModal();", app)
        self.assertNotIn("st.best_floor", app)


class TestBackdrops(unittest.TestCase):
    """Every drawing the Cozy look asks for exists, and each Town sub-tab has its own day and night drawing."""
    WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

    def test_every_drawing_named_in_the_css_exists(self):
        import re
        css = open(os.path.join(self.WEB, "style.css"), encoding="utf-8").read()
        names = set(re.findall(r"url\(art/([\w-]+\.svg)\)", css))
        self.assertGreater(len(names), 30)
        for n in names:
            self.assertTrue(os.path.exists(os.path.join(self.WEB, "art", n)), n)

    def test_each_town_sub_tab_has_a_scene(self):
        css = open(os.path.join(self.WEB, "style.css"), encoding="utf-8").read()
        app = open(os.path.join(self.WEB, "app.js"), encoding="utf-8").read()
        self.assertIn("if (S.tab === 'town')", app)
        for k in ("buildings", "armory", "relics", "alchemy", "kitchen", "hospital", "sacrifice"):
            self.assertIn(f"['{k}',", app)
            for mode in ("day", "night"):
                self.assertIn(f'[data-scene="town-{k}"] body::before {{ background-image: url(art/town-{k}-{mode}.svg); }}', css)


    def test_community_guide_and_about_have_scenes(self):
        css = open(os.path.join(self.WEB, "style.css"), encoding="utf-8").read()
        app = open(os.path.join(self.WEB, "app.js"), encoding="utf-8").read()
        self.assertIn("if (S.tab === 'people')", app)
        self.assertIn("if (S.tab === 'guide' || S.tab === 'about') return S.tab;", app)
        for k in ("people-bonds", "people-keeper", "people-council", "people-records", "guide", "about"):
            for mode in ("day", "night"):
                self.assertIn(f'[data-scene="{k}"] body::before {{ background-image: url(art/{k}-{mode}.svg); }}', css)


class TestCouncilOnEmptyColony(unittest.TestCase):
    """Clicking Council with no slimes yet must still redraw the page (it used to leave the previous sub-tab on screen)."""

    def test_load_council_redraws_on_an_empty_colony(self):
        app = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "app.js"), encoding="utf-8").read()
        self.assertIn("if (!S.state?.slimes.length) { S.council = null; if (rerender) render(); return; }", app)


class TestLeavePartyRequest(unittest.TestCase):
    """Roadmap 115: a granted request to be moved out of a party keeps the slime in the colony and the party honest."""

    def test_granted_request_keeps_the_slime_in_the_colony(self):
        se = session(pulls=10)
        g = se.game
        self.assertTrue(se.call("party_create", {"name": "Moss"})["ok"])
        pid = se.call("state")["state"]["parties"][0]["id"]
        ids = [s.id for s in g.slimes()][:5]
        for i in ids:
            self.assertTrue(se.call("party_add", {"pid": pid, "id": i})["ok"])
        s, o = g.slime(ids[0]), g.slime(ids[1])
        s.request = dict(kind="separate", target=o.id, day=g.day, party=pid, text=f"asks to be moved out of Moss: {o.name} is still on their mind")
        r = se.call("answer_request", {"id": s.id, "accept": True})
        self.assertTrue(r["ok"], r.get("error"))
        st = r["state"] if r.get("state") else se.call("state")["state"]
        mine = [x for x in st["slimes"] if x["id"] == s.id]
        self.assertEqual(len(mine), 1)                                       # still in the colony
        self.assertEqual(mine[0]["state"], "idle")
        party = st["parties"][0]
        self.assertEqual(sorted(party["members"]), sorted(ids[1:]))          # the party shows its real size
        self.assertFalse(party["full"])
        out = se.call("grind", {"pid": pid, "depth": 1})                     # a party left short says why it cannot go out
        self.assertFalse(out["ok"])
        self.assertIn("must be full", out["error"])


class TestSvgAvatarSizes(unittest.TestCase):
    """Roadmap 113: the SVG slime at every size: full on the card, pull reveal and Memorial; light in lists and small faces."""
    WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

    def test_wiring(self):
        app = open(os.path.join(self.WEB, "app.js"), encoding="utf-8").read()
        svg = open(os.path.join(self.WEB, "avatar-svg.js"), encoding="utf-8").read()
        self.assertIn("function renderLight(c)", svg)
        self.assertIn("return { render, renderLight,", svg)
        self.assertNotIn("url(#", svg[svg.index("function renderLight"):svg.index("return { render, renderLight")])   # no gradients in the light one
        self.assertIn("/(^|\\s)(sm|xs|list)(\\s|$)/.test(cls)", app)                  # small avatars and colony cards -> light SVG
        self.assertIn("SVG_AV.renderLight(svgCfg(s))", app)
        self.assertIn("${pullAvatar(s)}<div class=\"nm\">", app)                         # the pull reveal
        self.assertIn("${figure(s, 'list')}", app)                                          # colony cards
        self.assertIn('<span class="ghostsvg">', app)                                       # the Memorial Pond


class TestSvgAvatarPolish(unittest.TestCase):
    """Roadmap 114: hybrid hat features, a face for every feeling, mod classes and the player's colour in the SVG."""
    WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

    def test_wiring(self):
        app = open(os.path.join(self.WEB, "app.js"), encoding="utf-8").read()
        svg = open(os.path.join(self.WEB, "avatar-svg.js"), encoding="utf-8").read()
        css = open(os.path.join(self.WEB, "style.css"), encoding="utf-8").read()
        for face in ("joyful", "proud", "scared", "determined"):
            self.assertIn(f"FACE.{face} = ", svg)
            self.assertIn(f"'{face}'", app)
        for feeling in ("joy", "anger", "sadness", "fear", "pride", "anxiety", "loneliness", "determination", "affection", "guilt", "dread", "wonder"):
            self.assertIn(f"{feeling}: '", app)                                    # every strong feeling has a face (calm stays happy)
        self.assertIn("const HYB_HAT = {", svg)
        self.assertIn("HYB_HAT[hyb]", svg)
        self.assertIn("c.tint ? tri(c.tint)", svg)
        self.assertIn("tint: s.color || ''", app)
        self.assertNotIn("SVG_AV.classes.includes", app)                           # mod classes get the SVG too
        self.assertIn("@keyframes breathe", css)
        self.assertIn("html.motion-off .bigsvg .l-body", css)


class TestMotionChip(unittest.TestCase):
    """The Animations chip in the header shows an icon (it showed '?' for both states)."""

    def test_icons(self):
        app = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "app.js"), encoding="utf-8").read()
        self.assertIn("${MOTION.on ? '🎞️' : '⏸️'}", app)
        self.assertNotIn("MOTION.on ? '?'", app)


class TestAds(unittest.TestCase):
    """Roadmap 112: opt-in reward ads, capped per real day, never shown unasked."""
    WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

    def test_caps_and_rewards(self):
        se = session(seed=8, pulls=3, gel=0)
        g = se.game
        self.assertEqual(se.call("state", {})["state"]["ads"], dict(pull=1, gel=4, gel_amount=25))
        gel = g.wallet.get("white_gel")
        for _ in range(4):
            self.assertTrue(se.call("ad_reward", {"kind": "gel"})["ok"])
        self.assertEqual(g.wallet.get("white_gel"), gel + 100)
        r = se.call("ad_reward", {"kind": "gel"})
        self.assertFalse(r["ok"])
        self.assertEqual(g.wallet.get("white_gel"), gel + 100)             # over the cap: nothing given
        free = g.free_pull_available()
        n = len(g.slimes())
        r = se.call("ad_reward", {"kind": "pull"})
        self.assertTrue(r["ok"])
        self.assertEqual(len(r["result"]["pulled"]), 1)
        self.assertEqual(len(g.slimes()), n + 1)
        self.assertEqual(g.free_pull_available(), free)                    # the daily free pull is untouched
        self.assertFalse(se.call("ad_reward", {"kind": "pull"})["ok"])
        self.assertFalse(se.call("ad_reward", {"kind": "nap"})["ok"])

    def test_caps_reset_each_real_day_and_survive_a_reload(self):
        se = session(seed=8, pulls=3, gel=0)
        g = se.game
        now = [1_800_000_000.0]
        g.clock_fn = lambda: now[0]
        se.call("ad_reward", {"kind": "gel"})
        se.call("ad_reward", {"kind": "pull"})
        r = se.call("load", {"save": g.to_dict()})
        self.assertTrue(r["ok"])
        se.game.clock_fn = lambda: now[0]
        self.assertEqual(se.call("state", {})["state"]["ads"], dict(pull=0, gel=3, gel_amount=25))
        now[0] += 86400
        self.assertEqual(se.call("state", {})["state"]["ads"], dict(pull=1, gel=4, gel_amount=25))

    def test_no_ad_is_shown_unasked(self):
        app = open(os.path.join(self.WEB, "app.js"), encoding="utf-8").read()
        ads = open(os.path.join(self.WEB, "ads.js"), encoding="utf-8").read()
        self.assertEqual(app.count("ADS.reward("), 1)                      # only the button's action plays an ad
        self.assertIn("ad: async (d) => {", app)
        self.assertIn("if (await run) return act('ad_reward'", app)        # the reward only after a finished ad
        for src in (app, ads):
            for banned in ("commercialBreak(", "showInterstitial", "'midgame'", '"midgame"'):
                self.assertNotIn(banned, src)
        self.assertEqual(ads.count("requestAd("), 1)
        self.assertIn("requestAd('rewarded'", ads)
        self.assertIn("ADS.banners(!!S.state && !S.state.battle && !S.finale && !S.modal && !S.sel && TOUR.i < 0)", app)
        html = open(os.path.join(self.WEB, "index.html"), encoding="utf-8").read()
        self.assertLess(html.index("ads.js"), html.index("app.js"))
        self.assertIn("window.SLIME_PORTAL || (q === 'test' ? 'test' : 'none')", ads)   # no portal set: no ads

