# Slime Gacha — roadmap, tasks and history

One file for where the game is going and where it has been. On 28 October 2026 it absorbed what used to be five files:
`ROADMAP.md` (milestones), `TASKS.md` (the task list), `MINDS.md` (slime minds), `PLAYTEST_F50.md` (the floor-50 playtest) and
`BALANCE.md` (the balance report). Kept apart: [`SDD.md`](SDD.md) (software design), [`STORY.md`](STORY.md) (lore; the game reads
its chapters) and [`MODDING.md`](MODDING.md) (writing plugins).

Legend: `[x]` done · `[~]` in progress · `[ ]` to do.

1. [Where things stand](#1-where-things-stand)
2. [Open tasks](#2-open-tasks)
3. [Done tasks](#3-done-tasks)
4. [Milestones](#4-milestones)
5. [Slime minds](#5-slime-minds)
6. [Floor-50 playtest](#6-floor-50-playtest)
7. [Balance report](#7-balance-report)
8. [Commit history, first to last](#8-commit-history-first-to-last)

## 1. Where things stand

As of 27 October 2026:
- **Version 1.001.** `main` is at the merge of PR #23 (slime minds, party pickers, the loading fix and this document) and is
  what GitHub Pages serves. The next pull request (troublemakers and the Keeper's shadow, task 66) is open.
- **Checks:** the unit tests pass (`python3 -m unittest discover -s tests`); 20 of 20 behaviour targets on 3 seeds
  (`python3 tools/minds_sim.py --seeds 3 --check`); playtest smoothness 0.129 against a 0.22 limit; balance report unchanged.
- **Next:** the real descent to floor 100 (task 1), then the web-portal launch (tasks 112 and 119-122: opt-in reward ads and small
  banners only, CrazyGames first). The Android / iOS apps (tasks 48-52) come later.
- **Keeping this file current:** tick tasks here when they ship (the About tab's roadmap must list exactly the open ones - a test
  checks it), add a milestone line, and run `python3 tools/changelog.py` to refresh § 8.

## 2. Open tasks

### Milestone

- [~] **1. Floor-50 playtest and balance (now to floor 100)** — harness `tools/playtest.py` and report § 6 below are done; an AI bug that wasted opening turns on buffs is fixed. The Deep Hollow (51-100) is tuned from simulations without gear only (task 93): it needs a geared playthrough too.
  Re-run on the current code (equal star levels, formations, one-day sessions): floor 50 needs level 57 / 50 / 41 / 31 / 25 for common / uncommon / rare / epic / legendary, ~130-186 real hours at x3; smoothness 0.132 (limit 0.22).
  *Done when:* the real descent to floor 50 has been played through (with gear, elements, scouting) and the follow-ups below are closed. The harness now covers gear, relics, elements and potions too (`python3 tools/playtest.py --geared`, January 2027; § 6 "Geared run"). Left: task 123, the balance question that run raised. For the hand playthrough, Menu > Playtest recorder (off by default) writes every fight and trip event into the save; Export playtest log gives a .json file to share.

- [ ] **123. Decide: is the geared Deep Hollow too easy?** — the geared run (§ 6) shows a fully kitted party needs 20-50 fewer levels below floor 50. An epic party clears floor 100 at level 80 and a legendary one at level 50 (78 without potions), while the Deep Hollow was built for level 150 (task 93). Common, uncommon and rare parties stay walled in the 80s and 90s even geared, as intended. Potions are the biggest lever: grade-5 potions in every slot alone take a level-80 legendary party from a 17% to a 100% win on floor 100. Options: keep it (gear and potions are the reward for preparing), soften grade 4-5 potions or the number of potion slots, or let deep-floor threat grow faster. *Needs Mukul.*  *Done when:* decided, and any change re-checked with `--geared`.

### Web portals — CrazyGames, Poki, MSN Games and similar sites; opt-in reward ads and small banners only

Decided (December 2026): **no forced ads ever** (no ad breaks after a dungeon, a fight, a pull or on opening the game);
**opt-in reward ads** everywhere; **small banners** (a thin bottom bar, and the top-right margin on wide desktops) only where the
portal allows our own banners through its SDK. **Poki gets reward ads only** (its rules forbid other ads inside the game; Poki shows
its own ads around the game). **No own website or domain for now.** Measured download today: about 6 MB compressed (Pyodide 3.0 MB,
Python library 2.3 MB, game 0.35 MB, interface under 0.3 MB), under the portals' 8 MB target.

- [ ] **112. The ad module and the gentle-ad rules** — one `web/ads.js` behind a single interface (show a reward ad, show / hide a banner, loading finished, gameplay start / stop), with an adapter per portal and "none" for the offline edition.
  - **Reward ads, opt-in only:** a small "📺 Watch an ad for ..." button the player can always ignore, about 5 a day in all: one extra free pull a day, a little white gel (~25) a few times a day, halve the time left on one building upgrade or brew. Everything stays earnable without ads; an ad blocker or a failed ad changes nothing (no reward, no penalty).
  - **Banners (where allowed):** a thin bottom strip below the time buttons (320x50 phone, 728x90 desktop) with its space reserved so it never covers a button, and on wide desktops only a slot in the empty top-right margin. Both hide during fights led by hand, open windows and the tutorial.
  - **Never:** interstitials / commercial breaks, ads with sound, ads on dungeon results, pulls or start-up.
  - *Done when:* a test checks the caps and that no code path shows an unrequested ad; checked by hand at phone and desktop sizes with ads on, off and blocked.
- [ ] **119. Portal builds and a fast start** — `tools/build_web.py --portal crazygames|poki|playgama` adds that portal's SDK and adapter and drops outgoing links where a portal requires it; a loading screen with progress, the interface shown before Python is ready, the runtime cached; the clock and sound pause when the tab is hidden; saves stay in the browser (plus the portal's cloud save where offered) with Export / Import kept. Trim unused parts of the Python library to get under 5 MB.  *Done when:* each portal build loads in its iframe, passes its SDK checks, and the download is measured under 5 MB.
- [ ] **120. CrazyGames launch** — SDK v3: reward ads and the two banners; no midgame ads. Listing, thumbnails, age rating, the odds screen and privacy wording; their QA tool, then submission and their feedback.  *Done when:* live on CrazyGames.
- [ ] **121. Poki launch** — reward ads only (`rewardedBreak`), gameplay start / stop events, no banners of our own. Ask Poki first whether a game without commercial breaks is accepted; if not, decide then whether to skip Poki.  *Done when:* live on Poki, or the decision to skip it is recorded.
- [ ] **122. MSN Games and other portals** — through a distributor (Playgama Bridge lists MSN and many other sites; GameDistribution as an alternative), with the same rules: reward ads and small banners only where the platform allows them.  *Done when:* live on MSN Games or one more portal.

### Avatars and checks (left over from the avatar and performance sessions)

- [x] **113. SVG avatar everywhere it fits** — chosen per size (January 2027): the full SVG on the slime card, the pull reveal (96 px) and the Memorial Pond (64 px, asleep and faded); a new light SVG (`SVG_AV.renderLight`: rarity ring, flat body, face, class hat) on colony cards, party faces and job posts (44 px), and lists, couples and fight units (30 px). Speed on 200 avatars with the CPU slowed 4x: light 99 ms, old CSS avatar 135 ms, full 258 ms. Checked in Chromium on the colony, parties, a pull and the Memorial.  *Done when:* met.
- [x] **114. SVG avatar polish** — a hybrid's second class adds its headgear feature (horn, feather or star orb) beside the mirrored weapon; four new faces (joyful, proud, scared, determined) so every feeling maps to a face; the slime card breathes gently (off with reduced motion); mod classes get the SVG in their own colour with their emoji; a colour the player chose now tints the SVG at every size. All 20 hybrids (legendary 5★, Prime, capstone, both mastery stars) and every face were checked on a sheet in Chromium.  *Done when:* met.
- [x] **115. Verify the leave-party request** — re-checked on the current code: a slime whose request to be moved out of its party is granted stays in the colony (idle, shown in the Colony tab), the party shows its real size (4/5, "not full yet"), and a party left short cannot go out and says why ("parties must be full"). The earlier report could not be reproduced. A test (`tests/test_web.py: TestLeavePartyRequest`) covers it, and the same steps in Chromium match.  *Done when:* met.
- [ ] **116. Phone checks** — typing and scroll behaviour with a real phone keyboard (the fix that keeps scroll positions and the typing box was only tried in a desktop browser at 375 px), the fixed time bar, and the card opening on an iPhone and an Android phone.  *Done when:* checked on both and any fault fixed.
- [x] **117. Store checklist document** — [`docs/STORE_CHECKLIST.md`](STORE_CHECKLIST.md): the decisions that change the answers (real money, ads in the app builds, target age), suggested age-rating and privacy answers from what the game shows today, the odds screen, listing text and art sizes, and the TestFlight and Play internal-test steps.  *Done when:* met.
- [x] **118. Keep the Pit relevant late** — decided (December 2026): the Gloop Pit is **a pure XP farm by design**. Strong late parties clearing its waves in about a round is fine; its difficulty stays tied to the party's own level (`dungeon.grind_level`) and does not scale with depth. The Descent is where the challenge lives.  *Done when:* met (decided, no change).

### Later: Android and iOS (phase 2) — Capacitor route, from the QA and mobile planning report

- [ ] **48. Mobile M2: performance** — engine hot spots (+1 day at 250 slimes: 11 s → 0.7 s), slim slime views (the open card fetches its full view), no save in read-only replies and a lazy compact roster are done (PR #36). Measured in January 2027 with 300 slimes (desktop Chromium at 4x CPU slowdown; desktop CPython for the engine):
  - the page redraw is 44 ms on the colony, with one layout, and 10-30 ms on the other tabs;
  - parsing the 1.2 MB reply (state plus save) takes 14 ms;
  - a "+1 day" turn takes about 0.2 s, of which building the state was 80 ms. List views now skip the card-only fields instead of building and dropping them, so it is 40 ms (same output, checked by a test).

  Options, not done:
  - compute each slime's stats once per state build (−8 ms);
  - slimmer list views (feelings, skills, ascension and trade levels travel for every slime, though lists may not need them; it needs an audit of every screen);
  - in-place page updates (a big change for the 10-30 ms the redraw costs).

  Still to do: time startup and big-colony turns on real low-end phones.  *Done when:* Pyodide startup and big-colony turns are acceptable on a 2 GB Android phone and an iPhone SE.
- [ ] **49. Mobile M3: Capacitor shell** — native storage with atomic writes and rotating checksummed backups, lifecycle (save on pause, stop timers), store builds.  *Done when:* builds run on iOS and Android with safe saves.
- [ ] **50. Mobile M4: store prep and compliance** — odds screen, age-rating answers, privacy labels, listings, regional rules; work through [`docs/STORE_CHECKLIST.md`](STORE_CHECKLIST.md).  *Done when:* TestFlight and Play internal testing builds are submitted.
- [ ] **51. Mobile M5 (optional): monetization decision** — will real money buy gacha currency? If yes: server-side economy and receipts; if no: stay on-device.  *Done when:* the decision is made and recorded.
- [ ] **52. Mobile M6: beta and launch** — device testing, long sessions, crash reporting, release.  *Done when:* released.

## 3. Done tasks

### Milestone

- [x] **24. Floor threat smoothing (from the playtest)** — floors are pulled into a threat band around a curve (`dungeon._smooth`); `python3 tools/playtest.py --smoothness` is the regression check. Floor 32 ~63-82 -> ~45; floor 50 for commons ~78 -> ~63.
  *Done when:* met (mean deviation 0.16 against a 0.22 limit). The late-boss walls at levels ~52-63 come from the star/stage steps, not from threat.
- [x] **25. Time-to-floor-50 economy (from the playtest)** — a won Pit run pays the XP need over the runs a level should take (`config.pit_xp_per_run`): floor 50 in ~144 / ~182 / ~147 real hours at x3 for common / rare / legendary (was ~390 / ~960 / ~1,800).
  *Done when:* met; `tests/test_economy.py` pins the rule and the < 200 hour ceiling.

### Gameplay

- [x] **108. Three resource pools** — every skill burns one pool (`pools.py`): ⚡ stamina (physical), 🔷 mana (magic without an element: heals, wards, curses, summons, Explosive Brew) or 🍃 nature (anything with an element), 5 a point of AP it costs (healing x1.5), growing with level like the pools. Splat and Defend are free. Pools refill a little each round and 10% on a Defend; stamina and mana carry over between fights (hourly, camps, rest stops), nature starts each fight half full. Arcane potions refill mana, Renewal nature; packs and autonomy use them. Monsters have 100 of each.  *Done when:* met; `tests/test_resources.py`.
- [x] **109. Action points, several actions a turn** — +3 AP a turn, saved up to 6; a plain skill costs 3, heavy ones 4-5, big area skills 6 (two turns: no more opening wipes), buffs 2-4, Defend 1 (ends the turn). Saved points buy two actions in one turn; End turn saves them in fights you lead. Cooldowns cut to "not twice a turn"; once-a-fight skills stay.  *Done when:* met; fights now last ~5-7 rounds instead of 2-3 in the balance harness.
- [x] **110. The AI and the balance pass** — the AI scores attacks per AP, saves up for a big skill (bracing with a Defend meanwhile), allows itself one buff a turn and only with a blow still to come, and no longer lights a weapon its foes resist. Spar stalemates now look at the pools too, and at the pace of the fight. Classes 54-76% at level 30 (§ 7), the climb stays smooth, floor 100 still needs the ego cap (legendary ~141 without gear).  *Done when:* met.
- [x] **111. Arena and Guide for resources** — each card shows ⚡ 🔷 🍃 bars and gold AP dots (foes too, so a big attack shows coming), skill buttons show AP and pool cost and are greyed with the reason when out of reach, End turn (save N AP) and Defend are on the bar; the slime card shows mana; the Guide explains pools, action points and cooldowns.  *Done when:* checked at desktop and phone width.
- [x] **2. More specialization paths** — three new class paths into archery, each with a signature skill and a capstone: Medic+archery = Dawn Archer, Necromancer+archery = Plague Archer, Rogue+archery = Nightstalker (12 hybrids now). Three-way hybrids, evolving specializations and slimes asking for jobs are left as later ideas.  *Done when:* met; `tests/test_hybrids.py` covers resolution, skills and capstones.
- [x] **3. Spell mutation** — fused spells change form at set mastery levels (`spells.MUTATIONS`, effects from `fx.py`): stage 1 at required mastery +1, stage 2 at +3; heal/guard fusions share purifying forms. Academy lists the forms; the slime card marks the stage with ✦.  *Done when:* met; `tests/test_mutation.py`.
- [x] **4. Enemy resistances and elemental floors** — monster families are weak to / resist several elements (`bestiary.FAMILY_TRAITS`, `elements.matchup`, x1.5 / x0.7); every sixth non-boss floor from floor 3 is elemental (`dungeon.is_elemental_floor`): its terrain boosts one element +25% and dampens the opposing one -20%, for both sides.  *Done when:* met; intel (fully scouted floors list weak-to / resists, elemental floors name their element), Guide and `tests/test_resist.py`.
- [x] **5. Floor modifiers and shops between floors** — six floor modifiers (`modifiers.py`: Poison Fog, Darkness, Thin Air, Brittle Ground, Bloodlust, Sacred Spring) built from fx buffs/debuffs and poison, drawn from the seed on ~1 in 3 non-boss floors and revealed by scouting at 40%; wayside stops on floors 3, 8, 13 ... with a safe rest and a four-item shop (one-fight boons).  *Done when:* met; `tests/test_modifiers.py`.
- [x] **6. Retreat mid-descent** — `Game.retreat`: the one costed way out mid-segment (purple gel 2 + 1 per 5 floors, 12 morale each, stamina drained, 35%+ ambush that can kill). Cleared floors stay cleared; re-entry is from a checkpoint. The free exit after a boss is unchanged.  *Done when:* met; web button with confirm, CLI [r], Guide, `tests/test_reinforce.py::TestRetreat`.
- [x] **7. Several delves at once + rescue parties** — any number of parties can be in the Descent, a rescue or other expeditions at once, each with its own live timer (`tests/test_rescue.py::TestSeveralDelvesLive`); scouts that overrun their budget are stranded for 24h (`Game.stranded`) and a rescue party (`Game.rescue`, food + (4 + floor) hours, ambushable) can bring them home, else they are lost.  *Done when:* met.
- [x] **8. Formations and front/back rows** — every combatant stands in the front or back row (`Slime.row`, "auto" = casters and archers at the back; monsters by role): melee single-target blows reach only the front row while it stands (arrows, spells, area attacks and backstabs reach anyone), the back row takes x0.8 damage and a melee fighter there hits for x0.75. Set per slime on the party card and in Orders; the manual arena draws the rows and offers only reachable targets.  *Done when:* met; `tests/test_rows.py`, Guide.
- [x] **9. New classes: Bard, Paladin, Alchemist, Druid** — four archetypes with 4 rarity skills, an evolution skill, 2 capstones and star attributes each.  *Done when:* all four pull, level, fight and appear in the Guide.
- [x] **10. Construction time and the Hatchery** — upgrades take game time; a Hatchery building (the Pantry now lives in the Kitchen).  *Done when:* upgrades show in the away bar and the Hatchery has effects.
- [x] **11. Gear set bonuses** — bonuses for matching sets.  *Done when:* shown in Armory and slime card, balanced.
- [x] **12. Keeper achievements, titles and respec** — achievements list, titles, skill respec.  *Done when:* People > Keeper shows them and respec costs something.
- [x] **13. Imbue statuses and revival items** — e.g. Barbarian fire-axe imbue as a timed status; consumable resurrection.  *Done when:* both use fx and are tested.

### Content

- [x] **15. Campaign chapters from `STORY.md`** — story beats at floors and boss clears.  *Done when:* chapters trigger from data and are readable in game.

### Platform

- [x] **14. Named dungeon registry** — dungeons defined as data.  *Done when:* Descent, Pit, Rift and Quarry load from definitions and a new one can be added without code.
- [x] **16. Daily free pull on the real clock** — in both time modes, with offline catch-up.  *Done when:* the pull resets by wall clock everywhere.
- [x] **20. PWA manifest and service worker** — installable offline play.  *Done when:* installs on iPhone and Windows and works with no network.
- [x] **23. Mod loader (`plugins/`) with docs** — documented plugin API with an example.  *Done when:* an example plugin adds a class, a skill and an enemy.
- [x] **26. Occupations (jobs for slimes at home)** — slimes take a non-combat job in town: Chef (cooks meals that fill needs or give temporary buffs), Blacksmith (repairs, upgrades and forges gear), Trainer (coaches others' proficiency and sparring style), plus room for more (Herbalist, Scout, Librarian). Jobs run on the away clock, use the slime's stats and gain their own job levels; a working slime is not free for the Descent. Decided: jobs are **switchable**, done **in town**, **no wages** - the point is to make non-combat slimes useful. Reworked: appointments are made inside each building's own screen. Three trainers (sword/archery/magic, 2★+) in the Training Grounds, librarian in the Library, blacksmith (mends, forges weapons/relics slowly) in the Armory, brewer in the Alchemy Lab, chef (recipes, pantry, hunger counter) in the Kitchen, medic doctor in the new Hospital; 3-hour shifts with a bonus; idle chef/blacksmith/brewer/doctor forage for a shift and can be called back; Rest Area restores energy fast but HP at base rate. Idle slimes with no party forage on their own. Still open: whether job skill decays like proficiency.  *Done when:* at least Chef, Blacksmith and Trainer can be assigned in the web UI, show in the away bar, produce their output, persist in saves and are covered by tests and the Guide.
- [x] **27. Descent reinforcements and limited camping** — a party camping on floor N can be joined by another party that has cleared the floors below; they fight together. A 5-star mage proficient in two elements can instead *call* reinforcements straight to the floor for purple gel (cost +1 per 5 floors). Camping time is limited by the scout percentage and the floor (floor 3: 3 hours); there is always a chance of ambush while camping, and it drops when the floor below starts to clear (a reinforcing party is on the way).  *Done when:* a second party can reach a camping party and the two fight as one; the mage call works and costs gel; camp length and ambush chance follow floor and scout %; tests cover each rule.

### Interface

- [x] **18. CLI turn prompts for manual battles + optional flee** — terminal manual fights.  *Done when:* `main.py` can fight a wave simulation by hand; flee decided and documented.

### Quality

- [x] **21. Balance pass with a simulation harness** — extend `tools/playtest.py` to Pit depths, rarities, skills and capstones.  *Done when:* a report covers each system and numbers are tuned in `config.py`.
- [x] **22. Localisation** — string catalogs and a language switch.  *Done when:* UI, logs and Guide can be switched to a second language.

### QA report (phase 1) — from the QA and mobile planning report (https://claude.ai/artifact/4YYjeph6PAC4xW9A1qdHry, tested at commit 3cd06d8)

- [x] **34. C1 (critical): a bad save locks players out of the static build** — validate saves in `Game.from_dict`, catch every load error, offer start-fresh / restore-backup instead of a traceback.  Done: `Game.check_save` refuses junk (wrong shapes, newer format, negative time, absurd wallet) with a `SaveError`; `from_dict` can only raise `SaveError`; the session reports any stray error instead of dying; the page shows "Your save could not be loaded" with restore-backup / copy / import / start-new (the damaged save is kept), and a rotating backup is taken every five minutes of play.  *Done when:* met; `tests/test_save_safety.py` and a browser check.
- [x] **35. M1: reloading during a manual battle undoes permadeath** — `Game.flow` is memory-only.  *Done when:* reload mid-battle cannot revive dead slimes or refight the floor.
- [x] **36. M2: shown odds do not match the code** — purple is x3.57 not x5 and boosts uncommon; star odds and the 3-star minimum are not shown; Favor covers all ten pulls; README, `gacha.py` docstring and `docs/SDD.md` list old rates.  *Done when:* exact odds per pull button are shown and every doc agrees with the code.
- [x] **37. M3: free pulls repeat without limit** — the daily pull follows game days, which are free to skip; live mode can be gamed with the device clock.  *Done when:* one free pull per real day in both modes (see task 16).
- [x] **38. M4: two tabs overwrite each other (static build)** — last save wins.  *Done when:* a second tab is detected and warned or shares one game.
- [x] **39. M5: Import replaces the colony without asking** — any JSON loads as an empty colony.  *Done when:* import confirms, validates the file and backs up the current colony first.
- [x] **40. M6: failed saves are silent; no offline support** — storage errors are swallowed; no manifest or service worker.  *Done when:* a visible warning appears when saving fails and the page works offline (see task 20).
- [x] **41. M7: waiting gets very slow in big colonies** — `_healer_aura` rescans and recomputes `max_hp` per healer (+1 day: 0.4 s at 100 slimes, 11 s at 500).  *Done when:* +1 day under 1 s at 250 slimes in native Python.
- [x] **42. M8: every action sends and stores the full state and save** — 0.95 MB at 200 slimes; pull count unbounded.  *Done when:* replies carry deltas or are bounded, saves are written on a timer/pause, and pull count is capped.
- [x] **43. M9: time controls and active tab scroll out of view on phones** — header snaps back after each action.  *Done when:* the +1h/+4h/+1 day buttons and the active tab stay reachable at 375 px.
- [x] **44. M10: toast messages block taps** — they accept taps and cover the pull buttons.  *Done when:* toasts let taps through and sit clear of the main buttons.
- [x] **45. M11: slimes cannot be opened from the keyboard; dialogs lack roles** — slime cards are plain divs.  *Done when:* cards are focusable and open with Enter, dialogs have `role="dialog"` and trap focus.
- [x] **46. Minor bugs m1-m9** — Android back, light-theme contrast, star screen-reader text, small tap targets, constant animation, unguarded `syncLive`, no new-game backup, odd saved numbers, unchecked spell names.  *Done when:* each is fixed or consciously declined.

### Mobile (phase 2) — Capacitor route, from the QA and mobile planning report

- [x] **47. Mobile M1: mobile UX** — 44 pt / 48 dp targets, fixed time controls (the tab bar stays at the top: nine tabs scroll sideways and sit under the header; a bottom bar would cost a second row beside the time controls), scroll positions kept, safe areas, Android back, purple ten-pull confirm.  *Done when:* the game is comfortable on a 375 px phone.

### Slime minds (§ 5) — behave like people; harness `tools/minds_sim.py`

- [x] **53. Behaviour harness (T15)** — colony, legendary, recovery and grief scenarios with targets; `tests/test_minds.py` runs a small version.  *Done when:* met.
- [x] **54. Feuds cool off (T1)** — self-mending, apologies, friends make peace, time apart after a brawl, at most two brawls then a cold war.  *Done when:* met (68 brawls in 45 days hands-off, was 1,054).
- [x] **55. Feelings return to a baseline (T2)** — trait baselines, contentment over days, needs simmer but never boil; the feelings' dice are saved.  *Done when:* met (everyday joy about 9, was 0).
- [x] **56. Care makes friends, not rivals (T4)** — a failed talk means not yet, making up counts towards friendship, calmer trait odds.  *Done when:* met.
- [x] **57. Legendary outcomes (T3)** — 14-day record, settled / peace / cog / despair, 70% Keeper share, deepening despair, leaving with permission.  *Done when:* met.
- [x] **58. Goals people actually have (T7)** — a weighted pool (master a style, befriend, court, protect a mentee, explore, craft, rest, praise); grudges one candidate among many.  *Done when:* met (0-2 of 20 slimes want revenge, was 9-18); slimes at home or at a post grow closer, not only idle ones at noon.
- [x] **59. Meaning for every slime (T5)** — the record's purpose for all slimes, a Praise action, burnout for non-legendaries.  *Done when:* met (meaning.py: every slime keeps a week; an unseen worker burns out, a praised one does not).
- [x] **60. Grief that lasts and comes in waves (T6)** — tied to the "lost" memory, 1-3 weeks, reminders, the Memorial gathering.  *Done when:* met (grief.py: about 17 days alone, 7-8 with a friend and daily talks; anniversaries and places bring it back; gatherings at the Memorial Pond).
- [x] **61. Coping styles (T8)** and **friends comfort each other (T9)** — visible actions when a bad feeling passes 50; cuddle lines as a daily summary.  *Done when:* met (coping.py: nine styles by personality, friends cheer each other up, moods spread in parties away, cuddles summed up daily - at most 1 line a day, was up to 85).
- [x] **62. An inner voice that remembers (T10)** — talk lines from memories, goals and causes for every slime (legendaries already never repeat within a week).  *Done when:* met (voice.py: grief, the strongest memory, the goal, burnout or a good stretch, then a feeling; no line twice in a week for any slime).
- [x] **63. Daily rhythm and hobbies (T11)** — day parts, shared meals, hobbies by trait.  *Done when:* met (routine.py: meals together at 8, 13 and 19, evening hobbies at 20; idle time is not variety; praise breaks the grind).
- [x] **64. Relationship texture (T12), appraisal (T13), rituals (T14)** — bonds fade without time together, jealousy, apologies, per-trait reactions, hatch days.  *Done when:* met (relationships.py fading and jealousy, apologies for grudges, kind slimes forgive sooner, appraisal.py, rituals.py: hatch days, anniversaries, feasts).
- [x] **65. Why it feels this way (T16)** — top causes per feeling, a colony mood summary (the legendary card already shows its outcome and record).  *Done when:* met (emotions.note_cause and causes(); reasons under each feeling; Colony mood panel).
- [x] **66. Troublemakers and the Keeper's shadow** — the zero-cost rule for removing a troublemaker held up against the new minds: no grief beyond the partner's and best friend's half grief, a fair test (fought with more than 5% of the colony in 30 days, at least 2 slimes; snapped-at slimes not blamed), relief for its foes, fewer quarrels for a while after a removal (fear), and respect after the Keeper's talks.  *Done when:* met (zero morale and stress, half grief for partner and best friend only; quarrels x0.69-0.83 over the first 3 days after a removal, about half on day one).
- [x] **67. Descent strike forces** — a floor takes 1-5 parties by its place in the segment (1, 6, 11: one; 2, 7, 12: two; ... boss floors 5, 10, 15: five), chosen in a Strike force list on each party's Descent card; a mage's call adds one more beyond the limit.  *Done when:* met (`Game.force_cap` / `force_limit`, refused beyond them; the fight stays the turn-by-turn simulation).
- [x] **68. No waiting after a fight led by hand** — Descent floors and wave simulations fought by hand leave the party ready at once.  *Done when:* met (`Game._by_hand`; switching to auto halfway brings the wait back; the Pit's daily session budget is unchanged).
- [x] **69. Trainer rules** — a trainer must fight in the post's discipline (or have a natural knack for it) and only speeds up pupils whose own proficiency is lower.  *Done when:* met (`jobs.teaching_prof`, `trainer_bonus(pupil)`; the appointment list shows why a slime cannot hold the post).
- [x] **70. Call back from anywhere** — resting, foraging, hunting, studying and posted slimes show what they are doing and get a Call back button on cards, rows and in the Parties tab.  *Done when:* met.
- [x] **71. Pit and Rift sessions look after their party** — a Pit session in the web game (hours paid afterwards) killed a party of exhaustion because only HP and stamina were rested; now the session eats, sleeps and stops before anyone is exhausted.  *Done when:* met (`Game._field_hours`, `_field_meals`, `_needs_camp`, `_field_unfit`; the colony's tick leaves a session party's needs alone; reproduced and fixed with auto-care off in timed and turn mode).
- [x] **72. No taking command in the Pit** — the Pit is a farm and always fights automatically.  *Done when:* met.
- [x] **73. Trainers sharpen too** — each lesson that helps a pupil gives the trainer +0.15 proficiency.  *Done when:* met (`jobs.lesson`).
- [x] **74. Send several groups at once** — the Rift, Quarry and places share one sender: collapsible Parties and Individual slimes (search, class filter), many groups in one go, each its own expedition.  *Done when:* met (`send_groups`; at most 12 groups; a group that cannot go stays home).
- [x] **75. Calling slimes back for a trip** — busy slimes (resting, foraging, post, hunt, drill, asleep) can be picked and are called away at a cost (-6 morale, +12 anger); under 10% energy hidden, refusers greyed; expeditions now enforce refusals.  *Done when:* met (`Game.pull_in`, `recall` on Rift, Quarry, places, Pit and Descent entry).
- [x] **76. Trades on the slime** — the slime's detail panel lists every trade it has worked with its level and progress to the next, and cards show the post's level ("Doctor L3").  *Done when:* met.
- [x] **77. Guard against dropped buttons** — a page-wiring test checks that every button has a handler and every command the page sends exists (task 70-75's edit had dropped 17 handlers, among them Grant for requests, Talk and Praise).  *Done when:* met (`tests/test_web.py::TestUiWiring`).
- [x] **78. Dungeon time dilation** — time inside a dungeon runs faster than the lobby's, place by place (`Place.dilation`, 3.0 for the Descent, Pit, Rift, Quarry, Mossy Burrows, rescue and wave simulations; 1.0 for scouting, hunting, foraging, posts, drills, spars and stranded scouts). An activity of H dungeon hours costs the lobby clock ceil(H / rate), at least 1; the party inside burns food, energy and stamina and bonds at the dungeon rate; the live clock no longer speeds up when a party leaves.  *Done when:* met (`Game.lobby_hours`, `_spend(hours, kind)`, `NeedsEngine.scale_fn`, `_away_bonds`; the screens show "3h inside ≈ 1h here").
- [x] **79. Tailwind hastens rescues** — a slime that has mastered the wind element to the top level earns the Tailwind passive skill and shortens a rescue trip by 25% (up to 50% with two); an ordinary mage does not.  *Done when:* met (`passives.py`, `Game.rescue_speed`; passives show on the slime's Fight tab, locked ones with what it takes).
- [x] **80. Mages a little rarer in pulls** — pull weight 0.85 against 1.0 for the other magic classes.  *Done when:* met.
- [x] **81. Camps heal and rest in every mode** — a Pit or Rift session camp in turn mode no longer skips the sleepers' healing (the session now mends its own party), and a Descent camp in the web game restores energy as well as HP.  *Done when:* met (`Game._camp_hour`).
- [x] **83. Gear and relics told apart** — the two screens use different words (gear is *sold back*, a relic is *broken down*), the clashing names are changed (gear Wooden Bow, River Pebble, Dawn Shard; relics Wayfarer's Recurve, Gnarled Rod), and the Guide explains gear versus relics and how to get armor.  *Done when:* met (display names only: saves are unaffected).
- [x] **84. Eight more elements to fuse** — Mist (steam + wind), Geyser (steam + earth), Ash (lava + wind), Clay (mud + fire), Glass (sand + fire), Quicksand (sand + water), Glacier (ice + water) and Thunderstone (lightning + earth): tier-3 elements, each with its own two spell forms; the ones with three basics in them need all three mastered (the weakest component counts).  *Done when:* met (`elements.py`, `spells.MUTATIONS`; 21 recipes now).
- [x] **82. Passive skills** — 28 passive skills earned by mastering something, shown on the slime's Fight tab (earned first, locked ones grouped with what it takes): an element at the top level (Tailwind: rescue trips shorter; Hearth: camp healing; Wellspring: less food and energy burned inside; Bedrock: ambush damage), a trade at the top level (output +25%; Distiller: extra potions; Master Trainer: stronger teaching), class proficiency 100 (the gold star: one personal combat perk per class; Dual Mastery with the teal star), a fighting style at level 10 (three), and ties (Soulbound, Heart of the Party: party synergy).  *Done when:* met (`passives.py`; the Guide lists them from the data; more can be added by data alone).
- [x] **85. Gentle Keeper badges** — the game is meant to need merging and destroying; a milestone floor (10, 20, 30, 40, 50) first cleared with few slimes sacrificed earns a gold, silver or bronze medal (limits per floor in `config.GENTLE_FLOORS`), and the first gold the title "the Gentle".  *Done when:* met (`Game.sacrifices` counts merges, chamber destroys and ego fusions; `Game.milestones` keeps the count at each first clear; colonies saved before the count earn none; People > Keeper shows the medals, the merge screens how many more sacrifices the next medal allows).
- [x] **86. Lighter replies (first step of task 48)** — every reply carried all 28 passive descriptions for every slime (6.8 KB a slime, 64% of the state); now the definitions travel once and each slime only the keys it has earned. At 120 slimes a reply went from 1.8 MB to 1.0 MB.  *Done when:* met (`state.passive_defs`, `slime.passives` as keys).
- [x] **87. Mossy Burrows works again; the wave simulation calls members back** — every won fight in a place with its own loot table (Mossy Burrows) ended in an error since 14 October (the loot loop reused the name of the session's result); the wave simulation now offers to call back members who are resting, at work or foraging, at the usual morale cost, instead of refusing.  *Done when:* met (tests send a party through every built-in expedition place and win a Mossy Burrows fight).
- [x] **88. Clickable first-game tour** — a new colony opens an 18-step tour that lights up one real control at a time (the Well, the free pull, ten pulls, a slime's card, a new party, Fill, the Descent, the time bar, Merge & destroy, the Guide) and moves on when it is clicked; Next skips a step, Skip tutorial ends it, the choice is remembered in the browser, and Menu > Tutorial replays it.  *Done when:* met (played through in Chromium at desktop and phone sizes with no page errors).
- [x] **89. Relics and gear tidied** — relics had three screens (Armory & relics, Merge & destroy, the Rift) and a big card each; now Town > Relics lists every relic, in the vault and worn, as one line (filter by where and slot, sort by rarity, level or wear) that opens for all its actions: equip (✓ marks the classes it suits), level, ascend, repair, merge another into it, break it down, fuse an ego. Town > Armory (gear) has the shop and the spare gear (equip, sell back, merge) with the blacksmith folded below. A slime's Gear tab shows each relic slot and equips straight from the vault. Merge & destroy is about slimes only.  *Done when:* met (every action clicked in Chromium at desktop and phone sizes).
- [x] **90. Training on the slime's card; trainers in the Academy** — a Train tab on the slime card holds its proficiency drill, a spar against a chosen partner, element study and spell learning (spells it cannot learn yet are greyed with the reason). The Academy's first screen is Facilities & trainers: each discipline's yard, arena and trainer post together, plus party training and party sparring.  *Done when:* met.
- [x] **91. Parties fold to a summary** — each party on the Parties tab is a fold-out card; folded, it shows its status (in the Descent and on which floor, away with the time left, busy or resting at home, ready, not full), the members' faces, and one line with the leader, party power, synergy, health, average morale and any trouble (hurt, needing care, who refuses). Open all / Fold all; a lone party starts open, and a card stays open while you use it.  *Done when:* met (checked in Chromium at desktop and phone sizes).
- [x] **92. What a slime is doing, on its head** — every slime figure carries a small badge on its head: its post (a chef's hat for the chef, the post's emblem for trainers, the librarian, blacksmith, brewer and doctor), the dungeon it is in (Descent, Pit, Rift, Quarry, Mossy Burrows, scouting, rescue, wave, stranded), hunting, studying, the Rest Area, the hospital or asleep; nothing when it is simply at home. Two signs share one badge where both matter: a book with the style being trained (⚔️ 🏹 🔮) for a drill, a spar or a party drill, a book with the element for element study (🔥 💧 🪨 🌪️), and the post's sign with a basket for a worker out foraging (the spar's style is now kept with the trip). A folded party's faces open the slime's card without opening the party, and an opened party lists its members as rows (state, health, call back, row, remove) instead of drawing the faces a second time; its status counts who is at work, out, studying or resting rather than showing one member's job.  *Done when:* met (checked in Chromium at desktop and phone sizes).
- [x] **93. The Deep Hollow: floors 51-100** — below the Parched King the Descent goes on to floor 100 with ten more bosses (the Throne Wyrm ... the Dry Mother) and ten terrain mixes. Each floor below 50 is built for slimes two levels stronger (floor 100 for level 150) and grows harder again by x1.03 a floor: exponential. Simulated without gear, a common party cannot pass floor 70 and a legendary one needs about level 160 for floor 100. Floor 50 still ends chapter 5 and opens the Deep Hollow; chapters 6-7, two achievements and Gentle Keeper limits to floor 100 follow.  *Done when:* met.
- [x] **94. Long wave grinds** — the wave simulation runs up to 100 waves (days) against monsters up to level 150, comes home early once a member ends a wave below a health line you pick (default 30%), and waves led by hand cost no time (the timer after a manual win is gone).  *Done when:* met.
- [x] **95. Ego ascension to level 150** — slimes stay capped at 100; a legendary wearing an ego relic in all three slots grows to 150 (the slime card says how many ego relics it still needs).  *Done when:* met.
- [x] **96. More gear and relics, in tiles with windows** — 19 more relic bases (every class has a weapon, an armor and a charm made for it), five more relic mods (evasion, guard, regeneration, magic resistance, spell power), ten more gear pieces and two more sets. Relics and spare gear are grids of tiles framed by rarity or tier; a relic's window shows its upgrade path (level, stars, rarity, ego) with what each step needs and what is missing (the reason a rarity could not be raised: Armory level 5), a gear window equips, sells back or merges. Guide: relic upgrading and mods.  *Done when:* met.
- [x] **97. Each class names its spells** — a barbarian's Ember is Fire Blaze, a ranger's Fire Arrow, a bard's Burning Ballad, a druid's Wildfire Seed; casters keep the Library's names, fused spells with automatic names follow the style, spells the Keeper named keep theirs. Only the name changes.  *Done when:* met.
- [x] **98. A manual fight on one screen, animated** — the arena fits the window with the actions pinned at the bottom (no scrolling to choose an action and a target; big parties scroll only the field and bring the target into view), compact cards with the slimes' own figures, and every action animated: spells fly as their element, blows burst and shake, drains flow back, heals sparkle, guards pop, dodges slip aside, crits shake the arena.  *Done when:* met (a whole fight played by hand in Chromium at desktop and phone sizes, five and fifteen slimes).
- [x] **99. Rations and camping on long wave trips** — a wave trip lives like a farming session: hungry members eat (a cooked dish, else a ration; a trip packs at most 66% of the food stores), the party camps when tired, hurt or winded, and it comes home when the rations are gone and someone is hungry. Simulated: 100 waves on 25 rations and 67h of camping, nobody lost; with 10 food it packs 6 and turns back after wave 46.  *Done when:* met.
- [x] **100. Gear to tier 5; autonomy keeps gear and relics** — six tier-4 and six tier-5 pieces and three sets (merge-only; the Armory sells 1-3; the Deep Hollow drops tier 4 on 51-75 and tier 5 below). With autonomy on slimes take clearly better spare gear, level the relics they wear and merge spare gear up a tier, never taking a stock below 34% of the most ever held.  *Done when:* met.
- [x] **101. Skills grouped, animated by kind; the fallen shrink** — manual-fight skills are grouped (🎯 single, 💥 area, 🌀 debuff, ✨ buff, 💚 heal); area attacks sweep the whole side at once, buffs rise gold, hexes swirl purple, wards shine, summons pop in; defeated units shrink to a struck-through strip at the bottom of their column (a revived one returns full size); a fight won or lost by hand plays its last blows and a Victory/Defeat banner before the report.  *Done when:* met (played by hand in Chromium at desktop and phone sizes, 5 and 15 slimes).
- [x] **102. Buildings to level 10; the Reliquary and the Relicsmith** — every building climbs to level 10 (levels 6-10 add half as much for the hatchery refund and barracks; the Alchemy Lab stays at grade 5 and improves its odds; the Armory sells tier 4 from level 7 and tier 5 from 9). The new Reliquary governs relics: a star needs it as high as the relic's stars; rarity needs level 3 (uncommon), 5 (rare), 8 (epic) or 10 (legendary). Its Relicsmith mends and forges relics; the Blacksmith forges gear only. Old saves start the Reliquary at their Armory level.  *Done when:* met.
- [x] **103. Cold Storage** — a new building keeps cooked dishes: 8 more pantry servings a level, 3 dishes a level carried on each trip (eaten before raw rations), and two finer dishes (Smoked Fish Platter at 2, Royal Banquet at 4).  *Done when:* met.
- [x] **104. Supplies in fights led by hand** — hungry and tired party slimes show 🍖 / 😴; Feed (a packed dish, else a ration), Stamina potion (from stock: breath back now, energy up) and Camp (before the next wave, or after the floor in the Descent), none costing a turn.  *Done when:* met (played in Chromium).
- [x] **105. Gentle Keeper limits leave room for ego fusions** — below floor 50 every limit also grows with the party size by the ego fusions an endgame party needs (3 per slot by floor 100): gold on floor 100 is 50, 65 or 80 for parties of 5, 10 or 15.  *Done when:* met.
- [x] **106. Packs for the trip; forged relics are common** — a party packs before it enters the Descent or a wave trip: raw rations, cooked dishes (up to the Cold Storage allowance, several kinds) and potions, chosen in a Pack panel or packed by the game (best dishes first, rations for the trip, a stamina potion each). Packed items leave the stores and leftovers come home; inside nothing comes from the colony. Automatic fights eat and drink from the pack best first; in a fight you lead you hand out an item to one slime or to everyone who needs it (this replaces feeding from the colony). The Relicsmith forges only common relics.  *Done when:* met (packed, handed out and checked in Chromium: the colony's food stayed untouched).
- [x] **107. Spar stalemates end in a draw** — a duel or a party spar in which nobody's HP has moved by more than 5% of its maximum over 10 rounds (two healers, two walls) stops as a draw: both get the loser's style XP, a drawn Vice Keeper challenge leaves the post where it is. A spar that is still moving keeps going to the round cap and is decided on points as before.  *Done when:* met.

### After floor 50 (art and sound)

- [x] **17. Animated battle arena** — replace `ARENA.render`.  *Done when:* units animate and statuses show without touching rules.
- [x] **19. Art pass: sprites, animated slimes, sound** — replace the CSS blobs, add sound effects.  *Done when:* every slime class and rarity has art and the main actions have sound.

## 4. Milestones

### M0 — Foundations (docs & scaffolding)
- [x] README
- [x] Story / lore (`STORY.md`)
- [x] Software design document (`SDD.md`)
- [x] Roadmap (this file)
- [x] Package skeleton, registry, config

### M1 — Core model
- [x] Slime, Stats, Needs, Personality
- [x] Archetype registry + 6 starting classes
- [x] Ability registry + built-in abilities
- [x] ResourceManager
- [x] JSON save / load

### M2 — Gacha
- [x] Rarity tiers + rates
- [x] Pity system (epic 10 / legendary 50) - built, then switched off so the stated rates are honest (`config.PITY_EPIC = PITY_LEGENDARY = 0`)
- [x] Single and ×10 pulls
- [x] Rarity/class stat scaling with per-slime variance

### M3 — Living slimes (AI)
- [x] Maslow needs engine (energy, food, safety, belonging, esteem)
- [x] Sleep cycle (auto-sleep / wake / manual)
- [x] Feeding (auto & manual)
- [x] Mood → power multiplier
- [x] Personality traits
- [x] Internal conflicts + mediation
- [x] Behaviour stances (attack / heal / defend / explore)

### M4 — Activities
- [x] Auto-hunt zones and timed hunts
- [x] Hunt rewards (gel / food / essence) + XP
- [x] Turn-based battle system with abilities, statuses, summons
- [x] Enemy registry + difficulty tiers
- [x] Battle loot & XP

### M5 — Growth
- [x] XP / levels
- [x] Ability unlocks by level
- [x] Evolution stages (Essence cost)
- [x] Merge with % XP transfer

### M6 — Interface & quality
- [x] Text menu UI
- [x] `--demo` scripted tour
- [x] Unit tests
- [x] Seeded determinism

### M7 — v0.2 rules update
- [x] Permadeath (starvation, hunts, brawls, battle) + graveyard / Memorial Pond
- [x] Colony grief on death
- [x] Rarity rates 90 / 9 / 0.9 / 0.09 (now 90 / 8 / 1.9 / 0.09 / 0.01 with the uncommon tier, M16)
- [x] 1–5★ rating, exponential falloff, steeper for higher rarity
- [x] Two gel currencies: white and purple (10 per pull, either)
- [x] Purple gel boosts rare odds (×5 weights on everything above common; exact odds on the Gacha tab since the QA pass)
- [x] Purple gel rare in hunts/dungeons (bosses best)
- [x] One free pull per game day
- [x] Fixed-size parties (multiple of 5), multiple parties, party hunt/battle
- [x] Save v2 with migration from v1
- [x] Tests for all of the above

### M8 — Dungeons
- [x] Rename currencies back to gel: white gel (common) / purple gel (rare)
- [x] Main dungeon "The Hollow Descent": endless floors, compounding difficulty, permadeath
- [x] Boss every 5 floors (Hollow Warden, then Parched King cycles) + first-clear purple-gel bounty
- [x] Floors cost game time; you can replay cleared floors
- [x] Grinding dungeon "The Gloop Pit": 5 depths scaled to party level, no permadeath, full XP per survivor
- [x] Multi-run grinding with optional auto-rest
- [x] Party rest command
- [x] Save v3 (`main_floor`), migration of old currency names
- [x] Tests for both dungeons

### M9 — Academy, elements & spell fusion
- [x] ~~Solo training grounds~~ (replaced in M10 by sparring)
- [x] Four basic elements + 13-element fusion tree (data-driven recipes)
- [x] Elemental wheel in battle (weakness / resist)
- [x] Elemental mastery from 3★, any class; slots + caps by stars; mage perks
- [x] Library: study elements, tier-1 spells, learn / forget, 4-spell limit
- [x] Spell lab: fuse two spells into a new (nameable) spell; success odds, costs, backfire
- [x] Discovered spells shared via the Library
- [x] Casting builds mastery; non-mage imbuing (attack-scaled spells)
- [x] Save v4 (custom spells, mastery, training)
- [x] Tests (32 new)

### M10 — Sparring, rest, buildings, bonds
- [x] Training reworked: sparring duels develop a fighting style (no XP, separate from the Gloop Pit)
- [x] Non-lethal duels: the loser drops to 1 HP
- [x] Three arenas and styles: Swordsmanship / Marksmanship / Spellcraft with combat perks
- [x] Rest Area: heals to full, capacity + speed by level, auto-admit for the wounded
- [x] Upgradable buildings: Rest Area, Training Grounds, Library, Barracks
- [x] Library levels: spell slots, study speed, research odds, Restricted Section (tier 3)
- [x] Bonds between slimes (sparring, battles, mediation, quarrels)
- [x] Compatibility score + party synergy (±10 % power)
- [x] Morale / fight readiness (power ×0.85–1.15, freezing when broken)
- [x] Council: keep-or-sacrifice ranking + merge suggestions with colony-morale cost
- [x] Merge changes: compatibility swings XP, bonds inherited, colony mourns
- [x] Save v5 and ~40 new tests

### M11 — Commitment, intel & consequences
- [x] Merging/sacrificing lowers morale (target, bystanders, friends) with compounding **sacrifice stress**
- [x] Hollow Descent in 5-floor segments: **no exit** until the boss falls or the whole party dies
- [x] Permanent death in the Descent; short-handed parties continue; in-dungeon camping with ambushes
- [x] Exploration party scouting: knowledge grows with time in the dungeon (diminishing returns)
- [x] Staged intel (counts → types → boss → abilities → weaknesses), deterministic floors, intel power bonus
- [x] Gloop Pit as a committed session (all runs or whole party down); auto-camping
- [x] Pit defeat: XP loss, morale loss, gear dropped; synergy-based recovery; Pit lost-and-found
- [x] Equipment (weapon / armor / charm), Armory building, gear drops
- [x] Save v6 and 32 new tests

### M12 — Browser edition
- [x] JSON command API (`webapi.py`) with render-ready snapshot and error envelope
- [x] Local server (`serve.py`, stdlib only, localhost) with `/api` and static hosting
- [x] Responsive, themable UI (dark/light): colony, gacha reveal, parties, dungeons, academy, town, council, records
- [x] Battle report viewer, confirmations for irreversible actions, toasts and event log
- [x] Browser auto-save (localStorage) + export/import
- [x] Static Pyodide build (`tools/build_web.py`): same Python in the page, offline-capable
- [x] API / server tests (12) and browser smoke tests (Playwright, local)

### M13 — Rules revision: progress, checkpoints, scouting, classes
- [x] Leave the Descent only after a boss floor (checkpoints every 5); may also push on
- [x] Per-slime dungeon progress; a party's entry floor is limited by its least-travelled member
- [x] Several parties can be inside at once and re-walk the same floors; boss bounty once per boss floor
- [x] Scouting by floor range (1–10 floors): 100 % or the whole party is lost; hidden time variance; up-front supplies
- [x] Per-floor knowledge (scouting, or having walked the floor) and staged intel
- [x] Specialization: hybrid classes from cross-training (Battlemage and 11 more, incl. Dawn Archer, Plague Archer, Nightstalker)
- [x] Outlook: experience shapes the slime (Duelist, Grinder, Delver, Pathfinder, Forager, Scholar)
- [x] Save v7 with migration from v6; web UI + CLI updated
- [x] 29 new tests

### After the prototype: where the old "Future" list went
The list kept here until October 2026 is now tracked as numbered tasks (§ 2 and § 3). Shipped since: rescue parties and
several delves (task 7), construction time and the Hatchery (10), enemy resistances and elemental floors (4), spell mutation
(3), imbue statuses and revival items (13), named dungeon registry (14), gear set bonuses (11), floor modifiers and shops (5),
retreat mid-descent (6), real-clock daily pull (16), formations (8), Bard / Paladin / Alchemist / Druid (9), campaign chapters
(15), art pass (19), PWA (20), balance harness (21), localisation framework (22), mod loader (23), relationships and offline
progress (M18, M19). Still open: reaching floor 50 for real (task 1). Ideas without a task yet: three-way hybrids and
evolving specializations, and whether job skill decays like proficiency.

### M14 — Floor-50 content
- [x] Terrain system with element effects, hazards, crit bonus
- [x] Bestiary: roles, families, ~50 monster moves, 71 monsters
- [x] Ten bosses (floors 5-50), final boss completes the Descent
- [x] Unique, mixed-family floors 1-50 (no consecutive terrain repeats)
- [x] Daily-changing Gloop Pit (terrain + featured families)
- [x] Web UI: terrain/title per floor, Today's Pit panel, victory banner
- [x] Art & sound: class headgear, SVG avatars, synthesized sound effects (task 19, M21-M22)

### M15 — Relics & the Wayfarer's Rift
- [x] Adventure dungeon: 1-5 slimes, monsters at party average + 1
- [x] Relic drops with harsh rarity odds, stars, mods
- [x] Durability, repair, shatter into materials
- [x] Levelling, star ascension (Lv10), rarity ascension with a new mod (5 stars, Lv10)
- [x] Slime-relic compatibility
- [x] Salvage: higher level = better materials
- [x] Ego relics (5-star legendary relic + 5-star legendary slime)
- [x] Web Rift tab, CLI menu [w], tests

### M16 — Slime ascension & economy
- [x] Uncommon rarity (five rarities)
- [x] Rarity ascension with white gel (10 / 100 / 1000 / 10000)
- [x] Star ascension with ascension stones (10 / 100 / 1000 / 10000), stones merge 100 > 1
- [x] Starfall Quarry, side drops, boss hoards
- [x] Merge rework: collected XP + diminishing stat share (20% > 1%)
- [x] Destruction Chamber building
- [x] Stamina attribute, star attributes per class
- [x] Rarity skills per class (Moon Slash, Aura Blade, ...)
- [x] Weapon proficiency, three-family memory, favourite weapon, named weapons, slimes repairing gear
- [x] Potions: Alchemy Lab, grades 1-5, temporary boosts, stamina potion, herbs
- [x] Four coloured herbs, combination potions, terrain-driven herb drops
- [x] Slime autonomy: 66% of stocks usable without asking

### M17 — Emotions & awakening
- [x] Thirteen emotions with battle effects (anger +ATK -DEF, sadness -SPD ...)
- [x] Events, needs and traits drive feelings; they fade; own RNG
- [x] 5-star legendaries awaken: they realise they are code (accept / despair; reworked in M23 into settled / peace / cog / despair)
- [x] Autonomy covers relics, gear and brewing
- [x] Art & sound (task 19, M21-M22)

### M18 — Relationships, budding & the Keeper
- [x] Explicit ties: friend, best friend, rival, mentor/mentee, couple (daily review)
- [x] Ties affect synergy, pre-battle feelings, mentee XP and grief
- [x] Budding: couples have children; lineage and family tree
- [x] Keeper levels, XP sources with daily caps
- [x] 16 Keeper skills in 4 branches, 4 daily abilities
- [x] Web Bonds and Keeper tabs, CLI [y] and [h]
- [x] Keeper achievements / titles, skill respec (task 12, M21)

### M19 — Time dilation, calmer UI, booklet
- [x] No feeding / petting / sleeping / talking / potions inside dungeons
- [x] Live (wall-clock) time: home x1, dungeons x3, presets, offline cap
- [x] Dungeon activities keep parties away on the wall clock; floor clear time from depth, level and knowledge
- [x] (i) tooltips, death-only dungeon subheadings, eight tabs with sub-tabs, tabbed slime card
- [x] Guide tab (booklet of attributes, with what raises / lowers them)

### M20 — Manual battles
- [x] Steppable battle engine; each party slime acts on its own turn
- [x] Hollow Descent, Gloop Pit and skirmishes (not Rift / Quarry / sparring)
- [x] Switch between manual and auto at any time (whole fight, one turn, later Pit runs)
- [x] Mini battle arena in the browser (text; renderer isolated for later animation)
- [x] Town > Merge & destroy: manual merge of any two free slimes (with preview) and the Destruction Chamber
- [x] No mediation for quarrels involving a slime that is away
- [x] Commander's gifts (purple gel) for Descent and skirmish parties; potion slots 2-6 by stars
- [x] Relic merge, gear scrap and gear merge in Town > Merge & destroy
- [x] Battle effect mechanics (bleed, stun, mark, shield, revive, delay, ...) - step 1 of the 60-skill plan
- [x] 24 rarity skills rebuilt on the new mechanics + 6 evolution skills (rank II at the second evolution) - step 2
- [x] Pure capstones (12) with class proficiency and decay - step 3
- [x] Hybrid signature upgrades and 9 hybrid capstones, second proficiency, drift from pure to hybrid - step 4 (60 skills complete)
- [x] Rename slimes and parties; Vice Keeper (delegated mediation and care inside groups, never merge/destroy)
- [x] Party leaders; Vice Keeper organises multi-party hunts and leads the group; challenges for the post (Keeper approves, duel decides)
- [x] Quarrels only between slimes that share a place (both home, or one party away together); they wait while one is away
- [x] Big colonies: Colony shows the top 10 as cards and the rest as a compact searchable list
- [x] Training facility (solo drills in the Blade Yard / Archery Range / Mana Pool for class proficiency, no star requirement); mages, medics and necromancers pulled at 3+ stars; rarity ascension keeps earned elemental mastery (growth paused)
- [x] Drill tiers (Basic / Advanced / Master) unlocked by the Training Grounds level
- [x] UI: the slime icon (three dots in a triangle) is the menu button; compact one-row header and tabs stay pinned while scrolling
- [x] Slime body shape follows rarity inside the round rarity ring (dome, eared, droplet, crowned, royal crown with halo)
- [x] Appointments in each building's own tab: 3 trainers (Training Grounds), librarian (Library), blacksmith (Armory), brewer (Alchemy), chef (Kitchen, recipes + pantry), doctor (new Hospital); 3-hour shifts, idle workers forage and can be called back; Rest Area = energy, Hospital = health (TASKS #26)
- [x] Hunts & foraging sub-tab in Dungeons; hunts give class proficiency and party bonds, a one-hour Dewdrop Pond and rare side materials
- [x] Total power breakdown on cards and parties; 100 white gel fuse into 1 purple gel; Academy layout fixed (two even columns, no phone overflow)
- [x] Rescue parties for overdue scouts (stranded for 24h); several delves at once with their own timers
- [x] Emergency Retreat from the Descent mid-segment: purple gel, morale, a deadly-risk flight
- [x] Floor modifiers (fog, darkness, ...) and wayside stops with a rest and a shop between floors
- [x] Enemy weaknesses and resistances per family; elemental floors (3, 9, 21, 27, 33, 39) that favour one element
- [x] Spell mutation: fused spells take new forms as mastery grows (✦ / ✦✦)
- [x] Foraging: slimes with no party and nothing to do hunt by themselves (toggle in Town > Jobs)
- [x] Descent reinforcements: parties on the same floor fight together, 5-star mage call for purple gel, camping limited by floor and scouting, ambush relief as a party closes in (TASKS #27)
- [x] Rarity ascension needs level 100 and 5 stars; grounded slimes can be let out
- [x] Merge / destroy only for slimes at home or resting; Council suggestions skip slimes in the field
- [x] Star attributes survive rarity ascension (kept via star_peak), scale with the new rarity, +10% per extra star
- [x] Animated arena, CLI turn prompts; no flee, by decision (tasks 17 and 18, M21)

### M21 — Content and QA pass (19-21 October 2026, direct pushes and PR #21)
- [x] Day plans for posts (eight 3-hour shifts, if-rules); reports held until the party is back; council mediation on top
- [x] Formations: front and back rows (task 8)
- [x] Bard, Paladin, Alchemist, Druid (9); timed upgrades and the Hatchery (10); gear set bonuses (11); achievements, titles, respec (12)
- [x] Imbue status and Phoenix Feather (13); named dungeon registry and Mossy Burrows (14); campaign chapters (15)
- [x] Free daily pull on the real calendar (16); animated arena (17); CLI manual fights (18); art and sound (19); PWA (20)
- [x] Balance harness (21); localisation framework (22, Spanish catalog removed); mod loader and `MODDING.md` (23)
- [x] QA report fixes: C1 and M1-M11 and the minor bugs (tasks 34-46); mobile M1 (47)
- [x] Floor-50 playtest re-run on the current rules (task 1, § 6)

### M22 — Minds, phase 1-2 (21-22 October 2026, PR #22)
- [x] SVG avatars with class gear that grows with rarity; evolution, hybrid weapon and mastery stars on the avatar
- [x] Sanity: a rarity-scaled mental reserve that caps mood; diminishing returns on talk and pet
- [x] Memory: grudges and thanks from real events shape quarrels and their stated reasons
- [x] Goals, own decisions with reasons, requests, trust, personality drift
- [x] Eight hybrids for the new classes; Bard and Druid train archery; scroll positions kept across renders

### M23 — Slime minds (27-28 October 2026, PR #23)
- [x] Behaviour harness `tools/minds_sim.py` with targets (task 53) - § 5
- [x] Feuds cool off (54); a usual mood and contentment (55); care makes friends, not rivals (56); legendary outcomes (57)
- [x] Everyday goals (58); meaning, burnout and Praise (59); grief that lasts (60); coping and comfort (61)
- [x] An inner voice that remembers (62); a day at home (63); texture, reactions and rituals (64); why it feels this way (65)
- [x] Send a whole party to Scouting, the Rift, the Quarry and Places
- [x] The static build never hangs at "Loading Python runtime": progress, a watchdog with safe mode, Repair, network-first offline copy
- [x] One planning document (this file) with the full commit history (`tools/changelog.py`)

### M25 — Strike forces and call-backs (27 October 2026)
- [x] Descent: 1-5 parties per floor by its place in the segment, a Strike force picker, one extra party by a mage's call (task 67)
- [x] No waiting after a Descent floor or wave simulation fought by hand (68)
- [x] Trainers: class and pupil rules (69); Call back everywhere a slime is away (70)
- [x] Pit and Rift sessions look after their party's needs, fixing deaths by exhaustion (71); no taking command in the Pit (72)
- [x] Trainers sharpen with every lesson (73); send several groups at once (74); call busy slimes away for a trip at a cost (75)

### M26 — Dungeon time (28 October 2026)
- [x] Per-place time dilation (x3 for every dungeon except scouting, hunting and foraging), round-up lobby cost, needs and bonds at the dungeon rate (78)
- [x] Gear and relics told apart: sell back vs break down, distinct names, a Guide section (83); eight more elements to fuse (84)

### M35 — Hunting together to make a friend (26 November 2026)
- [x] A slime that wants to befriend another invites it to hunt together; a yes becomes a Keeper request that sends both out (across parties, +4 bond and the hunt's bond), a no costs 3 bond and saddens the asker, who waits 3 days to ask again.

### M34 — Slimes that act on their own (26 November 2026)
- [x] A "learn" goal; with autonomy on, idle slimes start the drill or study they want (gel only from 10 white gel per real hour, one hour banked at most); rivals ask for a sparring match (granting it cools the rivalry); post requests for any post a slime has a knack or trade for (chef, trainers ...); tired and sleeping slimes take a free Rest Area bed first. The gel allowance is set in the menu (Helpers: none, 10, 25, 50, 100, 250 or any amount up to 1000 a real hour).

### M33 — Community and relationships (26 November 2026)
- [x] The People tab is Community; its first page keeps couples and family trees; each slime's card gets a Relationships tab (ties with the bond, growing close / friction, parents and children). The slime card is sorted with nothing shown twice: Overview (stats, condition, needs, care, orders), Fight (class, skills grouped with their AP and pool cost, star attributes, passives, growth), Train (proficiency, drills, sparring, elements and spells, trades), Mind (personality, sanity and feelings, on its mind, memories newest first, its life, outlook), Relationships, Gear.

### M32 — Playtest recorder (26 November 2026)
- [x] An opt-in recorder (`playlog.py`): every fight and Descent trip event in the save, capped at 1.5 MB, exported as .json from the menu, with a warning before it is switched on (for task 1).

### M31 — Combat resources (26 November 2026)
- [x] Stamina, mana and nature pools (108); action points with several actions a turn and minimal cooldowns (109); the AI and balance pass (110); the arena and Guide for resources (111).

### M30 — The Deep Hollow (25 November 2026)
- [x] Floors 51-100, exponentially harder (93); long wave grinds (94); ego ascension to 150 (95); more gear and relics in tiles and windows (96); spells named by class (97); manual fights on one screen, animated (98). Explosive Brew checked and left as it is: no stronger than the mage's Fire Blob. Wave rations and camping (99); gear to tier 5 and autonomous gear upkeep (100); grouped, animated skills and a finale (101). Buildings to level 10 and the Reliquary (102); Cold Storage (103); supplies in fights (104); deeper Gentle Keeper limits (105); packs for the trip and common forged relics (106); spar stalemates end in a draw (107).

### M29 — Tidier screens (21 November 2026)
- [x] One Relics screen and a gear-only Armory (89); training on the slime card, trainers in the Academy (90); parties fold to a summary (91); activity badges on slimes' heads (92)

### M28 — First steps (20 November 2026)
- [x] A clickable tour for a new colony, skippable and replayable (88); Mossy Burrows fixed, wave simulation call-back (87)

### M27 — Gentle Keeper (13 November 2026)
- [x] Gentle Keeper badges: milestone floors cleared with few sacrifices (85); replies 43% lighter (86)
- [x] Passive skills: 28 perks earned by element, trade, proficiency, style and ties (82); Tailwind hastens rescue parties (79); mages slightly rarer in pulls (80); camps heal and rest properly in every mode (81)

### M24 — Troublemakers and the Keeper's shadow (27 October 2026)
- [x] A troublemaker: came to blows with more than 5% of the colony (rounded down, at least 2 slimes) in 30 days, or disliked by most; one feud or being snapped at is not enough
- [x] Removing one: no morale, no stress, no grief except its partner's and best friend's at half; its foes breathe easier
- [x] Merging a liked slime starts grief just as destroying it does
- [x] The Keeper's shadow: fewer quarrels for 7 days after a removal (fear, by temperament), anxiety if it happens twice in a week; respect for 3 days after a talk or mediation (task 66)

## 5. Slime minds

How slimes feel, fight, bond and grieve, measured against how people behave in the same situations. The harness
`tools/minds_sim.py` runs seeded colonies for weeks and checks the targets below; `tests/test_minds.py` runs a small version
on every test run.

```bash
python3 tools/minds_sim.py                 # report (about 5 seconds)
python3 tools/minds_sim.py --seeds 3       # over three seeds
python3 tools/minds_sim.py --check         # exit 1 if a target fails
```

### Decisions (from the Keeper, October 2026)

1. Waking up to being code stays **legendary only** (5-star legendaries).
2. A slime **may leave** the colony, but **only with the Keeper's permission**.
3. The Keeper's care can fix **up to 70%**: it stands in for at most 70% of a slime's connection and purpose
   (`config.KEEPER_CARE_SHARE`). Enough to settle a slime, not to give it peace on its own.
4. Despair may go **darker than withdrawal**: self-neglect (it stops feeding itself; the Keeper must feed it by hand) and
   breakdowns, ending in a request to leave. Nothing beyond that.
5. Removing a **troublemaker** stays free: no morale cost, no sacrifice stress, and only its partner and best friend grieve
   it, at half depth. A troublemaker has come to blows with **more than 5% of the colony** (rounded down) in the last 30 days,
   not a fixed number of brawls; "brawling right now" no longer counts. After a removal the colony quarrels **less for a
   while**, out of fear of the Keeper; talks and mediation earn a little respect too.

### Targets

| Target | Scenario | What a person would do |
|---|---|---|
| feuds cool off | hands-off colony | a feud blows up once or twice, then people avoid each other or make up |
| anger is an episode | hands-off colony | anger at 30+ for at most a fifth of the time |
| sadness is an episode | hands-off colony | sadness at 30+ for at most a fifth of the time |
| good days happen | attentive Keeper | joy, calm and affection add up to 10+ on an ordinary hour |
| everyday joy | attentive Keeper | people who are looked after are mildly cheerful most of the time |
| care builds bonds | attentive Keeper | more friends than rivals |
| ordinary goals | hands-off colony | most slimes want something other than revenge |
| loved legendary is fine | legendary, loved | it absorbs the truth and carries on (settled or at peace) |
| lonely legendary despairs | legendary, alone | isolation is what breaks people |
| unloved worker is a cog | legendary, at a post, unseen | flat, going through the motions |
| despair can lift | recovery | company and care pull people back out |
| but not overnight | recovery | recovery takes days to weeks |
| grief lasts | partner dies, no support | one to three weeks |
| company shortens grief | the same, a friend at home and daily talks | under 15 days |
| friends look after each other | hands-off colony | friends notice when someone is down and cheer them up |
| bad feelings are acted on | hands-off colony | people do something with a bad feeling |
| unseen work burns out | a common at one post, unseen | the same post every day, nobody noticing: going through the motions |
| praise keeps the spark | the same, praised daily | recognition gives the same work meaning |
| most slimes are not burned out | hands-off colony | a varied colony life is not a grind |
| a removal calms the colony | 40 slimes, the worst fighter destroyed, 12 replays with and without the shadow | the others think twice before picking a fight for a few days (x0.85 or less over 3 days) |

### Before and after (seed 1, 20 slimes, 45 days)

| | Before | After |
|---|---|---|
| Brawls, hands-off | 1,054 (one feud: 131) | 68 (at most 2 per feud) |
| Anger at 30+, hands-off | 77% of the time | 4% |
| Sadness at 30+, hands-off | 72% | under 1% |
| Everyday joy, attentive | 0 | about 9 |
| Rivals vs friends, attentive (first test) | 26 vs 15, no best friends or couples | 5 vs 18 |
| Legendary, loved | despair | at peace |
| Legendary, working and unseen | despair | a cog |
| Despair after 30 days of care | never lifted | lifts in about a week |

### How it works

- **Feuds** (`ai.py`): spats mend on their own (kind slimes fastest, grumpy and proud slowest, grudges make it harder); once
  a day a guilty slime may apologise or a friend of both may make peace; after a brawl both keep apart for a day; a feud
  brawls at most twice, then becomes a 7-day cold war. A failed Keeper's talk means "not ready yet" (try again in 6 hours).
  Making up counts towards friendship and leaves both calm for a day.
- **Usual mood** (`emotions.py`): feelings settle to a baseline from traits plus contentment (a slow 0-100 that follows
  mood over days). Needs keep a feeling simmering (at most 60); only events push it higher.
- **Awakening** (`awakening.py`): a 14-day record of care, connection, purpose and hardship decides settled, peace, cog or
  despair, reviewed every 3 days. Despair deepens: withdrawal, then self-neglect, then breakdowns and a request to leave.
  A cog asks to be taken off its post, later to leave.
- **Meaning** (`meaning.py`): every slime keeps a week of care, connection, purpose and hardship (a legendary two weeks).
  Flat days while not lonely burn a slime out (muted joy and pride, mood capped, asks off its post); Praise, choice and
  variety bring the spark back.
- **Grief** (`grief.py`): those close to a slime that dies (is sacrificed, or leaves: half) grieve by tie - partner 90,
  best friend 70, mentor 50, friend 45, acquaintance 25 - fading 4 a day (+3 with a friend at home, +2 on a day the Keeper
  talks). It holds sadness and loneliness up, returns on weekly anniversaries and in the dungeon where it happened, and a
  gathering at the Memorial Pond eases it and brings the mourners closer.
- **Coping and comfort** (`coping.py`): a bad feeling at 50+ is acted on once a day in a style from personality (talk it
  out, help others, train, face it, sleep, comfort food, withdraw, snap at someone, or dwell); friends at home cheer up a
  friend who is down; fear and joy spread a little in parties away; cuddles go to friends and are summed up daily.
- **Voice** (`voice.py`): a talk answers from its grief, its strongest memory of someone, its goal, burnout or a good
  stretch, or its strongest feeling - never the same line twice in a week.
- **A day at home** (`routine.py`): meals together at 8, 13 and 19 (table-mates grow closer), an evening hobby at 20 from
  outlook or personality (time of its own: meaning; a shared hobby: closeness). Sitting idle is not an activity, and a
  praised day is not an unseen grind.
- **Texture, reactions, rituals**: bonds fade on days not shared, partners can be jealous, kind or guilty slimes apologise
  for old grudges and the kind forgive sooner (`relationships.py`, `memory.py`); a defeat shames the proud, frightens the
  timid, spurs the brave (`appraisal.py`); hatch days every 30 days (noticed when the Keeper remembers), couple
  anniversaries, and a feast at dinner after a boss falls (`rituals.py`).
- **Why** (`emotions.note_cause`): feelings keep their strongest reasons, shown on the Mind tab; settled feelings show their
  usual reason; the Colony tab lists who is struggling and why.
- **Goals** (`mind.py`): a weighted pool - get stronger, master a style, see a friend, make a new one, court someone, teach
  a mentee, explore, make something, take it easy, be noticed - shaped by traits, outlook, needs and ties; a grudge is one
  candidate. Thanks outlast minor grudges when memory is full. Slimes who share the colony's days (idle, resting, at a post)
  grow closer.
- **Leaving** (`mind.py`, `Game.depart`): only with the Keeper's yes; friends miss it, its gear stays, Records lists it.
- **Troublemakers** (`Game.unwelcome`): each slime remembers whom it came to blows with in the last 30 days (`Slime.fights`;
  a quarrel started by snapping counts only against the one who snapped). More different slimes than 5% of the colony
  (rounded down, never fewer than 2), or being disliked by most, makes a troublemaker. Merging or destroying one costs no
  morale or stress; its partner and best friend grieve at half depth, nobody else; those it fought with get calmer, a little
  more content, and their grudges against it halve. A liked slime is grieved whether merged or destroyed.
- **The Keeper's shadow** (`Game.wary`, `ConflictEngine.chance`): after a removal everyone's quarrel odds are halved, easing
  back over 7 days; slimes with fights of their own feel fear and hold back to x0.3 (timid most, grumpy and proud less,
  brave hardly), and a second removal within the week makes them anxious. A talk or a successful mediation makes a slime
  start quarrels x0.8 as often for 3 days. Grudges are not erased, only put off: over the whole week the colony has about
  10% fewer quarrels, over the first three days about 25% fewer.

### Still to do

Every task from the October 2026 plan (T1-T16, tasks 53-65) is done. Run `python3 tools/minds_sim.py --seeds 3 --check`
after any change to feelings, relationships or needs.

## 6. Floor-50 playtest

Generated with `python3 tools/playtest.py` (seeded, repeatable). It answers: *how strong must a party be to win each floor
of the Hollow Descent, and how long does it take to get there?* The reference party is the conservative case: one each of
Barbarian, Ranger, Mage, Medic and Rogue with **no gear, relics, potions, elements, bonds or morale effects**, stars following
the rarity's star-level table, evolved to the stage its level allows, class proficiency 100 (capstones usable for legendaries).
"Min level" is the lowest party level with a >= 70% win chance over 12 seeded fights per level tested ("scouted" adds the
intel bonus). "Pit runs" is how many Gloop Pit depth-3 runs a party needs to reach that level from level 1 under the real reward rule
(`config.pit_xp_per_run`, 2 game hours each); "real hours" assumes the Pit's x3 dungeon time (`places.py`) at live speed 1x. The Descent's own XP is not counted,
so this overstates the grind a little.

### What the playtest found (and what was done)

1. **A real AI bug (fixed).** At the start of a fight every slime with a set-up skill (Mark Prey, Arcane Focus, Sacred Ward,
   Berserker's Oath ...) spent its first turn buffing while the foes wiped the party in round one. Set-up skills (buffs, marks,
   debuffs, oaths) are now skipped when the party would win in under about 2.5 rounds. Floor 47 needed level 93 before and ~60
   after, floor 41 74 -> 42, floor 18 30 -> 20.
2. **Floor threat was lumpy (fixed in part).** Monster families differ wildly (five Stone Giants were several times a normal
   floor). Each floor's threat, (sum of enemy HP) x (sum of enemy damage), is now pulled into a band around a curve
   (`config.FLOOR_THREAT_TARGET`, bands 0.8-1.25 for ordinary floors, 0.9-1.3 for bosses; the enemy mix is unchanged, only stats
   are rescaled). Floor 32 went from ~63-82 to ~45, floor 50 from ~78 to ~63 for the common party.
3. **Floor 50 is reachable.** (Re-run after the equal star levels and formations; 24 seeded fights per level.) A common party needs about level 57 (51 scouted), uncommon 50, rare 41, epic 31, legendary 25; none is unwinnable at level 100. Commons dropped from ~63 because every rarity now earns its stars at levels 10/25/50/80 (commons used to wait for 30/60/100).
4. **Win rates are cliffs.** A party goes from 0% to 100% over two or three levels, and the late bosses (35, 40, 45, 50) sit at
   level ~52-63 for commons because levels 30 and 60 grant stars and the stage-2 multiplier: that is a design step, not a
   threat spike. Mean deviation of a floor from its neighbours is 0.16 (limit 0.22): `python3 tools/playtest.py --smoothness`.
5. **Enemy area attacks matter.** An area attack hits all five slimes, so a floor with four area users deals about twenty times
   a single hit per round. An "area-aware" threat measure did not predict the required level better than HP x damage, so the
   simple one is used.
6. **Time to floor 50 (fixed, task 25).** Pit XP used to follow the *level*, so a legendary at level 22 earned tiny rewards
   against an XP bill 16x larger: common needed ~580 runs (~390 real hours at x3) and legendary ~2,700 runs. A won Pit run now
   pays the XP a level costs divided by the runs a level should take (`PIT_RUNS_PER_LEVEL` = 3.5 for a common, +50% per rarity
   step, deeper depths pay more: 0.6 / 0.8 / 1 / 1.3 / 1.7). Result for floor 50: common ~217 runs (~144 real hours),
   rare ~273 (~182 h), legendary ~220 (~147 h): about a week of continuous dungeon time for any rarity (live mode keeps parties
   working while the page is closed), instead of months.

### Geared run (January 2027)

`python3 tools/playtest.py --geared --rarity R --trials 16` compares the bare party with the kit a well-prepared player has at
that depth (`KIT` in the script): Armory gear of the tier they can buy, merge or find; one relic per slot that fits the class,
at level 10 of its stars, with its elemental mod on the floor's weakness; attunement and one spell of that element at the
mastery cap (3 stars and up); potions of the lab's grade in every potion slot; scouted. Below floor 85 a 5-star legendary wears
ego relics, which opens levels 101-150. Cells are the minimum party level, bare → geared (">100": not winnable at the cap).

| Floor | Kit (armory / relics / potions) | Element | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|---|---|
| 10 | T1 / common 1★ / G1 | water | 11 → 6 | 11 → 5 | 10 → 4 | 6 → 1 | 1 → 1 |
| 20 | T2 / uncommon 2★ / G2 | wind | 23 → 11 | 24 → 12 | 18 → 11 | 11 → 8 | 11 → 3 |
| 30 | T3 / rare 3★ / G3 | earth | 29 → 13 | 30 → 17 | 25 → 14 | 21 → 11 | 11 → 6 |
| 40 | T3 / rare 4★ / G3 | fire | 50 → 25 | 50 → 25 | 41 → 25 | 31 → 25 | 28 → 21 |
| 50 | T3 / rare 4★ / G3 | fire | 50 → 29 | 43 → 25 | 40 → 25 | 31 → 23 | 22 → 11 |
| 60 | T4 / epic 4★ / G4 | wind | 70 → 31 | 69 → 31 | 51 → 30 | 36 → 25 | 31 → 22 |
| 70 | T4 / epic 5★ / G4 | wind | >100 → 50 | >100 → 50 | 98 → 50 | 80 → 38 | 50 → 31 |
| 80 | T4 / epic 5★ / G4 | fire | >100 → 80 | >100 → 71 | >100 → 50 | 83 → 46 | 50 → 31 |
| 85 | T4 / epic 5★ / G4 | fire | >100 → >100 | >100 → >100 | >100 → 93 | >100 → 80 | 87 → 50 |
| 90 | T5 / legendary 5★ / G5 (ego relics once a legendary has 5★) | water | >100 → 82 | >100 → 80 | >100 → 80 | >100 → 56 | 78 → 47 |
| 95 | T5 / legendary 5★ / G5 (ego relics once a legendary has 5★) | water | >100 → >100 | >100 → >100 | >100 → >100 | >100 → 75 | 88 → 46 |
| 100 | T5 / legendary 5★ / G5 (ego relics once a legendary has 5★) | fire | >100 → >100 | >100 → >100 | >100 → >100 | >100 → 80 | >100 → 50 |

What it shows:

1. **Down to floor 50 the kit is worth 10-20 levels** (common 50 → 29, rare 40 → 25, legendary 22 → 11 for floor 50).
2. **Below floor 50 it is worth 20-50 levels.** An epic party clears floor 100 at level 80 and a legendary one at level 50,
   while the Deep Hollow was built for level 150. (At level 50 a legendary has 4 stars, so it cannot wear ego relics yet:
   the legendary relics, gear, element and potions are enough.) Common, uncommon and rare parties stay walled in the 80s and 90s even geared.
   Whether that is too easy is task 123.
3. **Potions are the biggest single lever, relics next.** On floor 100 a level-80 legendary party wins 17% bare; with only the
   kit's relics 67%, only the element 17%, only the gear 0%, only the potions 100%.
4. **Required levels bunch at 25, 50 and 80.** Those are the star levels: a star raises every stat, adds a potion slot and two
   mastery levels, so a kitted party's requirement snaps to them.

### Tables (floors 1, 5, 10 ... 50; run with `--step 1` for every floor)

#### Common

| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |
|---|---|---|---|---|---|
| 1 |  | 1 | 1 | - | - |
| 5 | BOSS | 8 | 7 | 24 | 16 |
| 10 | BOSS | 11 | 10 | 35 | 23 |
| 15 | BOSS | 18 | 18 | 59 | 39 |
| 20 | BOSS | 25 | 24 | 84 | 56 |
| 25 | BOSS | 25 | 25 | 84 | 56 |
| 30 | BOSS | 31 | 31 | 105 | 70 |
| 35 | BOSS | 45 | 45 | 154 | 102 |
| 40 | BOSS | 50 | 50 | 171 | 114 |
| 45 | BOSS | 49 | 49 | 168 | 112 |
| 50 | BOSS | 57 | 51 | 196 | 130 |

#### Uncommon

| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |
|---|---|---|---|---|---|
| 1 |  | 1 | 1 | - | - |
| 5 | BOSS | 6 | 6 | 26 | 17 |
| 10 | BOSS | 10 | 10 | 47 | 31 |
| 15 | BOSS | 15 | 15 | 73 | 49 |
| 20 | BOSS | 24 | 22 | 120 | 80 |
| 25 | BOSS | 19 | 18 | 94 | 63 |
| 30 | BOSS | 31 | 31 | 157 | 105 |
| 35 | BOSS | 44 | 42 | 225 | 150 |
| 40 | BOSS | 50 | 48 | 257 | 171 |
| 45 | BOSS | 43 | 40 | 220 | 147 |
| 50 | BOSS | 50 | 50 | 257 | 171 |

#### Rare

| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |
|---|---|---|---|---|---|
| 1 |  | 1 | 1 | - | - |
| 5 | BOSS | 5 | 4 | 28 | 18 |
| 10 | BOSS | 9 | 8 | 56 | 37 |
| 15 | BOSS | 13 | 12 | 84 | 56 |
| 20 | BOSS | 18 | 17 | 119 | 79 |
| 25 | BOSS | 16 | 14 | 105 | 70 |
| 30 | BOSS | 25 | 25 | 168 | 112 |
| 35 | BOSS | 32 | 32 | 217 | 144 |
| 40 | BOSS | 40 | 39 | 273 | 182 |
| 45 | BOSS | 35 | 34 | 238 | 158 |
| 50 | BOSS | 41 | 41 | 280 | 186 |

#### Epic

| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |
|---|---|---|---|---|---|
| 1 |  | 1 | 1 | - | - |
| 5 | BOSS | 2 | 2 | 8 | 5 |
| 10 | BOSS | 5 | 5 | 35 | 23 |
| 15 | BOSS | 11 | 11 | 87 | 58 |
| 20 | BOSS | 14 | 13 | 113 | 75 |
| 25 | BOSS | 12 | 11 | 96 | 64 |
| 30 | BOSS | 22 | 21 | 183 | 122 |
| 35 | BOSS | 31 | 31 | 262 | 175 |
| 40 | BOSS | 31 | 31 | 262 | 175 |
| 45 | BOSS | 31 | 31 | 262 | 175 |
| 50 | BOSS | 31 | 31 | 262 | 175 |

#### Legendary

| Floor | Boss | Min level, no intel | Min level, scouted | Pit runs to reach | ~real hours (x3) |
|---|---|---|---|---|---|
| 1 |  | 1 | 1 | - | - |
| 5 | BOSS | 1 | 1 | - | - |
| 10 | BOSS | 1 | 1 | - | - |
| 15 | BOSS | 6 | 5 | 52 | 35 |
| 20 | BOSS | 10 | 10 | 94 | 63 |
| 25 | BOSS | 10 | 10 | 94 | 63 |
| 30 | BOSS | 12 | 11 | 115 | 77 |
| 35 | BOSS | 25 | 25 | 252 | 168 |
| 40 | BOSS | 27 | 26 | 273 | 182 |
| 45 | BOSS | 20 | 19 | 199 | 133 |
| 50 | BOSS | 25 | 25 | 252 | 168 |

### Time to floor 50 (Pit runs only, no gear)

| Rarity | Min level at floor 50 | Pit runs | ~real hours (x3) |
|---|---|---|---|
| Common | 57 (51 scouted) | ~196 | ~130 |
| Uncommon | 50 | ~257 | ~171 |
| Rare | 41 | ~280 | ~186 |
| Epic | 31 | ~262 | ~175 |
| Legendary | 25 | ~252 | ~168 |

About a week of continuous dungeon time for any rarity, as intended by task 25. With the one-day session cap (12 runs of 2 hours per session) that is roughly 8-12 farming sessions per rarity step.

### Follow-ups

- Smoothness regression (`--smoothness`): mean deviation 0.132 against the 0.22 limit, still passing after formations, equal star levels and the XP changes.
- Still to do: playtest **with gear, relics, elements and potions** (the real game); the harness covers the conservative no-gear case only.
- Decide how much of the climb should come from the Descent itself (its floor XP is small next to the Pit now).
- Re-run this harness after every balance change and run `--smoothness` as the regression check.

*Re-checked 28 October 2026 on the current code: `--smoothness` mean deviation 0.129 (limit 0.22); the reference fights
are unchanged since the last full run (21 October), so the tables above still hold.*

## 7. Balance report

Seeded Pit fights, 12 trials per cell, no gear or potions.

### Pit depth (balanced party, common)

| level | depth 1 | depth 2 | depth 3 | depth 4 | depth 5 |
|---|---|---|---|---|---|
| 10 | 100% (4.6r) | 100% (4.8r) | 92% (5.8r) | 42% (6.3r) | 58% (7.4r) |
| 20 | 100% (5.0r) | 100% (5.1r) | 100% (5.3r) | 100% (5.4r) | 100% (5.9r) |
| 30 | 100% (4.5r) | 100% (4.5r) | 100% (4.8r) | 50% (6.0r) | 67% (6.6r) |
| 40 | 100% (4.8r) | 100% (5.1r) | 100% (6.9r) | 100% (6.2r) | 83% (5.3r) |

### Rarity at equal level (balanced party, Pit depth 3)

| level | common | uncommon | rare | epic | legendary |
|---|---|---|---|---|---|
| 10 | 92% | 92% | 100% | 100% | 100% |
| 25 | 100% | 100% | 100% | 100% | 100% |
| 40 | 100% | 100% | 100% | 100% | 100% |

### Classes (the class plus four balanced partners, rare, enemies 9 levels above the party)

| class | lv 15 | lv 30 | lv 45 | rounds @30 |
|---|---|---|---|---|
| barbarian | 100% | 67% | 92% | 5.9 |
| mage | 100% | 50% | 92% | 5.9 |
| medic | 83% | 50% | 92% | 5.8 |
| rogue | 92% | 50% | 83% | 6.7 |
| ranger | 100% | 50% | 92% | 5.9 |
| necromancer | 92% | 42% | 92% | 9.8 |
| bard | 92% | 50% | 92% | 7.5 |
| paladin | 92% | 67% | 92% | 7.4 |
| alchemist | 92% | 50% | 92% | 7.3 |
| druid | 92% | 75% | 92% | 9.1 |

### Capstones (legendary 5-star, proficiency 100 vs 0, level 25, enemies 19 levels above; rounds to win)

| class | with | without |
|---|---|---|
| barbarian | 100% (2.5r) | 100% (2.5r) |
| mage | 100% (2.4r) | 100% (2.4r) |
| medic | 100% (2.5r) | 100% (2.5r) |
| rogue | 100% (2.7r) | 100% (2.7r) |
| ranger | 100% (2.6r) | 100% (2.6r) |
| necromancer | 100% (2.3r) | 100% (2.3r) |
| bard | 100% (2.3r) | 100% (2.3r) |
| paladin | 100% (2.3r) | 100% (2.3r) |
| alchemist | 100% (2.3r) | 100% (2.3r) |
| druid | 100% (2.3r) | 100% (2.3r) |

### Reading the report

- **Classes** sit within about 20 points of each other (paladin and druid, the sustain classes, lead now that fights are longer): none is a trap or a must-have in a mixed party.
- **Pit depth 1-3** is a formality at level parity (about 5 rounds since action points pace the big skills); only depth 4-5 near a stage cap (levels 10 and 30) bites.
- **Rarity** barely matters in the Pit at equal level; it matters in the Descent, where the playtest report (docs/ROADMAP.md § 6) is the guide.
- **Legendary 5-star** parties clear Pit waves in two or three rounds even far above their level: the Pit stops being a test long before then.
  The Descent, not the Pit, is where capstones are tuned; if the Pit should stay relevant late, scale `dungeon.grind_level` with depth.

## 8. Commit history, first to last

Every commit since the first, oldest first, grouped by the pull request (or direct push) that brought it in. Rebuilt by
`python3 tools/changelog.py`.

<!-- changelog:start -->

275 commits, oldest first. Generated by `python3 tools/changelog.py` at `bb8e2bf`.

### Straight to the main line (2026-10-10)

- `0b230f6` 2026-10-10 — Initial commit

### Pull request #1 (merged 2026-10-14)

- `5774976` 2026-10-10 — v0.2: permadeath, star ratings, silver/gold, daily free pull, parties
- `6f5c999` 2026-10-11 — v0.3: white/purple gel, rough main dungeon, grinding dungeon
- `c19e89f` 2026-10-11 — Friendlier currency names in status line
- `c6c0767` 2026-10-14 — v0.4: training grounds, elements, library and spell fusion
- `9a3e3dd` 2026-10-14 — v0.5: sparring styles, rest area, buildings, compatibility, morale, council
- `06b7766` 2026-10-14 — v0.6: no-exit delves, scouting intel, Pit penalties, equipment, sacrifice stress

### Pull request #2 (merged 2026-10-14)

- `005a677` 2026-10-14 — v0.7: browser edition (local server + static Pyodide build)
- `27e4923` 2026-10-14 — v0.8: per-slime progress, checkpoint exits, floor scouting, specialization, outlook
- `26e7e25` 2026-10-14 — Floor 50 content: terrains, bestiary, bosses, unique floors, daily Pit

### Merge without a pull request number: Merge remote-tracking branch 'origin/claude/slime-gacha-prototype' (merged 2026-10-16)

- `1a634cc` 2026-10-14 — Wayfarer's Rift adventure dungeon and relic system (durability, stars, mods, compatibility, ego)
- `26c81a9` 2026-10-14 — Slime ascension: five rarities, rarity/star ascension, stones, Starfall Quarry, merge rework, Destruction Chamber
- `b19c3da` 2026-10-14 — Stamina, star attributes, rarity skills, potions and Alchemy Lab, weapon families and proficiency
- `caf4d83` 2026-10-15 — Coloured herbs, combination potions, slime autonomy (66% of stocks)
- `2b43407` 2026-10-15 — Emotions with battle effects, awakening of 5-star legendaries, autonomy for relics/gear/brewing
- `b8db951` 2026-10-15 — Relationship tree with budding children, and the Keeper skill system

### Pull request #4 (merged 2026-10-16)

- `477f5fb` 2026-10-16 — Run Pyodide in a web worker so long sessions never freeze the page
- `a78557f` 2026-10-16 — No care inside dungeons; live (wall-clock) time with dilation; floor clear time from level, knowledge and depth
- `e8bcd7f` 2026-10-16 — Calmer UI (tabs with sub-tabs, info tooltips, tabbed slime card), Guide booklet, live time controls
- `e87b23f` 2026-10-16 — Pickers list only available slimes and parties (training, sparring, library, expeditions)
- `b869af3` 2026-10-16 — Add GitHub Pages workflow that builds and publishes the static edition

### Pull request #5 (merged 2026-10-17)

- `8f5ec30` 2026-10-16 — Move elements reference and hybrid-class list from the Academy to the Guide
- `990ecce` 2026-10-16 — Fix pickers: the slime or party a dropdown shows is the one the action uses (sparring, library, expeditions)
- `96d0950` 2026-10-16 — Manual turn-based battles: each slime acts on its own turn in the Descent, Pit and skirmishes; switch to auto any time; text battle arena
- `4d87bf5` 2026-10-16 — Dropdowns: every select's shown value is read at click time; XP per level scales with rarity and stars
- `02a8ea2` 2026-10-16 — Stars need level 10/30/60/100; rarity ascension resets stars to 1; XP per level doubles per rarity; stage caps 10/30/100
- `72088e8` 2026-10-16 — Star requirements scale with rarity (level and stones); star attributes boosted by rarity

### Pull request #6 (merged 2026-10-17)

- `6f8865c` 2026-10-16 — Level-100 balance: diminishing stat growth above level 50, Pit XP keeps pace with level cost
- `f2ad4e2` 2026-10-16 — Docs and Guide for level-100 balance

### Pull request #7 (merged 2026-10-17)

- `f808a59` 2026-10-16 — Town: Merge & destroy tab (manual merge with preview, destroy); no mediating quarrels of slimes that are away
- `f067495` 2026-10-16 — Commander's gifts (purple gel) for Descent/skirmish parties, potion slots by stars, relic merge and gear scrap/merge
- `c24d65f` 2026-10-16 — Battle effect mechanics (fx.py): bleed, stun, mark, buffs, shield, revive, delay, pierce, execute and more
- `378530c` 2026-10-16 — Arena shows unit statuses
- `5566378` 2026-10-16 — Rebuild the 24 rarity skills on the fx mechanics and add 6 evolution skills (rank II at second evolution)
- `6f56e11` 2026-10-17 — Pure capstones (12) with class proficiency and decay; fix info-badge style clash
- `a30d859` 2026-10-17 — Hybrid skills: upgraded signatures, 9 hybrid capstones scaled by a second proficiency, drift from pure to hybrid
- `3dccbd8` 2026-10-17 — Away timers: a bar and per-slime/party chips counting down hunts, study, dungeon trips and the Descent (real-time in live mode)
- `f479337` 2026-10-17 — Rename slimes and parties; Vice Keeper (delegated mediation and care inside groups, never merges or destroys)
- `6136267` 2026-10-17 — Party leaders, Vice Keeper hunts across parties, challenges for the post (Keeper approves, duel decides)

### Pull request #8 (merged 2026-10-17)

- `9346bcc` 2026-10-17 — Floor-50 playtest harness and report; AI no longer wastes opening turns on set-up skills in short fights; written task checklist
- `476a996` 2026-10-17 — Floor threat smoothing with a regression check in the playtest harness; refreshed floor-50 report
- `f9d695d` 2026-10-17 — Quarrels need a shared place and wait while one is away; big colonies show the top 10 as cards and the rest as a compact list with search
- `73dcc17` 2026-10-17 — Training facility (solo drills for class proficiency, no star requirement); mages are pulled at 3+ stars
- `e16b5d8` 2026-10-17 — Medics and necromancers are pulled at 3+ stars; rarity ascension keeps earned elemental mastery (growth paused until the stars catch up)
- `8a4422b` 2026-10-17 — Drill tiers (Basic, Advanced, Master) unlocked by the Training Grounds level
- `50b42f7` 2026-10-17 — Pit XP tied to the XP a level costs: floor 50 takes about 145-180 real hours at x3 for any rarity
- `8ea2c54` 2026-10-17 — Slime icon is the menu button; compact sticky header and sticky tabs
- `9149b6b` 2026-10-17 — Slime body shape follows rarity inside a round rarity ring
- `fb0d7e2` 2026-10-17 — Editable slime colour, duel pickers exclude each other, party-spar hint
- `3693b8f` 2026-10-17 — Roadmap: occupations (chef, blacksmith, trainer) as the next job feature

### Pull request #9 (merged 2026-10-17)

- `fa9fddf` 2026-10-17 — Merge only at home, star attributes kept through rarity ascension, roadmap: occupations decisions and Descent reinforcements
- `150b2ac` 2026-10-17 — Rarity ascension needs level 100 and 5 stars; Let out button for grounded slimes
- `76c81d6` 2026-10-17 — Descent reinforcements: limited camping, ambush relief, joint fights, mage call for purple gel
- `ddf03cc` 2026-10-17 — Mage call no longer requires the called party to have cleared the floor above
- `8c5db03` 2026-10-17 — Search boxes keep focus and cursor while typing (phone keyboard no longer closes)
- `e289e21` 2026-10-17 — Occupations: Chef, Blacksmith and Trainer in Town > Workshops (switchable, no wages, per-trade levels)
- `7824b78` 2026-10-17 — Jobs live in their own buildings (new Kitchen, Armory, Library, Training Grounds), add Librarian; idle party-less slimes forage on their own
- `ebdaeef` 2026-10-17 — Pulling 10 or more at once costs 10% less

### Pull request #10 (merged 2026-10-17)

- `861a5bf` 2026-10-17 — Separate Rift and Quarry sub-tabs labelled by prize; purple lure in the Gloop Pit (x1.5 XP, x3 gear)
- `c05a39f` 2026-10-17 — Three new class paths into archery: Dawn Archer, Plague Archer, Nightstalker (signature skills and capstones)
- `3f36353` 2026-10-17 — Spell mutation: fused spells change form at set mastery levels, with Academy listing and card markers
- `4b9e3d0` 2026-10-17 — Enemy weaknesses/resistances per family and elemental floors, shown in intel and the Guide
- `d83696b` 2026-10-17 — Floor modifiers (fx statuses over a floor, revealed by scouting) and wayside stops with a safe rest and shop
- `bc6141e` 2026-10-17 — Emergency retreat from the Descent: costed (purple gel, morale, stamina) and ambushable; free exit at checkpoints stays
- `079932c` 2026-10-17 — Rescue parties for overdue scouts (stranded for 24h); several delves at once covered with live-timer tests
- `ba165d7` 2026-10-17 — Economy tweaks: flat 3-gel party spar, Pit knock-outs cost morale only, farming dungeons drop a little extra, waking and brawls cost mood, training pickers tag sleeping/working/hurt slimes
- `7b13dad` 2026-10-17 — Appointments in each building's own tab: three trainers, librarian, blacksmith (forges), brewer, chef (recipes, pantry, hunger counter), doctor (new Hospital); 3-hour shifts with bonus, idle workers forage and can be called back; Rest Area restores energy, Hunts & foraging tab
- `78a548b` 2026-10-17 — Party sparring is now two parties fighting each other as teams (flat 3 gel): style XP, class proficiency and bonds inside each party raise synergy

### Pull request #11 (merged 2026-10-17)

- `fe377b7` 2026-10-17 — Hunts: proficiency and bonds, one-hour Dewdrop Pond, rare side materials, sleeper/worker handling and tags; free waking above half energy; total power with breakdown
- `796e429` 2026-10-17 — Fuse white into purple gel, Academy layout fix (even columns, no overflow), guide and docs
- `3fd0c6e` 2026-10-17 — Academy split into Training and Library sub-tabs; faster energy recharge; three-digit power tag beside slimes

### Pull request #12 (merged 2026-10-17)

- `e29c481` 2026-10-17 — About tab: version 1.001, game summary and mechanics, remaining roadmap
- `22ba63c` 2026-10-17 — Fix scouting form duplicated in the Descent tab (only the first floor was sent); hunts give mild XP that scales with the cost of a level
- `ee54042` 2026-10-17 — Hunt and Descent XP use a rarity multiplication factor like the Gloop Pit (level cost over extra fights per rarity step)
- `6d5777d` 2026-10-17 — Dungeons rework: wave simulation, scouting by any slime, rescue shortcut, one-time stranded amnesty
- `fbbb123` 2026-10-17 — Wave simulation: monster level range, number of waves, fixed XP by monster and level
- `02a3d4c` 2026-10-17 — Rescue: several parties (any number of rescuers) can go together, bigger force helps

### Pull request #13 (merged 2026-10-17)

- `b6c0547` 2026-10-17 — Slime faces: a mouth and eyes that follow mood, overridden by strong feelings
- `8900901` 2026-10-17 — Slimes can refuse posts and expeditions; wake-everybody button; appointment pickers list everyone in town with status tags
- `160c673` 2026-10-17 — Vice Keeper can hold a post in town (and a worker can become Vice Keeper); duties still reach slimes at home

### Pull request #14 (merged 2026-10-18)

- `1615ef4` 2026-10-17 — Phones: 16px fields stop Safari's focus zoom (page looked narrower than the screen); nothing may widen the page
- `2831ec4` 2026-10-17 — Serve cooked dishes by hand: serve all hungry, per-slime serve in the Kitchen, Serve a dish on the slime card

### Pull request #15 (merged 2026-10-18)

- `3d135fb` 2026-10-18 — Fix drills always going to the Blade Yard: use the shown yard, a new slime starts in its own, party drills use each member's own yard
- `25db08f` 2026-10-18 — Separate training and sparring facilities: per-yard pickers and in-training lists, no 'everyone drills', seven upgradable buildings with capacity, costly Party Arena

### Pull request #16 (merged 2026-10-18)

- `6501808` 2026-10-18 — Fix save export: use the live save (not only the browser copy), share sheet on phones, attached download link, copy-to-clipboard fallback
- `ec3cde4` 2026-10-18 — Scouting onward over scouted floors, Hospital ward with beds and faster healing, call back / rest / hospital buttons, no morale change for merging a nuisance, party training in the Party Arena
- `dd34571` 2026-10-18 — Party Training Yard (1 white gel), scouting opened by floors cleared by anyone, nuisance = brawled or disliked (not weak), quick-care buttons, what's new notice and backup reminder

### Pull request #17 (merged 2026-10-18)

- `24a4f89` 2026-10-18 — Turn mode keeps sessions timed (party away with hours left), wave simulation takes its time in live mode, dismiss from work in the profile, save export opens the share sheet inside the tap
- `3d4bf20` 2026-10-18 — Stars need the same levels for every rarity (10/25/50/80) with a ready-to-ascend note; parties inside the Descent, Pit, Rift, Quarry, scouting, waves and facilities listed with their timers

### Pull request #18 (merged 2026-10-18)

- `ecca424` 2026-10-18 — Farming sessions capped at one day (camping included) with the time shown before starting; hospital patients labelled as such

### Pull request #19 (merged 2026-10-18)

- `dae0a42` 2026-10-18 — Disband stays possible unless the party is away as a party (Descent, rescue, scouting, farming dungeons, waves, party sparring or training); members busy alone no longer block it

### Straight to the main line (2026-10-19)

- `131ce0e` 2026-10-19 — Council mediation on top, class filter, party members removable unless the party is away together, compact Away bar, tired slimes use a free Rest Area bed, feeding uses the pantry first, wrapping floor-modifier chip, sleep threshold choice
- `37372da` 2026-10-19 — Day plans for posts: eight 3-hour shifts (work/forage/sleep) and if-rules (no patients, pantry days, hurt count, low energy)

### Pull request #21 (merged 2026-10-22)

- `8f5ed45` 2026-10-21 — Timed building upgrades and the Hatchery
- `f0e1621` 2026-10-21 — Gear set bonuses
- `c56d86d` 2026-10-21 — Keeper achievements, titles and skill respec
- `c1de8f2` 2026-10-21 — Imbue status (Flame Brand) and Phoenix Feather revival items
- `b235e6f` 2026-10-21 — Named dungeon registry: places as data, Mossy Burrows
- `2916d36` 2026-10-21 — Campaign chapters from STORY.md
- `90d6f50` 2026-10-21 — Free daily pull follows the real calendar (also closes QA M3)
- `ff0f9c0` 2026-10-21 — Animated battle arena (CSS, inside ARENA.render)
- `cd9b66a` 2026-10-21 — CLI: fight Pit runs and wave simulations by hand (no flee, documented)
- `4276d93` 2026-10-21 — Art pass: class headgear on slimes and synthesized sound effects
- `8de4507` 2026-10-21 — PWA: manifest, icons and offline service worker
- `f5026fd` 2026-10-21 — Balance harness (tools/balance.py) and report
- `6f908b6` 2026-10-21 — Mod loader: register(), ENABLED, safe loading, example pack and MODDING.md
- `c869559` 2026-10-21 — Localisation: i18n layer and Spanish catalog
- `d81f002` 2026-10-21 — QA M1: a reload mid-battle fights the battle out instead of undoing it
- `a04bad9` 2026-10-21 — QA M2: exact odds shown on the Gacha tab; README, SDD and gacha docstring corrected
- `14eb3c1` 2026-10-21 — QA M4: detect a second tab and pause the stale one
- `160f42a` 2026-10-21 — QA M5: importing a save is previewed, confirmed and keeps the old colony as a backup
- `3513e18` 2026-10-21 — QA M6: visible warning when the browser cannot keep the save
- `e29eb03` 2026-10-21 — QA M7: +1 day at 250 slimes in 0.7 s (healer aura, quarrel scan, compatibility caches)
- `f69d470` 2026-10-21 — QA M8: bounded pulls and colony size, saves written on a timer and when the page is hidden
- `decd291` 2026-10-21 — Fix test helper for the pull cap
- `c44b088` 2026-10-21 — QA M9/M10: time controls in a fixed bottom bar, toasts let taps through; shorter What's new
- `4ba490a` 2026-10-21 — QA M11: keyboard access for cards, dialog roles and focus trap
- `b163ad5` 2026-10-21 — QA minor bugs: Back button, stars text, contrast, tap targets, calmer animation, guarded live sync, spell name checks
- `6c2c1bd` 2026-10-21 — Mobile M1: per-tab scroll, purple ten-pull confirm, safe areas
- `a2191db` 2026-10-21 — Remove the Spanish catalog; keep the localisation framework

### Pull request #22 (merged 2026-10-22)

- `6c6895b` 2026-10-21 — Hats sit lower on the head (clear of face and rarity crowns); brighter slime bodies
- `cebb70e` 2026-10-21 — Avatar redraw: SVG class gear that grows with rarity (hat, item, aura, wings), faces kept
- `a8ce4b5` 2026-10-21 — Sanity: a rarity-scaled mental reserve that caps mood; diminishing returns on talk and pet
- `21bf02e` 2026-10-21 — Slime memory: grudges and thanks from real events shape quarrel odds and stated reasons
- `b8a35bd` 2026-10-21 — Slime minds (phase 2): goals, own decisions with reasons, requests, trust, personality drift
- `3900b19` 2026-10-21 — Balance disciplines: Bard and Druid train at the Archery Range (3 sword / 3 archery / 4 magic)
- `1824d92` 2026-10-21 — Eight hybrids for the new classes (signature skills and capstones); avatars show evolution, hybrid weapon and mastery stars
- `22969c0` 2026-10-21 — Keep scroll positions and the typing box across renders (top bar, tab bar, lists, dialogs)

### Pull request #23 (merged 2026-10-27)

- `90caa71` 2026-10-27 — Minds harness: colony, legendary, recovery and grief scenarios with behaviour targets (tools/minds_sim.py)
- `be510b4` 2026-10-27 — Feuds cool off: spats mend on their own, apologies and friends make peace, time apart after a brawl, at most two brawls then a cold war
- `49a2009` 2026-10-27 — Feelings settle back to a usual mood: trait baselines and a slow contentment, needs simmer but never boil
- `c798b04` 2026-10-27 — Care makes friends, not rivals: a failed talk means not yet, making up counts towards friendship, calmer trait odds
- `e50a0c9` 2026-10-27 — Awakened legendaries read their whole life: settled, at peace, a cog or in despair; despair deepens; leaving needs the Keeper
- `fd57383` 2026-10-27 — Minds docs and regression test: behaviour targets run with the unit tests; decisions, before/after and remaining tasks recorded
- `902401e` 2026-10-27 — About roadmap lists the open Slime minds tasks (58-65); What's new describes the change
- `8cda741` 2026-10-27 — Send a whole party to Scouting, the Wayfarer's Rift, the Starfall Quarry and Places
- `90fdb7c` 2026-10-27 — Goals people actually have: a weighted pool of everyday wishes instead of revenge by default
- `2b05dfb` 2026-10-27 — Meaning for every slime: a week's record, burnout for flat days, and a Praise action
- `e6abc4a` 2026-10-27 — Grief that lasts: one to three weeks by tie, in waves, eased by friends, talks and a gathering at the Memorial Pond
- `7c1ed5f` 2026-10-27 — Coping and comfort: slimes act on bad feelings in their own way, friends cheer each other up, cuddles summed up daily
- `ab7fd69` 2026-10-27 — An inner voice that remembers: talks come from a slime's grief, memories, goal and days, and never repeat within a week
- `ae5f74e` 2026-10-27 — A day at home: meals together, evening hobbies, and a fairer measure of a grind
- `f3a7995` 2026-10-27 — Relationships with texture, personal reactions, and rituals: fading ties, jealousy, apologies, hatch days, feasts
- `66f4444` 2026-10-27 — Why it feels this way: feelings keep their reasons, shown under each one, and a Colony mood panel lists who is struggling and why
- `dcc9da3` 2026-10-27 — Never hang at 'Loading Python runtime': download progress, a stall watchdog with safe-mode fallback, Repair, network-first offline copy
- `6432299` 2026-10-27 — One planning document: ROADMAP.md absorbs TASKS, MINDS, PLAYTEST_F50 and BALANCE, with the full commit history (tools/changelog.py)
- `43c6026` 2026-10-27 — Commit history in ROADMAP.md includes the merge commit itself

### Pull request #24 (merged 2026-10-27)

- `81cf321` 2026-10-27 — Troublemakers judged fairly, removed at no cost, and the Keeper's shadow
- `fdf8f2a` 2026-10-27 — Commit history in ROADMAP.md includes the troublemaker change
- `d165eba` 2026-10-27 — Council: merge suggestions right after quarrels, then collapsible Keep / Flexible / Merge groups
- `4c74934` 2026-10-27 — Commit history in ROADMAP.md includes the Council layout change

### Pull request #25 (merged 2026-10-28)

- `def4b75` 2026-10-27 — Descent strike forces, no waiting after a fight by hand, trainer rules, call back everywhere
- `02b7354` 2026-10-27 — Commit history in ROADMAP.md includes the strike force change
- `65a3df2` 2026-10-27 — Pit sessions look after their party, no taking command in the Pit, sending several groups, call busy slimes away
- `b443251` 2026-10-27 — Commit history in ROADMAP.md includes the session needs and sender change

### Pull request #26 (merged 2026-10-31)

- `278ac7b` 2026-10-31 — Restore the handlers dropped by the sender edit (Grant a request, Talk, Praise ...), add Trades
- `a7dff8b` 2026-10-31 — Commit history in ROADMAP.md includes the handler fix

### Pull request #27 (merged 2026-11-04)

- `ec7bdf3` 2026-10-31 — Dungeon time: x3 inside every dungeon but not hunting or foraging, set place by place
- `1d18e57` 2026-10-31 — Commit history in ROADMAP.md includes the dungeon time change
- `99d1f69` 2026-10-31 — Scouting back on lobby time; rescue speed needs the Tailwind passive (wind mastered), not just a mage
- `98b2e7a` 2026-10-31 — Commit history in ROADMAP.md includes the Tailwind change
- `31466d8` 2026-10-31 — Tell gear and relics apart: sell back vs break down, distinct names, a Guide section
- `e1435ab` 2026-10-31 — Commit history in ROADMAP.md includes the gear and relic wording change
- `3713aac` 2026-10-31 — Eight more elements to fuse: Mist, Geyser, Ash, Clay, Glass, Quicksand, Glacier, Thunderstone
- `88196dd` 2026-10-31 — Commit history in ROADMAP.md includes the new elements
- `975b2e1` 2026-10-31 — Passive skills: 28 perks earned by element, trade, proficiency, fighting style and ties
- `445122b` 2026-10-31 — Commit history in ROADMAP.md includes the passive skills

### Pull request #28 (merged 2026-11-15)

- `b8a2d13` 2026-11-13 — Gentle Keeper badges: milestone floors cleared with few slimes merged or destroyed
- `d04b829` 2026-11-13 — Commit history in ROADMAP.md includes the Gentle Keeper badges
- `0b587ad` 2026-11-13 — Send passive skill definitions once per reply, not with every slime
- `0c59af5` 2026-11-13 — Commit history in ROADMAP.md includes the lighter replies

### Pull request #29 (merged 2026-11-20)

- `ebf3654` 2026-11-20 — Fix the Mossy Burrows crash on a won fight; the wave simulation can call members back
- `e42454e` 2026-11-20 — A clickable tour for a new colony, skippable and replayable from the menu
- `389d6fe` 2026-11-20 — Commit history in ROADMAP.md includes the first-game tour

### Pull request #30 (merged 2026-11-21)

- `fa7455a` 2026-11-21 — One Relics screen, a gear-only Armory, and training on the slime's card
- `87bae32` 2026-11-21 — Commit history in ROADMAP.md includes the tidier screens
- `3263d79` 2026-11-21 — Parties fold to a summary: status, faces, power, synergy, health and morale
- `03a2842` 2026-11-21 — Commit history in ROADMAP.md includes the folding parties

### Pull request #31 (merged 2026-11-21)

- `13e0cc2` 2026-11-21 — Activity badges on slimes' heads; party faces open the slime and are not drawn twice
- `8b67dee` 2026-11-21 — Commit history in ROADMAP.md includes the head badges
- `9c9d3d1` 2026-11-21 — Two-sign head badges: a book with the style or element being trained, a post with a basket when foraging
- `22b48bb` 2026-11-21 — Commit history in ROADMAP.md includes the two-sign badges

### Pull request #32 (merged 2026-11-26)

- `6ea633e` 2026-11-25 — Long wave grinds, ego ascension to 150, more gear and relics, and relic and gear windows
- `94189e4` 2026-11-25 — The Deep Hollow: the Descent goes on to floor 100, exponentially harder below floor 50
- `926edd6` 2026-11-25 — Each class names its spells in its own way
- `c06d64d` 2026-11-25 — Manual fights fit the screen, and the arena animates every action
- `aee3cb4` 2026-11-25 — Roadmap tasks 93-98 and milestone M30; What's new for the Deep Hollow
- `40f82fa` 2026-11-25 — Commit history in ROADMAP.md includes the Deep Hollow
- `786bc7f` 2026-11-25 — Wave rations and camping, gear tiers 4 and 5, and autonomous gear and relic upkeep
- `be760b7` 2026-11-25 — Grouped skills with animations by kind, the fallen shrink away, and a finale for fights led by hand
- `04603cb` 2026-11-25 — Commit history in ROADMAP.md includes grouped skills and wave rations
- `1cb990d` 2026-11-25 — Buildings climb to level 10; the Reliquary and the Relicsmith take over relics
- `e9f4537` 2026-11-25 — Cold Storage for finer trip food; Gentle Keeper limits leave room for ego fusions in the Deep Hollow
- `a263494` 2026-11-25 — Supplies in fights led by hand: hunger and energy warnings, feed, stamina potion and camp
- `98a031f` 2026-11-25 — Commit history in ROADMAP.md includes buildings to level 10 and fight supplies
- `e2640e6` 2026-11-25 — Packs for the trip: food, dishes and potions chosen before departure; forged relics are common
- `f9d6f28` 2026-11-25 — Commit history in ROADMAP.md includes packs for the trip
- `08339d5` 2026-11-25 — Spar stalemates end in a draw; the combat-resource plan joins the open tasks
- `8940016` 2026-11-25 — Commit history in ROADMAP.md includes spar draws and the resource plan
- `fe451a7` 2026-11-26 — Fights run on stamina, mana and nature pools and action points
- `b2c0d18` 2026-11-26 — Commit history in ROADMAP.md includes combat resources
- `2df188d` 2026-11-26 — Roadmap: a web-portal launch with gentle ads comes next, the mobile apps later
- `60681f9` 2026-11-26 — Commit history in ROADMAP.md includes the web-portal task

### Pull request #33 (merged 2026-11-26)

- `8847529` 2026-11-26 — A playtest recorder: an opt-in log of every fight to export and share
- `0b0c90f` 2026-11-26 — Commit history in ROADMAP.md includes the playtest recorder
- `c339566` 2026-11-26 — People becomes Community; each slime gets a Relationships tab
- `1aa5dde` 2026-11-26 — Commit history in ROADMAP.md includes the Relationships tab
- `d2086ff` 2026-11-26 — Slime card sorted, nothing shown twice
- `6f6b8aa` 2026-11-26 — Commit history in ROADMAP.md includes the sorted slime card
- `87d0305` 2026-11-26 — Slimes act on what they want: self-started training, rival spars, post requests, beds first
- `6add38d` 2026-11-26 — Commit history in ROADMAP.md includes self-starting slimes
- `a01598c` 2026-11-26 — The gel allowance for self-started training is set in the menu
- `7ee2dfd` 2026-11-26 — Commit history in ROADMAP.md includes the gel allowance setting

### Pull request #34 (merged 2026-11-26)

- `feba51b` 2026-11-26 — Slimes that want a friend invite them to hunt together
- `5b6f0e7` 2026-11-26 — Commit history in ROADMAP.md includes hunting together

### Pull request #35 (merged 2026-11-27)

- `b7e8e81` 2026-11-26 — Party hunts go to the zone picked on that party's card
- `7ab11a2` 2026-11-26 — Commit history in ROADMAP.md includes the party hunt zone fix
- `de09a06` 2026-11-26 — Drills show the fighting-style XP they give
- `d29c2a7` 2026-11-26 — Commit history in ROADMAP.md includes drill style XP
- `dab421f` 2026-11-26 — Fights train a little of the fighting style; drill and spar picks are per slime
- `9293a5a` 2026-11-26 — Commit history in ROADMAP.md includes style XP from fights
- `817e926` 2026-11-26 — A Gloop Pit session can last a whole day at home
- `434b9a5` 2026-11-26 — Commit history in ROADMAP.md includes the day-long Pit session

### Pull request #36 (merged 2026-12-07)

- `8c4bda0` 2026-12-07 — Performance: slim slime views (the open card gets the full one), no save in read-only replies, lazy compact roster; remove stray preview pages
- `46c2e3e` 2026-12-07 — Slime card uses the layered SVG avatar (face from mood and feelings; evolution, hybrid, capstone and mastery marks)
- `dd46d39` 2026-12-07 — Wiring test knows slime_detail; refresh the commit history

### Pull request #37 (merged 2026-12-07)

- `7e5ef2a` 2026-12-07 — Roadmap: add the leftover avatar, check and store tasks (113-118) and update task 48

### Straight to the main line (2026-12-08)

- `c0a0ecf` 2026-12-08 — Add colony chronicles and summon effects

### Pull request #38 (merged 2026-12-10)

- `825fb1a` 2026-12-09 — Fix: a slime wears a gear piece and a relic in the same slot
- `be7abf8` 2026-12-09 — Roadmap: the web-portal launch as tasks 112-116, reward ads and small banners only
- `ac10045` 2026-12-09 — Commit history in ROADMAP.md includes the gear fix and the portal tasks
- `93db6eb` 2026-12-10 — Commit history in ROADMAP.md after merging main

### Pull request #39 (merged 2026-12-11)

- `dc4b0dd` 2026-12-10 — Fix: the open slime card no longer gets stuck on "Loading..."
- `7277883` 2026-12-10 — Commit history in ROADMAP.md includes the stuck-card fix

### Pull request #40 (merged 2026-12-16)

- `8b52d5b` 2026-12-16 — Troublemaker note on the slime card says why, with the colony's real limit
- `cf77fe8` 2026-12-16 — Commit history in ROADMAP.md includes the troublemaker note
- `6cbfc1f` 2026-12-16 — Troublemaker limit: 10% of the colony, a colony of up to 20 counting as 20
- `697c4c4` 2026-12-16 — Commit history in ROADMAP.md includes the new troublemaker limit
- `d00ed0b` 2026-12-16 — Troublemaker rules use a steadied colony size and real dislike
- `ceabb72` 2026-12-16 — Commit history in ROADMAP.md includes the steadied troublemaker rules
- `0931ba1` 2026-12-16 — Steadied colony size rounds the 30-day average up
- `185173a` 2026-12-16 — Commit history in ROADMAP.md includes rounding the colony size up
- `97e88b2` 2026-12-16 — UI look samples for the Colony tab, behind ?look=a|b|c (off by default)
- `c3ffb20` 2026-12-16 — Commit history in ROADMAP.md includes the UI look samples
- `ad48d26` 2026-12-16 — Cozy rows sample gets a drawn colony behind it (day, and night in dark mode)
- `1b45f81` 2026-12-16 — Commit history in ROADMAP.md includes the drawn colony background
- `a9bcb14` 2026-12-16 — Cozy rows become the standard look, with a drawing per screen
- `1735d8f` 2026-12-16 — Commit history in ROADMAP.md includes the per-screen backdrops

### Pull request #41 (merged 2026-12-17)

- `9bdc885` 2026-12-17 — Drawings for the Pit, Rift, Quarry, More places, Hunts and the Academy
- `098dc80` 2026-12-17 — Commit history in ROADMAP.md includes the step 2 backdrops

### Pull request #42 (merged 2026-12-17)

- `0e39ed3` 2026-12-17 — Retire colony works again, and its Chronicle shows the real numbers
- `c801bec` 2026-12-17 — Commit history in ROADMAP.md includes the Retire colony fix

### Pull request #43 (merged 2026-12-25)

- `211e23a` 2026-12-21 — Each Town sub-tab gets its own drawing behind it
- `4ecb769` 2026-12-21 — Commit history in ROADMAP.md includes the Town drawings

### Pull request #44 (merged 2026-12-25)

- `a89de60` 2026-12-24 — Roadmap 115: the leave-party request is verified, with a test
- `87bb4ea` 2026-12-24 — Commit history in ROADMAP.md includes the leave-party check
- `6d1de9f` 2026-12-25 — Commit history in ROADMAP.md includes the Town drawings and the leave-party check

### Pull request #45 (merged 2026-12-25)

- `f2e4bd7` 2026-12-25 — Council opens on an empty colony
- `68ab699` 2026-12-25 — Community, Guide and About get their own drawings (backdrops step 4)
- `2a0ec82` 2026-12-25 — Commit history in ROADMAP.md includes the step 4 drawings and the Council fix

### Pull request #46 (merged 2026-12-26)

- `367ea00` 2026-12-25 — Roadmap 117: an app store checklist for the first test builds
- `aed2059` 2026-12-25 — Commit history in ROADMAP.md includes the store checklist

### Pull request #47 (merged 2026-12-26)

- `b2b97f2` 2026-12-25 — Roadmap 118: the Gloop Pit is an XP farm by design
- `004b678` 2026-12-25 — Commit history in ROADMAP.md includes the Pit decision

### Pull request #48 (merged 2027-01-01)

- `e970a25` 2027-01-01 — A light version of the SVG slime avatar, for lists and small faces
- `e3a0374` 2027-01-01 — Roadmap 113: the SVG slime at every size
- `7f291a0` 2027-01-01 — Commit history in ROADMAP.md includes the SVG avatars

### Pull request #49 (merged 2027-01-01)

- `5774121` 2027-01-01 — Roadmap 114: SVG avatar polish, and the player's colour at every size
- `549eb7f` 2027-01-01 — Commit history in ROADMAP.md includes the avatar polish

### Not merged yet: branch `claude/overnight-geared-playtest-1798835316`

- `262a351` 2027-01-01 — Playtest harness: a geared mode, and the geared run to floor 100
- `2bec0d9` 2027-01-01 — Build list views without the card-only fields (half the state time)
- `3f7018e` 2027-01-01 — Commit history in ROADMAP.md includes the geared playtest and lighter list views
- `d7092a5` 2027-01-01 — Fix panels overflowing on 320 px phones
- `f1781b6` 2027-01-01 — Commit history in ROADMAP.md includes the narrow-phone fix
- `bb8e2bf` 2027-01-01 — Cap the stat grid's columns at its box too

<!-- changelog:end -->
