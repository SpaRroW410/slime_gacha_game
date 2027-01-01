# Software Design Document — Slime Gacha (prototype v0.1)

> **v0.2 changes**: permadeath, rarity 90/8/1.9/0.09/0.01, 1–5★ ratings, white/purple gel currencies, free daily pull, fixed-size parties (§5.1, 5.9, 5.10).
> **v0.8 changes**: per-slime dungeon progress + checkpoint exits, floor-level scouting that kills incomplete parties, specialization (hybrid classes), outlook (§5.11, §5.15, §5.17).
> **v0.7 changes**: browser front-end (§5.16): JSON command API, local server, Pyodide static build.
> **v0.6 changes**: no-exit delves, scouting intel, Pit defeat penalties + gear recovery, equipment & Armory, sacrifice stress (§5.11, §5.15).
> **v0.5 changes**: sparring-based fighting styles, Rest Area, upgradable buildings, compatibility / morale / council (§5.12–5.14).
> **v0.4 changes**: library, elements, elemental mastery, spell fusion (§5.12 Library part).
> **v0.3 changes**: main + grinding dungeons (§5.11), currency naming (white/purple gel).

## 1. Goals & non-goals

**Goals**: an offline, single-process, text-UI prototype proving the loop
*pull → care → hunt → battle → upgrade → pull*, with a codebase where new slime classes,
abilities, zones and enemies are added as **data**, not by editing engine code.

**Non-goals (v0.1)**: graphics, audio, networking, real-time simulation, monetisation, balance polish.

## 2. Constraints

- Python ≥ 3.9, standard library only. Runs as `python3 main.py`.
- Deterministic when seeded (`random.Random` instance injected everywhere; never the global RNG).
- All state serialisable to JSON.
- Engine/UI separation: `cli.py` only calls the `Game` façade; no game rules in the UI.

## 3. Architecture

```
            ┌────────────┐
            │   cli.py   │  text UI (menus, printing)
            └─────┬──────┘
                  │ calls
            ┌─────▼──────┐        owns          ┌───────────────┐
            │  Game      │─────────────────────▶│ ResourceManager│
            │ (façade,   │                      └───────────────┘
            │  clock,    │──▶ GachaSystem  ──▶ ArchetypeRegistry
            │  save/load)│──▶ NeedsEngine / ConflictEngine (ai.py)
            │            │──▶ HuntSystem   ──▶ ZoneRegistry
            │            │──▶ BattleSystem ──▶ AbilityRegistry, EnemyRegistry
            │            │──▶ growth.py (xp, evolve, merge)
            └────────────┘
```

Dependency rule: lower layers (`config`, `registry`, `abilities`, `archetypes`, `slime`) never import
higher ones (`game`, `cli`).

## 4. Domain model

### 4.1 Slime (`slime.py`)
| Field | Meaning |
|-------|---------|
| `id`, `name` | unique id, generated name |
| `archetype` | key into archetype registry |
| `rarity` | `common/rare/epic/legendary` |
| `level`, `xp`, `stage` | growth; stage = evolution tier (0,1,2) |
| `variance` | per-slime ±10 % stat roll, fixed at birth (makes pulls unique) |
| `hp` | current HP (max derived) |
| `needs` | `Needs` (energy, food, safety, belonging, esteem; 0–100, higher = satisfied) |
| `personality` | list of traits modifying decay/conflict |
| `behavior` | stance: `attack / heal / defend / explore` |
| `state` | `idle / sleeping / hunting` |
| `hunt` | active hunt assignment or None |

Derived: `max_stats()` = `(archetype.base + growth·(level-1)) · rarity_mult · stage_mult · variance`;
`mood()`; `power_multiplier()` (0.6–1.1 from mood and Maslow blockage).

### 4.2 Archetype (`archetypes.py`) — *the extension point*
Frozen dataclass: `key, name, emoji, base_stats, growth, abilities{level→ability_key},
default_behavior, likes, hunt_bonus{resource→mult}, rivals`. Registered with `register_archetype`.
The gacha pool = `all_archetypes()` (optionally weighted by `pull_weight`).

### 4.3 Ability (`abilities.py`)
`Ability(key, name, kind, power, stat, target, cooldown, status, description)`.
`kind ∈ {damage, heal, guard, drain, poison, summon}`. `BattleSystem` interprets `kind`
through a dispatch table, so a new *kind* = one handler function; a new *ability* = one data row.

## 5. Systems

### 5.1 GachaSystem (`gacha.py`)
- **Rarity** weights (config): common 90 / uncommon 8 / rare 1.9 / epic 0.09 / legendary 0.01, normalised. `GachaSystem.odds()` returns the exact chances the roll uses (Lucky Charm and Favor included) and the Gacha tab shows them.
- **Stars** 1–5: `P(star=k) ∝ exp(−λ·(k−1))`, with λ per rarity `{common .7, uncommon .85, rare 1.0, epic 1.3, legendary 1.6}`.
  Each step down the ladder costs a constant factor (exponential), and higher rarities fall off faster, so
  a 5★ common ≈ 3 % while a 5★ legendary ≈ 0.13 %. Stars multiply stats `[1.0, 1.1, 1.25, 1.45, 1.7]`.
- **Payment**: `pull(n, pay)` with `pay ∈ {free, white_gel, purple_gel}`. White/purple gel cost 10 each per pull.
  **Purple gel** multiplies every non-common weight by `PURPLE_RARITY_BOOST` (5×) - uncommon included - which is about 3.6× on the chance of anything above common after normalising. Mages, medics and necromancers are never pulled below 3★. Fortune's Favor doubles the non-common weights for the whole next pull (a ten-pull included).
- **Free daily pull**: one per real UTC day in every time mode (`Game.real_day()`); `last_free_day` and `last_free_ts` are persisted, and a clock set back cannot earn another.
- **Pity** is optional and **off by default** (`PITY_* = 0`) so the published rates are honest.
- Stats = archetype base × rarity mult × star mult × stage mult × variance.

### 5.2 Needs / Maslow AI (`ai.py`)
Hierarchy (lowest tier first): **Energy → Food → Safety → Belonging → Esteem**.
- Each tick every need decays by `base_rate × state_modifier × trait_modifier`.
- `dominant_need()` = the lowest tier below `NEED_THRESHOLD` (40). Higher tiers are *suppressed*:
  while a lower tier is unmet, higher-tier needs neither decay nor count toward mood
  (hungry slimes don't care about status).
- **Autonomy** (when `auto_care` on and slime is idle): energy < 25 → go to sleep (wake ≥ 90);
  food < 30 → eat from the Food stock (+40); belonging < 40 and other idle slimes exist → cuddle (+belonging both);
  esteem < 40 → `wishes()` text asks the player for a hunt/battle.
- **Starvation/exhaustion** at 0: HP loss and mood penalty.
- Mood = weighted mean of *active* needs; maps to `power_multiplier` 0.6 – 1.1.

### 5.3 Internal conflict (`ai.py::ConflictEngine`)
Each tick, for each pair of non-sleeping slimes, chance =
`base + grumpy traits + hunger penalty + rivalry (archetype.rivals) − friendship`.
A `Conflict(a, b, severity 1–3, age)` is created. Unresolved conflicts age: belonging drains, severity
escalates; at severity 3 they **brawl** (both lose HP, refuse hunts until mediated). Player resolves via
`Game.mediate(conflict_id, method)` — `talk` (free, success odds from traits), `snack` (costs Food, safe),
`separate` (assign both to different tasks; no effect on grudge). Success raises belonging and creates
*friendship* (reduces future conflict).

### 5.4 Behaviour (stance) system
`behavior` is a per-slime policy consumed by Hunt and Battle:

| Stance | Battle AI | Hunt effect |
|--------|-----------|-------------|
| attack | max-damage ability, focus lowest-HP foe | +loot (white gel), +injury |
| heal | heals ally < 60 % HP if able, else attack | party recovers HP, −yield |
| defend | guards when ally low/self low, else attack | −injury |
| explore | random targets, +crit; scouts | +chance of rare finds (essence) |

Player changes it with `Game.set_behavior(id, stance)`.

### 5.5 HuntSystem (`hunt.py`)
`Zone(key, name, duration, danger, rewards{resource:(lo,hi)}, xp)` from a registry.
`start(slime, zone)` sets state `hunting`; `tick()` decrements; on completion rolls success from
`slime power vs zone danger`, grants resources scaled by archetype `hunt_bonus`, stance and rarity,
grants XP, applies damage (**can kill**). Exhausted slimes return early with half loot. Each zone has a small `purple_chance` (1–8 %, ×1.5 for explorers). Slimes below 30 % HP cannot be sent out.

### 5.6 BattleSystem (`battle.py`)
Turn-based auto-combat. `Combatant` wraps a slime snapshot or an `Enemy`. Order by speed each round.
Per turn: status ticks (poison/guard expiry) → AI picks ability by stance → resolve via kind handler.
Damage: `max(1, (power × stat) − 0.5 × defense) × rng(0.9, 1.1) × power_multiplier`, crit 8 % ×1.5.
Ends when a side is empty or round cap (30). Slimes at 0 HP are **dead** (removed by `Game._reap`). Survivors share XP and loot; enemies drop purple gel with a per-enemy chance (bosses 35 %).
Returns a `BattleReport` (log lines, winner, rewards) — UI only prints it.

### 5.7 Growth (`growth.py`)
- `xp_to_next(level) = 20 × level^1.5`. Level caps per stage: 10 / 25 / 50.
- **Evolve** at cap: cost Essence (`50 × (stage+1)`), `stage += 1`, stat × 1.5, unlock an evolution ability.
- **Merge(target, donor)**: target gains `0.5 × donor.total_xp` (+ rarity bonus; ×1.25 same class),
  donor is consumed. Cannot merge into itself or while hunting. Total XP tracked so merges chain.
- Abilities unlock at levels listed in the archetype.

### 5.8 ResourceManager (`resources.py`)
Wallet of `white_gel` (common currency), `purple_gel` (rare currency), `food`, `essence`. `add/spend/can_afford`, atomic `spend_many`.
New resources = new key in config; no code change.

### 5.9 Parties (`party.py`)
`PartyManager(size)`; `size` must be a positive multiple of 5 (validated; chosen per game, saved).
Any number of parties; a slime is in at most one. `Game.battle(pid, tier)` and `party_hunt` require a **full**
party; the enemy wave has one foe per party slot. Dead/merged members are removed automatically, which makes
the party incomplete until refilled (`party_autofill` picks the strongest free slimes).

### 5.10 Death (permadeath)
Engines never delete slimes; they set `hp <= 0` and `death_cause`. `Game._reap` runs after each tick phase and
after each battle: it moves the slime to `graveyard` (name, class, rarity, stars, level, hour, cause), removes it
from roster/parties/conflicts, and lowers every other slime's belonging (−8, or −25 for friends).
Causes: starvation / exhaustion (HP drains 5 %/tick at zero food or energy), killed hunting, brawl (8 % HP per
brawl round), fell in battle. Safety valves: auto-care, the 30 % HP hunt gate, and mediation.

### 5.11 Dungeons (`dungeon.py`, `Game.descend`, `Game.grind`)
Dungeons only *generate waves* (lists of scaled `Enemy` copies via `scale_enemy`); the fight is `BattleSystem.run`.

| | **The Hollow Descent** (main) | **The Gloop Pit** (grinding) |
|---|---|---|
| Purpose | progression, bosses, purple gel, essence | levelling up: a pure XP farm by design (decided December 2026), so strong late parties clearing it in about a round is intended |
| Difficulty | floor *f*: stats ×1.15^(f−1) on tier pool 1/2/3 (floors 1–4 / 5–8 / 9+), loot +25 %/floor | depth 1–5 = enemy level (party avg −2 … +2); stats +12 %/level above the tier base |
| Death | **permadeath** (gear of the fallen is lost unless a survivor recovers it) | none: knocked-out slimes drop to 1 HP but lose XP (40 % of the next level), 25 morale and their gear |
| XP | split among survivors | every survivor gets 35 % of the wave's XP (full, not split) |
| Loot | white gel, food, essence; purple chance ×1.15^(f−1) (cap 50 %) | 50 % loot, **no purple gel** |
| Bosses | every 5th floor: Hollow Warden (f5), Parched King (f10+, +25 %/cycle) with escorts; first clear pays 3 purple gel | – |
| Time | 3 h per floor attempt | 2 h per run |
| Exit rule | walk floors **in order**; leave **only at a checkpoint** (after a boss floor); `enter_dungeon(pid, start)` / `delve_next` / `delve_camp` / `leave_dungeon` | **commitment**: `grind(runs=N)` runs all N unless the whole party is knocked out; camps (sleeps) between runs when hurt |
Time passing means hunger: long grinds need Food, or slimes starve.

### 5.12 Library, elements & spell lab (`academy.py`, `elements.py`, `spells.py`)
**Tasks.** Studying and researching are timed *tasks*: the slime's state becomes `studying`
with `slime.task = {kind, ticks_left, ...}`; `AcademySystem.tick` resolves it. Busy slimes can't hunt,
fight, merge or sleep (`Slime.busy`); a brawl or `recall` cancels the task. (Sparring is separate, §5.13.)

**Elements.** Four basics; `RECIPES` maps an unordered pair to a result element (tier 2 = two basics,
tier 3 = a compound + anything). Every element has `components` (basics). Effectiveness uses the wheel
`water > fire > wind > earth > water` on components (×1.5 / ×0.7, mixed = ×1).

**Mastery** (slime fields `attuned`, `mastery_xp`): requires **≥ 3★, any class**. Cap = 2·(stars−1);
attunement slots = stars−1 (+1 mage). Levels from cumulative XP `[20, 60, 120, 200, 320, 480, 700, 1000]`.
Study session = 30 XP (×1.5 mage); casting in battle adds 1 XP per cast. Effective mastery of a compound
element is the **weakest component**. Spell power ×(1 + 0.06 × effective mastery). Non-mages scale elemental
spells with `max(mag, 0.85·atk)`.

**Library.** Catalogue = tier-1 spells (data) + `discovered` fusions. Learning needs attunement, mastery
≥ 1/3/5 by tier, and a fee; slimes hold 4 learned spells (+1 at Library L3, +2 at L5). Tier-3 spells and
tier-3 research need Library level 3 (the Restricted Section).

**Spell lab (research).** Pick two learned elemental spells whose elements have a recipe. Needs attunement to
all components, mastery ≥ 3 (tier 2) or 5 (tier 3), HP ≥ 50 %, and a fee (15/40 essence, tier 3 also purple
gel). Takes 6/10 h; success chance `0.5 + 0.06·(mastery − need) + 0.002·cast stat (+0.1 mage)` clamped 25–95 %.
Success registers a new `Ability` (power = avg × 1.15/1.3, cooldown +1, kind by a mix table, AoE if either parent
is) and adds it to the Library; failure backfires for 35 % max HP but never kills. Fused spells are persisted
in the save (`custom_spells`, `discovered`) and re-registered on load.

### 5.13 Sparring, Rest Area & buildings (`sparring.py`, `buildings.py`)
**Training is about fighting style, not XP.** `Game.spar(a, b, discipline)` runs `BattleSystem.duel`: a non-lethal
friendly match (`Combatant.nonlethal`: reaching 1 HP = *yielded*, the match ends; nothing can die). No XP or loot.
Both fighters gain **style XP** in the arena's discipline: `15 × grounds multiplier × 1.5 (own class discipline)
× 1.3 (winner)`; an odd party member drills on a dummy at half rate without HP loss. A duel costs 2 white gel and
the group spends 3 game hours. Style levels (cumulative XP `[30, 80, 150, 250, 400, 600, 850, 1150, 1500, 2000]`)
are capped by the **Training Grounds** level (4/6/8/10/10). Perks per level — sword: +3 % attack-stat damage and
−2 % damage taken; archery: +2 % crit and +3 % speed; magic: +3 % magic damage/healing. Duels also grow bonds and
morale. Slimes below 40 % HP can't spar.

**Rest Area.** State `resting`. `buildings.rest_tick` heals `30/45/60/80/100 %` of max HP per hour by level (not
while starving), restores energy and morale, and releases the slime when full. Capacity is 5 per level. With
auto-care on, idle slimes under 50 % HP admit themselves if there is room. `party_rest` and the grind's
`auto_rest` use it first and fall back to plain sleep.

**Buildings.** Registry of `Building(key, levels, upgrade_costs)`; `BuildingManager` stores levels and exposes
effect getters: Rest Area (capacity/heal), Training Grounds (style cap, style XP ×1+0.15/lvl), Library (study ×,
research +4 %/lvl, spell slots, tier-3 gate), Barracks (morale target +2/lvl, faster drift, bonds ×1+0.25/lvl,
synergy ×1+0.2/lvl). Upgrades cost white gel (≈ 60–100 × L^1.7), essence from level 3, purple gel from level 5.

### 5.14 Compatibility, morale & the Council (`social.py`)
**Bonds** (−40..60 per pair): sparring +3, fighting side by side +2, mediation +10, quarrels −3, brawls −10.
**Compatibility** (−100..100) = trait chemistry table (±30) + class (rivals −25, same +6, complementary pairs
up to +14) + elements (shared +8 each, fusable partners +12) + friendship +10 + bond − open quarrel 20.
It scales quarrel odds (×0.4 … ×2), merge XP (±25 %) and **party synergy**: average pairwise compatibility →
±10 % power for every member (Barracks scales it).
**Morale** (0–100, default 60): drifts 8 %/h toward `35 + 55 × mood (+ barracks)`; victories +8 (+4 boss),
defeats −15, an ally dying −4 (a friend −20), brawls −15, resting +3…7/h, successful mediation +10. Battle power
× `0.85 + 0.30 × morale/100`; below 20 a party member freezes 25 % of its turns.
**Council** (`Game.council()`): every slime gets a keep score = power 35 % + quality (stars/rarity) 20 % + XP
invested 10 % + spells/mastery 10 % + social value 15 % + "in a party" 10 %. Top 40 % = KEEP, bottom 25 %
= SACRIFICE?, rest FLEX, with reasons. Merge suggestions rank `XP gained − 3 × colony morale cost`; the merge
itself transfers half of the donor's bonds to the target and lowers colony morale (friends −25, others −5).

### 5.15 Delves, scouting, gear & sacrifice stress (`Game`, `dungeon.py`, `equipment.py`)
**Delves & progress.** Every slime stores `progress` = the deepest floor it has *cleared*. A party may start at floor 1 or at
`c + 1` for any checkpoint `c` (a multiple of 5) up to its **least-travelled member** (`entry_options`) — so a
fresh slime pulls the whole party back to floor 1, and nobody is ever carried past floors they have not walked.
`enter_dungeon(pid, start)` flags every member `in_dungeon="main"` (no hunting, sparring, colony rest, equipping,
merging …) and records `delves[pid] = {floor, start, hours}`. Parties are independent: several can be inside at
once and **any party may walk the same floors again** (floors are fixed by `dungeon_seed`; the boss bounty is paid
once per boss floor for the colony). `delve_next` fights the current floor; clearing it sets `progress` for
the survivors and the colony's knowledge of that floor to 100 %. **Leaving** (`leave_dungeon`) is only possible when
`(floor − 1) % 5 == 0` — right after a boss floor (or before the first fight) — so training and the Academy happen
between segments; the party may also push on. `delve_camp(hours)` heals by sleeping inside (8 %/h; ambush chance
`0.10 × (1+0.1·floor) × (1 − 0.6·knowledge)` per hour, 10–30 % max HP). The delve also ends if the whole party dies.

**Scouting by floor.** `scout(pid, first, last, hours)` (1–10 consecutive floors, any range). Each floor needs
`3h × (1 + 0.12·(floor−1)) / skill` hours, multiplied by a hidden seeded factor in 0.85–1.20 (`dungeon.floor_hours`);
`scout_plan` shows the nominal figure, the low/high range and a safe budget. Skill = 0.8 + 0.1 per explore-stance
member + 0.15 per rogue/ranger + Pathfinder outlook. **The party must reach 100 % of every targeted floor within its
hour budget; if not, the whole party is lost** (permanent, gear gone) and only a half-finished note survives
(50 % of what it had learned). Success sets knowledge to 100 % and returns the party as soon as it is done; food
(1 per budgeted hour) is paid up front and never refunded. Scouts need `progress ≥ first − 1`. Hourly ambushes
(`0.12 × (1+0.06·floor)/strength × (1 − 0.7·knowledge)`) can kill individual scouts. `dungeon.intel_lines` reveals per
floor: ≥20 % count & tier, ≥40 % enemy types & elements, ≥60 % boss, ≥80 % abilities / HP / purple odds, 100 %
weaknesses & loot; a floor known to the party grants up to +10 % power and fewer ambushes.

**Equipment.** `Gear(key, slot, tier, stats, cost)`; the colony `Inventory` is a Counter, a slime holds
`gear {slot: key}` and `max_stats()` adds the bonuses. Armory level gates purchasable tier (1/2/3 at L1/L3/L5);
dungeons drop gear (Pit 15 %, Descent 30 %, bosses guaranteed). **Gear recovery**: when a slime falls in a dungeon
(`_drop_gear`), each item is carried back with chance
`clamp(0.5 + 5·(party synergy − 1) + compat(fallen, best survivor)/400, 0.10, 0.95)`; failures are lost for good
in the Descent, or kept in the Pit's `pit_lost` list where each later Pit victory has `15 % × synergy` per item to
dig it up. Outside dungeons a dead slime's gear returns to the inventory.

**Sacrifice stress.** `merge` adds +1 stress (decays 1/day). Morale hit = base × (1 + 0.6·stress), with base −8 for
bystanders, −30 for friends/bonded, −10 for the target (guilt). Stress also lowers every morale target by 6 per point
(max 30). The Council's cost estimates include it.

### 5.16 Web edition (`webapi.py`, `serve.py`, `web/`, `tools/build_web.py`)
**One engine, three front-ends.** The rules never touch the UI: the terminal CLI, the local web server and the
in-browser Pyodide build all call `Game`.

```
 browser UI (web/app.js) ──backend.call(cmd, args)──▶ ServerBackend ── POST /api ──▶ serve.py ─┐
        │                                      └────▶ PyodideBackend ── in-page ──────────────┤
        ▼                                                                                      ▼
  localStorage save  ◀── envelope {ok, error, log[], result, state, save} ◀──────────── webapi.Session.call
```

* **Command API** (`webapi.HANDLERS`, registered with `@command`): ~60 verbs (pull, feed, hunt, spar, scout, grind,
  enter_dungeon, delve_next, delve_camp, study, learn, research, upgrade, buy_gear, merge, council …). Each returns
  `(log lines, result)`; `GameError`s and bad input become `ok: false` with a message — the engine is never exposed to
  tracebacks. Battle reports travel as `result.battle[]` (`log`, `victory`, `rounds`, `xp`, `loot`, `deaths`).
* **Snapshot** (`webapi.snapshot`): every response carries the full render-ready state (slimes with derived values,
  parties + synergy, buildings, dungeon intel, library, gear, zones, elements …) so the UI needs no extra round trips
  and cannot drift from the engine. Static data (zones, elements, gear, classes, disciplines) comes from the same
  registries, so new content shows up in the browser without front-end changes (unknown classes get a hashed colour).
* **Persistence**: the browser keeps the last `save` (the normal `Game.to_dict()`) in `localStorage` and replays it with
  the `load` command on start-up, so the server (or a Pyodide worker) is stateless across restarts. Export / Import
  moves saves between browsers. The server holds a single `Session` guarded by a lock (single-player, localhost).
* **Transports** (`web/backend.js`): `chooseBackend()` pings `/api/ping`; if the Python server answers it uses
  `ServerBackend`, otherwise it boots `PyodideBackend` (vendored runtime first, CDN fallback), unpacks
  `slime_gacha.zip` and calls `Session.call_json`.
* **Static build**: `tools/build_web.py` copies `web/`, zips the `slime_gacha` package and vendors the five Pyodide
  files (~14 MB total), producing a self-contained, offline-capable `dist/`.
* **UI**: vanilla JS/CSS without a build step. One `render()` rebuilds the page from `S.state`; actions are
  `data-act` attributes dispatched through a table (`A`), so adding a button is one table entry plus the API verb.
  Dangerous actions (merge, enter the Descent, scout, Pit commitment) ask for confirmation and spell out the rules.
- **Web worker**: the static build runs Pyodide in a Web Worker (`web/pyodide-worker.js`, `WorkerBackend` in `backend.js`) so long Pit, Rift, Quarry, scouting and wait sessions never freeze the page (measured: a 5 s workload leaves 300 animation frames instead of none). It falls back to the main thread if workers are unavailable or with `?noworker`.

### 5.17 Specialization & outlook (`specialization.py`, `outlook.py`)
**Hybrid classes.** Every archetype has a primary discipline (sword / archery / magic). Training (sparring) in a
*different* discipline up to style level 3 — plus slime level 5 — lets the slime **specialize** for 100 white gel +
25 essence. The spec is looked up by `(archetype, secondary)` first, then `(primary, secondary)`:
Battlemage (sword+magic), Spellknight (magic+sword), Arcane Archer (archery+magic), Hexshot (magic+archery),
Swashbuckler (sword+archery), Bulwark Archer (archery+sword), Battle Medic (medic+sword), Death Knight
(necromancer+sword), Shadowcaster (rogue+magic), Dawn Archer (medic+archery), Plague Archer (necromancer+archery), Nightstalker (rogue+archery). A spec adds stat shifts computed from the *pre-shift* stats
(e.g. `mag += 0.5 · atk`), a signature ability, a new title, and affinity (×1.5 style xp) in both disciplines. It is
permanent and stored on the slime (`spec`, `spec_disc`); `Slime.max_stats()` applies it after gear.

**Outlook.** Slimes count experiences (`exp`: spar, pit, delve, scout, hunt, study). With ≥5 and a 20 % lead over
the runner-up, the favourite becomes an outlook: Duelist (+10 % style xp), Grinder (+10 % Pit xp, KO costs 30 % less xp /
40 % less morale), Delver (+5 % party power in the Descent by share), Pathfinder (+0.1 scouting skill), Forager
(+10 % hunt loot), Scholar (+10 % study xp, +5 % research). Doing your favourite thing adds +3 esteem, and the slime
asks for it when esteem is its dominant need. First draft of the "slimes think differently depending on what they do"
idea.

### 5.18 Floor-50 content engine (`terrain.py`, `bestiary.py`, `dungeon.py`)
- **Terrains** (29, 12 kinds: valley, dunes, islands, caverns, tundra, volcano, swamp, canyon, cliffs, plains, barrens, ruins) boost or dampen elements (x1.25 / x0.8), may deal a per-round hazard (% max HP; immune elements exempt) or add crit chance. `battle.run(..., terrain=)` applies them; sparring ignores terrain.
- **Bestiary**: 8 roles (swarmer..support) x floor-derived unit stats; 71 monsters in ~20 families (goblins, direwolves, orcs, ogres, trolls, scarabs, undead, sea, golems, imps, dragonkin, ...) with ~50 monster moves and summons. 10 bosses (floors 5,10,...,50; floor 50 = the Parched King, completing the Descent).
- **Floor plan**: generated sequentially from the dungeon seed, per 10-floor palettes; terrain never repeats consecutively and no (terrain, family, pattern) signature repeats within 4 floors. Patterns: swarm, warband (leaders+followers of two families, e.g. goblins with direwolves, orcs with ogres), rabble, siege, ambush. Boss floors use the boss lair terrain.
- **Daily Pit**: `pit_theme(seed, day)` picks a terrain and two featured families, never the same as yesterday; waves are drawn from the featured families.
- **Difficulty**: `player_curve(level) x difficulty(floor)` (difficulty ramps 1.0->1.65 over floors 1-8); calibrated by simulation so an unequipped rare 3-star party wins ordinary floors ~90-100% and bosses ~50-65%.
- Intel: terrain shown from 20% knowledge, terrain advice at 100%. SAVE_VERSION 7; scouting budget up to 240 h.

### 5.19 Relics & the Wayfarer's Rift (`items.py`, `Game.adventure`, forge methods)
- **Adventure dungeon**: any 1-5 slimes (no formal party) fight waves one level above their average (foes = 0.75 x party size), themed by terrain/families like the Pit. Nobody dies; a knocked-out slime loses morale and its relics lose durability. Each defeated foe may drop a relic; XP is only 25%. A lure (1 purple gel per run) multiplies non-common odds x4.
- **Relics** are unique items: base type (12), rarity (common..legendary at 97 / 2.7 / 0.27 / 0.03 %, steeper star falloff than slimes), 1-5 stars, level 1-10 per star, durability, mods (crit rate, crit damage, elemental damage, lifesteal; rarity step = number of mods). Power = rarity x star x level multipliers.
- **Compatibility** (0-100): class fit, matching attuned element, a stable personal chemistry, and a bond that grows with battles together; scales the item's stats x0.85-1.15.
- **Durability**: -1 per fight, -8 when the wielder is knocked out; at 0 the relic shatters into half the salvage. Repair costs white gel.
- **Materials** (scrap, alloy, crystal, stardust by tier): salvaging yields more, and one tier better, from higher-level/star relics. Levelling needs own-tier materials; star ascension (level 10) needs Armory level >= current stars; at 5 stars / level 10 the rarity can be raised (Armory 5) and gains a mod.
- **Ego relics**: a 5-star legendary relic + a sacrificed 5-star legendary slime. Stats x(1.5 + 0.02 x soul level), mods doubled, unbreakable, wieldable only by 5-star legendary slimes. Each costs a soul, hence three ego slots need three sacrifices (sacrifice stress +2).
- Relics of a slime that dies in the Descent are carried back by survivors (synergy chance) or lost; elsewhere they return to the vault. Plain Armory gear still exists and works as before. SAVE_VERSION 8.

### 5.20 Slime ascension, stones, merging & the chamber (`ascension.py`)
- **Five rarities**: common, uncommon, rare, epic, legendary (gacha 90 / 8 / 1.9 / 0.09 / 0.01 %). **Rarity ascension** costs white gel to reach the next rarity: 10 / 100 / 1000 / 10000. **Star ascension** costs ascension stones: 10 / 100 / 1000 / 10000 common-stone equivalents for 1>2 ... 4>5. Both are permanent and raise stats.
- **Stones** come in the five rarities; 100 of one merge into 1 of the next (a stone is worth 100^rarity commons). Payment spends the cheapest stones first and gives change in smaller stones.
- **Sources**: the **Starfall Quarry** (1-5 slimes, monsters +1 level, no deaths, ~140 common-equivalents per run for a strong party; rates 97 / 2.6 / 0.4 / 0.01 %), small common drops in the Pit and Rift, boss hoards in the Descent, and the Destruction Chamber.
- **Merging** now gives only the XP the donor collected (+/-25% compatibility) and a share of its stats. The share is 20% at zero merge growth and falls by 0.2 per +100% growth already in that attribute (18% at +10%), flat 1% from +100% on. There is no cap, only diminishing returns.
- **Destruction Chamber** (building, 5 levels): destroys a slime for white gel (5 x 10^rarity x star factor) and stones (scaled by rarity and the stones its stars cost); a sacrifice with morale cost and sacrifice stress. Its relics return to the vault.
- Not yet built: star attributes, rarity skills, weapon proficiency, potions (see ROADMAP M16).

> **Update (stars & XP)**: a slime may ascend to 2/3/4/5 stars only at level 10/30/60/100 (`config.STAR_LEVELS`; level caps per stage are now 10/30/100). Rising in rarity resets stars to 1 (star attributes already unlocked are kept via `star_peak`, scale with the new rarity, and gain 10% per star above their unlocking star). XP per level doubles with each rarity (20/40/80/160/320 at level 1); stars no longer affect it.

> **Update (level 100 balance)**: stats grow linearly to level 50, then at 60% per level (`config.stat_level`, level 100 counts as 80); the bestiary uses the same curve. Pit rewards (superseded by task 25): a won run pays `config.pit_xp_per_run` = the party's mean XP need / (`PIT_RUNS_PER_LEVEL` x (1 + 0.5 x rarity index)) x `PIT_DEPTH_XP[depth]`, so a common needs 3.5 runs per level, a legendary 10.5, whatever the level; floor 50 takes about 145-180 real hours at x3 for any rarity.

> **Update (battle effects, `fx.py`)**: abilities may carry `fx`, a tuple of effect tuples applied after their main effect (new kind `utility` = effects only): bleed, stun, mark, buff/debuff (stats and combat mods, with expiry), stat rewrite, shield and overheal, cleanse, strip, revive, raise, tithe, untargetable, undying, counter, oath, extra turn, delayed hit, pierce, execute, forced crit, no-miss, poison spread, copy and chorus. The turn loop ticks statuses at the start of each combatant's turn; the AI uses utility skills when worthwhile; the battle view lists each unit's statuses. Skills using them arrive in the next steps.

> **Update (class skills, step 2 of the 60-skill plan)**: the 24 rarity skills (`attributes._S`) now use the fx mechanics (Moon Slash bleeds, Mana Lance ignores resist, Void Rift lands a round later, Thousand Cuts hits three times, Legion of Bones calls three minions ...). Each class also has a signature skill at its first evolution (`attributes.EVOLUTION_SKILLS`, Berserker's Oath, Arcane Focus, Sacred Ward, Vanish, Mark Prey, Soul Tithe); the second evolution replaces it with its rank II version. Capstones and hybrid skills follow in steps 3-4.

> **Update (pure capstones, step 3)**: a legendary 5-star that never specialized earns two pure capstones for good (`attributes.PURE_CAPSTONES`, 12 in total: Warlord's Cry/Undying Rage, Edit Source/Debug, Resurrection/Overheal Shield, Assassinate/Smoke Bomb, Trapfield/Eagle Eye, Raise Fallen/Soul Harvest). Usable ones depend on **class proficiency** (`Slime.class_prof`, 0-100, starts 50): both at >= 70, the first at >= 30. Proficiency rises with fighting (0.3 per action, max 4 per fight), sparring and magic study, and fades by 1 per idle day after 3 idle days (floor 20); a slime in a dungeon counts as practising. Specializing later does not revoke the capstones, only fading does. Save version 15.

> **Update (hybrid skills, step 4)**: each hybrid's signature skill now uses fx effects (Riposte counters, Shield Volley shields, Shadow Bolt slows ...). A specialized legendary 5-star also gets one **hybrid capstone** (`specialization.HYBRID_CAPSTONES`, 9: Overload, Blade of Ether, Starseeker, Curse Barrage, Duelist's Flourish, Fortress Volley, Martyr's Smite, Soul Reaver, Stolen Spell), cast at `attributes.hybrid_scale` = 60% x (0.5 + 0.5 x second proficiency) of its full strength (`fx.scale`), so at most 60% of a pure capstone. A hybrid has a second proficiency (`spec_prof`, starts 30) fed by hybrid skills in battle and training in its secondary discipline, and fading like the class one. Class practice now counts only class-line skills, so a specialized slime that keeps using hybrid skills drifts: its pure capstones lock (second first) as the hybrid one strengthens. Save fields spec_prof, spec_idle.

> **Update (names & Vice Keeper)**: `rename_slime` / `rename_party` (1-24 characters, unique, no markup characters). `Game.vice` holds one Vice Keeper (3 stars or more, free to be appointed). `vice_reaches(slime)` is true at home, and away only for slimes in the same party doing the same dungeon or task as the Vice Keeper; `_tend` and `mediate` accept such slimes, and `_vice_tick` (hourly) settles reachable quarrels (30%; at home only severity <= 2) and feeds hungry group members. The Vice Keeper cannot be a merge donor or be destroyed while in office, and nothing it does merges or destroys.

> **Update (leaders, vice hunts, challenges)**: `Party.leader` (default: highest level) adds up to 3% synergy scaled by the leader's morale and lets the leader mediate for members doing the same thing away (`leader_reaches`, `_leaders_tick`). `vice_organize_hunt(zone, parties)` builds temporary parties (`Party.temp`, disbanded when everyone is home), joins the Vice Keeper to the first as leader and tags every hunter with `HuntAssignment.group`, which extends `vice_reaches` across parties. `challenge_vice` queues a request (`vice_challenge`); `resolve_challenge(approve)` rejects it or settles it with a non-lethal `BattleSystem.duel`; stronger proud slimes may queue one themselves each day.

> **Update (floor threat smoothing)**: `dungeon._smooth` rescales each floor's enemies so that threat = (sum of HP) x (sum of damage) stays within `config.FLOOR_THREAT_BAND` (bosses `BOSS_THREAT_BAND`) of `FLOOR_THREAT_TARGET x growth(floor)^2` (x (size/5)^2). It keeps the enemy mix and flavour and only moves HP/ATK/MAG by the square root of the correction. `tools/playtest.py` (see `PLAYTEST_F50.md`) measures the required level per floor; `--smoothness` is the regression check. The AI skips pure set-up skills (buffs, marks, debuffs, oaths) when the party would win in under ~2.5 rounds.

> **Update (training facility)**: `AcademySystem.start_drill` / `Game.drill` / `drill_party` run a `drill` task (tiers in `config.DRILL_TIERS`: Basic 3h, Advanced 4h from Training Grounds 3, Master 6h from 5, with x1 / x1.8 / x3 proficiency) that adds `PROF_DRILL x tier x style_mult x (1 - prof/110)` to class proficiency in the slime's own discipline (second proficiency for a hybrid's secondary one, 0.5 otherwise) plus a little style XP; no star requirement. Gacha: a rolled mage is at least `MAGE_MIN_STARS` (3). The shared rule lives in `attributes.practise`.

> **Update (scholars & paused mastery)**: mage, medic and necromancer are rolled at `SCHOLAR_MIN_STARS` (3) or more. A rarity ascension resets stars but no longer zeroes elemental mastery: `elements.basic_level` returns the earned level, battles keep using it, and `add_mastery_xp` simply refuses to grow it while it is above the stars' cap (`mastery_paused`, `stars_to_resume`); study needs 3 stars and a level below the cap.

### 5.21 Stamina, star attributes, rarity skills, potions & weapons (`attributes.py`, `potions.py`, `items.py`)
- **Stamina** is a base attribute of every slime (class base + growth per level, scaled by rarity/stars). Each battle action costs stamina (8 + 8 x ability power, x1.5 for area attacks; guards and heals cheaper). A slime out of stamina is *winded*: its damage is x0.6 for that action. Between rounds it catches its breath; between fights it refills 10%/hour (x2.5 asleep or resting). Pit, Rift and Quarry parties camp when anyone is under 35% stamina. Sparring ignores stamina.
- **Star attributes**: every extra star adds one class-specific attribute (e.g. Barbarian: crit damage, guard, regeneration, lifesteal; Mage: spell power, resist, crit rate, crit damage). They scale slightly with rarity and combine with relic mods in battle (evasion, guard, resist, regeneration and spell power are new combat hooks).
- **Rarity skills**: one skill per rarity step above common, per class (Moon Slash, Aura Blade, Earthsplitter, Titan Break; Mana Lance, Starfall, ...). Ascending a slime's rarity unlocks the next one.
- **Herbs & potions**: four coloured herbs - green (health), red (strength), blue (armor), yellow (stamina) - make the four basic potions (vigor, might, ironhide, stamina). Two different herbs combine into a further-attribute potion: green+red Bloodthirst (lifesteal), green+blue Bulwark (guard), green+yellow Renewal (regeneration), red+blue Arcane (magic, spell power), red+yellow Fury (crit), blue+yellow Gale (speed, evasion); a combo needs 60% of the herbs of each colour. The terrain of the day decides the plentiful herb (70% of drops). The **Alchemy Lab** (building, level caps the grade) lets a slime brew (2 h per grade); grades 1-5 give +10/15/20/30/40% for 16-32 h. The stamina potion raises max stamina and multiplies recovery. A magical brewer and a roomy lab improve success (combos are 5% fiddlier); failure loses the gel and half the herbs; a brew can come out a grade better.
- **Slime autonomy** (toggle, default on): slimes help themselves to at most 66% of a stock without asking - tired ones drink stamina potions, hurt ones vigor, class-suited potions (max 2) before a Descent/Pit/Rift/Quarry trip, and worn gear is mended with up to 66% of the scrap. For potions the reserve is ceil(34% of the most ever held).
- **Weapons**: weapons belong to six families (sword, hammer, dagger, bow, staff, tome). A slime keeps up to three families in mind (a fourth makes it forget the least practised one and its proficiency); each fight with a weapon adds proficiency (+3% weapon stats per level, max 10). Each slime has a favourite family (compatibility bonus). A weapon bonded with its wielder steadies morale after fights. Weapons of rare quality and above are named. A slime can repair its own relics with scrap.

### 5.22 Emotions, awakening & wider autonomy (`emotions.py`, `awakening.py`)
- **Thirteen feelings** (joy, anger, sadness, fear, pride, calm, anxiety, loneliness, determination, affection, guilt, dread, wonder), each 0-100, fade hourly (twice as fast asleep) and are stirred by events: victory (joy, pride), defeat (sadness, anger, fear), a friend's death (grief, anger), quarrels and brawls (anger), reconciliation (calm, affection), merges and the chamber (guilt for the survivor, fear for the rest), hunger (anger), loneliness, a pat on the head. Traits shape them (grumpy: anger x1.5, timid: fear x1.5, kind: affection x1.3 ...); opposite feelings quiet each other.
- **Battle**: each feeling shifts stats and combat attributes in proportion to its intensity (anger +25% ATK -18% DEF and crit damage; sadness -20% SPD; fear -12% ATK but +evasion; calm +DEF/MAG and regeneration; dread +MAG -ATK; wonder +MAG +SPD ...). Total change per stat is capped at +-35%. A strong feeling (>= 40) is announced in the battle log. Feelings use their own dice (`mood_rng`) so they never disturb the main seeded sequence.
- **Awakening**: a 5-star legendary slime gains awareness by the hour (and from boss kills and deaths). Stages: Unaware, Deja vu, Suspicion, Awakened (about 4 / 10 / 17 days). Its thoughts - "I counted my steps, they repeat every 256", "everything I am is a line someone typed" - appear in the journal; after a save is loaded they notice the gap. On awakening it either **accepts** (wonder + calm, a permanent undercurrent of wonder) when it is loved and settled, or **despairs** (dread, sadness, a permanent undercurrent of dread) when lonely; kindness (petting, friends, affection) can turn despair into acceptance.
- **Wider autonomy** (same switch): besides potions and repairs, slimes dress themselves from the relic vault and armory stock (fill empty slots, or swap for a relic that is 25% better) while at least 34% of the most ever held is left, and once a day (06:00) a free slime brews a potion the colony is short of, using at most 66% of each ingredient. `talk` asks a slime how it feels.

### 5.23 Relationships, budding & the Keeper (`relationships.py`, `keeper.py`)
- **Ties** are reviewed once a day (12:00, own dice): **friend** (bond >= 25), **best friend** (bond >= 45 after 5 days, one each), **rival** (bond <= -12 and 2+ quarrels; rivals who make up become friends), **mentor & mentee** (8+ levels apart, same class or discipline, bond >= 15; ends when the mentee catches up), **couple** (bond >= 40, compatibility >= 20, belonging >= 60, some affection, one partner each, never kin; 20%/day). Idle slimes who get along grow closer every day (and feel affection), so ties emerge on their own over weeks.
- **Effects**: party synergy (+3% couple, +2% best friend, +1.5% mentor, +1% friend, -2% rival), feelings before a fight (couples/best friends affection and determination, rivals determination and anger, mentors pride), mentees earn +10% of the fight's XP beside their mentor, and losing a partner (sadness 55, anger, loneliness, morale) or best friend hurts far more.
- **Budding**: a couple (together 3+ days, 10-day rest between children) can have a **child** for 20 food, 10 essence, 50 gel: a level-1 slime whose name blends the parents', with one trait from each, a class from either, averaged stat variance, rarity of the lower parent (35%: the higher; 3%: one above both) and stars 1 (+1 with strong parents). Lineage (`parents`, `generation`) builds the **family tree** (units of parents with children and grandchildren; the dead stay as names).
- **The Keeper** (the player) earns XP from tending, pulling, winning, clearing floors, scouting, mediating, forging, brewing, merging, ascending, new ties and children (daily caps stop farming). Level 1-30, one skill point per level plus one every 5. Four branches x four skills (max rank 3): Caretaker (Gentle Hands, Green Thumb, Soothing Voice, Lullaby), Tactician (Battle Cry, Field Medic, Keen Eye, Quartermaster), Fortune (Lucky Charm, Stonecutter, Appraiser, Thrifty), Matchmaker (Matchmaker, Mentor's Eye, Peacemaker, Midwife), plus four daily abilities unlocked by a branch's first skill: Rally, Soothe, Fortune's Favor (double rare odds on the next pull), Bond Night. Skills feed small multipliers into the gacha, social engine, conflicts, buildings, scouting, camps, herb and stone drops, salvage and autonomy share.

### 5.24 Time, dilation & the calmer UI (`game.py: sync`, `dungeon.clear_hours`, `web/app.js`)
- **No care inside dungeons**: feeding, petting, sleeping, waking, talking and potions are refused for a slime inside the Descent, Pit, Rift, Quarry or on a scouting trip (the UI disables the buttons too). Slimes' autonomy still prepares them before they leave.
- **Two time modes** (menu): *turn-based* (default; time passes when you act or wait) and *live* (the wall clock moves the colony). In live mode `Game.sync()` runs before every command and every 30 s in the browser: elapsed real time becomes game hours at **1 game hour per real hour at home** and **3x** while any party is in a dungeon (speed presets x1 / x6 / x60 multiply both; offline catch-up is capped at 48 game hours). Study, hunts and brewing therefore take wall-clock time; the wait buttons are disabled.
- **Dungeon time is paid by the clock**: in live mode a Pit/Rift/Quarry session, a scouting trip, a floor fight or a camp is simulated at once but keeps its party away until the game clock reaches `until`/`ready_tick` (the colony does not jump forward). Brewing, repairs and sparring occupy their slimes the same way. Returning to turn mode brings everyone home.
- **Floor clear time** (both modes): `clear_hours = (1.5 + 0.08 x floor) x level factor (0.6-1.4 by party level vs floor) x (1 - 40% x knowledge) x party-size factor`.
- **UI**: nine tabs (Colony, Gacha, Parties, Dungeons, Academy, Town, Community, Guide, About) with sub-tabs (Community: Couples & family, Keeper, Council, Records); long explanations live behind (i) tooltips (hover, focus or click); each dungeon states only whether death is possible; the slime card has Overview (stats, condition, needs, care, orders) / Fight (class, skills by group with AP and pool cost, star attributes, passives, growth) / Train (proficiency, drills, sparring, elements and spells, trades) / Mind (personality, sanity and feelings, goals, memories, outlook) / Relationships (ties with the bond, growing close or clashing, parents and children) / Gear tabs, each fact shown once; the header shows the four core resources plus a stock popover. The **Guide** tab is a searchable booklet built from the live constants (elements and the wheel, fusion recipes, the list of hybrid classes (specialization), needs, morale, feelings with what raises and lowers them, stats, ascension, bonds, dungeons, time, autonomy).
- **Look and backdrops** (`web/style.css`, `web/app.js: applyScene`, `web/art/*.svg`): the standard look is *Cozy rows* (`html[data-look="c"]`): slimes as compact two-line rows with a rarity stripe, one-line notices, the top 30 slimes as rows. `?look=off` keeps the classic look (stored in `slimegacha.look`), `?look=on` returns. A drawing sits behind the page as a fixed `body::before` layer (phones ignore fixed backgrounds); `applyScene()` sets `html[data-scene]` after each render: colony (the Colony tab, and the fallback), gacha, parties, scout (Dungeons/Scouting), arena (Dungeons/Wave simulation), pit, rift, quarry, places, hunts (the Dungeons sub-tabs of those names), training and library (the Academy's two sub-tabs), `town-buildings`, `town-armory`, `town-relics`, `town-alchemy`, `town-kitchen`, `town-hospital`, `town-sacrifice` (the Town's seven sub-tabs: a street with a house going up, the forge, the reliquary, the alchemist's lab, the hearth kitchen, the infirmary, the stone circle and pool for Merge & destroy), `people-bonds`, `people-keeper`, `people-council`, `people-records` (Community's four sub-tabs: a garden with a rose arch and a family picnic, the Keeper's study with the badge board, a ring of stump seats under a lantern-hung tree, an archive of scrolls, ledgers and a calendar), `guide` (a signpost at a crossroads) and `about` (a hilltop above the colony), `descent-1`..`descent-7` (Hollow Descent: the layer of the deepest floor reached, best floor or any party's current floor; layers end at floors 10, 20, 35, 50, 65, 85, 100) and `plain` while a fight or its finale is open. Outdoor and indoor scenes have a day drawing (light mode) and a night drawing (dark mode); the caves have one drawing under a pale veil in light mode and a dark veil in dark mode. A change of scene fades in (0.35 s) unless motion is reduced. Panels stay about 93% opaque, so the drawing never sits behind body text.
- **Slime avatars** (`web/avatar-svg.js: SVG_AV.render / renderLight`, `web/avatars.js`, `web/app.js: avatar, bigAvatar, pullAvatar, ghost`): the layered SVG slime is used at every size. The full drawing (rarity frame and wings, star ring, marks, weapon) is on the slime card (150 px), the pull reveal (96 px) and the Memorial Pond (64 px, asleep, grey and faded). The light drawing (rarity ring, flat body, face and class hat; no gradients, ids or sparkles, about a quarter of the size) is on colony cards, party faces and job posts (44 px), and lists, couples and fight units (30 px). Measured on 200 avatars with the CPU slowed 4x: light 99 ms, the old CSS avatar 135 ms, full 258 ms. Faces follow the state and the strongest feeling (50+): happy, joyful (joy, affection, wonder), proud, determined, angry, scared (fear, dread, anxiety), sad (sadness, loneliness, guilt), miserable and sleeping. A hybrid's second discipline adds that class's headgear feature on the off-hand side (horn, feather or star orb) next to its mirrored weapon. A colour the player chose (`s.color`) tints the body at every size. A class the drawing does not know (a mod) is drawn in its own colour with its emoji in place of the hat. On the slime card the slime breathes gently (off with reduced motion or Motion off).

### 5.25 Manual battles — "take command" (`battle.py: BattleRun`, `game.py: _play/_pump`, `web/app.js: ARENA`)
- **Scope**: only the Hollow Descent, the Gloop Pit and skirmishes can be fought by hand; the Rift, Quarry, sparring and scouting stay automatic.
- **Engine**: the round loop is a generator (`BattleSystem._sim_gen` / `_turn_gen`). In manual mode it yields whenever a *party* slime's turn comes (after poison/morale/cooldown upkeep) and resumes with the player's `(ability, target)` or, for an AI turn, none. Foes always use the existing AI. `BattleSystem.run` simply drives the same generator to the end, so auto fights are unchanged (all earlier tests pass untouched). `BattleRun.view()` is the render-ready state: units (HP, stamina, guard, poison), turn order, current actor, legal abilities with cooldown, stamina cost and element effectiveness per foe, the log tail.
- **Switching**: `set_manual(False)` hands the whole fight to the AI at any moment; `auto_turn()` lets the AI take one turn; the choice applies to every later Pit run of the session until changed.
- **Flows**: `Game.delve_next / grind / battle` accept `manual=`. Each is a generator (`_delve_gen`, `_grind_gen`, `_skirmish_gen`) that `yield from`s `_battle_gen`; `Game.flow` holds the one open battle (memory only). Rewards, permadeath/knock-out, drops, live-clock cost and Pit camping run through exactly the same code as auto fights. Slimes' HP is written back only when the fight ends, so an abandoned battle never happened; loading a save frees a party left in a Pit flow.
- **Web API**: `battle_act`, `battle_auto_turn`, `battle_manual`; the snapshot carries `battle` while a fight is open and every other command is refused until it ends.
- **Arena**: `ARENA.render(view)` in `web/app.js` is the only code that knows what a fight looks like (text cards, HP/stamina bars, turn-order strip, ability and target buttons). Each unit exposes `data-unit`, `.alive/.dead/.acting/.targetable` hooks, so an animated arena can replace it without touching rules or commands.
- No Flee command: the Descent has no exit by design and Pit sessions are committed; "hand over to auto" is the escape hatch.

### 5.26 Opt-in reward ads for web portals (`web/ads.js`, `game.py: ad_reward`)
Only the portal builds show ads (`window.SLIME_PORTAL`, set by `tools/build_web.py --portal ...`); the GitHub Pages and offline editions have none, and `?ads=test` shows a pretend portal for checking by hand.
- **One interface, one adapter per portal:** `ADS.init`, `canReward`, `reward`, `banners(allowed)`, `loadingDone`. Adapters for CrazyGames SDK v3 (`requestAd('rewarded')`, `requestBanner`), Poki (`rewardedBreak`, no banners), Playgama Bridge (`showRewarded` and the `rewarded` state, a bottom banner), `none` and `test`. A missing or blocked SDK, or any portal error, falls back to `none`.
- **Reward ads, only on request:** two small "📺 Watch an ad" buttons under the pulls on the Gacha tab. One gives an extra free pull (1 a day, separate from the daily free pull). The other gives +25 white gel (4 a day). The caps are per real UTC day, kept in the save (`ads`) and enforced by `Game.ad_reward`. The reward is asked for only after the portal reports a finished ad; a failed, closed or blocked ad gives nothing and costs nothing. Sound is hushed while an ad plays.
- **Banners (where the portal allows our own):** a strip below the time buttons (320×50 on phones, 728×90 from 760 px), whose height is reserved (`html.ads-banner`), and from 1640 px a 160×600 slot in the empty right margin. They are removed during a fight led by hand, with a window or a slime card open, during the tutorial and while an ad plays; they come back after 1.5 s of calm.
- **Never:** interstitials or commercial breaks, ads at start-up, after a fight, a dungeon or a pull, ads with sound. `TestAds` checks that `ADS.reward` is called only from the button's action and that no break call exists.

## 6. Extensibility recipes
| Want | Do |
|------|----|
| New class | `register_archetype(Archetype(...))` |
| New ability | `register_ability(Ability(...))` and reference its key from an archetype |
| New ability kind | add handler in `battle.KIND_HANDLERS` |
| New zone / enemy | `register_zone(...)`, `register_enemy(...)` |
| New arena / style | `register_discipline(Discipline(...))` in `sparring.py` (+ a perk in `battle._style_attack`); set `Archetype.discipline` |
| New hybrid class | `register_spec(Spec(...), pair=(primary, secondary))` or `cls=(archetype, secondary)` |
| New outlook | add an `Outlook` to `outlook.OUTLOOKS`, count it with `outlook.bump`, and use `outlook.has` where its perk applies |
| New web verb | `@command("name")` handler in `webapi.py` + an entry in `A` (app.js) |
| New building | `register_building(Building(...))` + an effect getter on `BuildingManager` |
| New trait chemistry | add a row to `social.TRAIT_PAIRS` |
| New element / recipe | `register_recipe(a, b, result, name, emoji)` in `elements.py` |
| New library spell | `register_ability(Ability(..., element="fire", tier=1))` - tier 1 spells go on sale automatically |
| New dungeon | write a `*_wave(...)` function in `dungeon.py` + a `Game` method that calls `BattleSystem.run(permadeath=..., split_xp=...)` |
| New trait | add to `ai.TRAITS` dict (decay/conflict modifiers) |
| New resource | add to `config.RESOURCES` |
Plugins: any module placed in `slime_gacha/plugins/` is auto-imported at start (optional dir).

## 7. Persistence
`Game.save(path)` → JSON `{version 7, tick, buildings, bonds, intel{floor→%}, delves, bounties, inventory, pit_lost, sacrifice_stress, dungeon_seed, main_floor, rng_state, wallet, gacha{pity, last_free_day, next_id}, parties, graveyard, slimes[], conflicts[], friends}`. older saves load (gel/silver→white_gel, gold→purple_gel).
Versioned for forward migration. Unknown archetype keys on load are skipped with a warning (mod removal safe).

## 8. Error handling
Domain errors derive from `GameError` (`NotEnoughResources`, `InvalidAction`). The CLI catches
`GameError` and prints the message; bugs still raise.

## 9. Testing strategy
`unittest`, seeded RNG: gacha rates and pity, stat scaling, needs gating, merge XP maths,
hunt rewards, battle determinism, save/load round-trip, registry extension (adds a Bard in a test).

## 10. Open questions
Economy balance, offline progress while app closed (real-clock "day" for the free pull vs game day), revival items / necromancer resurrection, equipment, formations.
