"""JSON command API over Game - the single entry point used by the browser front-end.

Two transports share it: `serve.py` (local HTTP server) and the Pyodide build (Python running in the page).
Every call returns the same envelope:

    {"ok": bool, "error": str|None, "log": [str], "result": {...}, "state": {...snapshot...}, "save": {...}}

`state` is a complete, render-ready snapshot (so the UI never needs a second request); `save` is the full
Game save dict which the browser keeps in localStorage. Domain errors (GameError) become `ok: false`.
"""
import json
import math
from typing import Any, Callable, Dict, List, Optional, Tuple

from . import passives as passives_mod, rituals as rituals_mod, routine as routine_mod, coping as coping_mod, meaning as meaning_mod, memory as memory_mod, sanity as sanity_mod, story as story_mod, places as places_mod, achievements as achievements_mod, buildings as bld_mod, about as about_mod, playlog as playlog_mod, pools as pools_mod, power as power_mod, modifiers as modifiers_mod, jobs as jobs_mod, ascension, attributes, guide as guide_mod, awakening, emotions, keeper as keeper_mod, relationships, config, potions as potions_mod, dungeon, elements, equipment, items as items_mod, outlook, sparring, spells, specialization
from .abilities import get_ability
from .academy import Library
from .archetypes import BEHAVIORS, all_archetypes
from .battle import default_row as battle_default_row
from .buildings import BUILDINGS
from .gacha import GachaSystem
from .errors import GameError, InvalidAction
from .game import Game
from .growth import can_evolve, evolve_cost
from .hunt import ZONES
from .social import SocialEngine


# ---- views -------------------------------------------------------------------------------------
def _take_battle_end(g: Game):
    """The last view of a fight just finished by hand, sent once so the arena can play its final blows."""
    v, g.battle_end = getattr(g, "battle_end", None), None
    return v


def _train_style(g: Game, s, own: str):
    """The fighting style a slime away at the Training Grounds is working on: the spar's style, or its own field in a party drill."""
    if s.in_dungeon != "train":
        return None
    e = next((e for e in g.expeditions if s.id in e["ids"]), None)
    return (e or {}).get("style") or own


def bond_index(g: Game) -> dict:
    """Every slime's bonds and children, built once per snapshot (the Relationships tab of a slime's card)."""
    bonds: Dict[int, list] = {}
    for k, v in g.social.bonds.items():
        a, b = tuple(k)
        bonds.setdefault(a, []).append((b, v))
        bonds.setdefault(b, []).append((a, v))
    kids: Dict[int, list] = {}
    for x in g.slimes():
        for p in x.parents:
            kids.setdefault(p, []).append(x.id)
    return dict(bonds=bonds, kids=kids)


def _ties_view(g: Game, s, idx: Optional[dict]) -> dict:
    """One slime's relationships, compact: its ties (with the bond), the slimes it is growing close to or clashing with
    (no tie yet), its parents and its children."""
    ties = g.relations.of(s.id)
    tied = {r["other"] for r in ties}
    mine = [(o, v) for o, v in (idx or {}).get("bonds", {}).get(s.id, []) if o in g.roster and o not in tied]
    return dict(relations=[dict(other=r["other"], kind=r["kind"], since=r["since"], mentor=r.get("mentor"),
                                bond=round(g.social.bond(s.id, r["other"]))) for r in ties],
                near=[dict(other=o, bond=round(v)) for o, v in sorted(mine, key=lambda x: -x[1])[:3] if v >= 10],
                friction=[dict(other=o, bond=round(v)) for o, v in sorted(mine, key=lambda x: x[1])[:3] if v <= -10],
                children=list((idx or {}).get("kids", {}).get(s.id, [])))


def _ability_card(s, k: str) -> dict:
    """One skill on the slime card: what it is (for grouping), its cost in action points and pool, and where it comes from."""
    ab = get_ability(k)
    return dict(key=k, name=spells.class_name(ab, s.archetype), element=ab.element, kind=ab.kind, target=ab.target,
                fx=sorted({f[0] for f in ab.fx}), power=ab.power, desc=ab.description, ap=pools_mod.ap_cost(ab),
                pool=pools_mod.pool_of(ab), cost=round(pools_mod.pool_cost(ab) * pools_mod.level_scale(s)),
                spell=k in s.spells, rarity=k in attributes.rarity_skills(s))


def slime_view(g: Game, s, idx: Optional[dict] = None, light: bool = False) -> dict:
    """The slime for the page. light=True builds only what lists, parties and avatars use (see light_view); the card gets the rest."""
    st = s.max_stats()
    a = s.arch
    party = g.parties.party_of(s.id)
    lv = sparring.style_levels(s)
    v = dict(
        id=s.id,
        name=s.name,
        archetype=s.archetype,
        class_name=a.name,
        emoji=a.emoji,
        title=s.title(),
        rarity=s.rarity,
        stars=s.stars,
        level=s.level,
        stage=s.stage,
        xp=s.xp,
        xp_next=s.xp_needed(s.level),
        job=(dict(key=s.job, name=jobs_mod.JOBS[s.job].name, emoji=jobs_mod.JOBS[s.job].emoji, foraging=(s.state == "hunting")) if s.job else None),
        job_levels={k: jobs_mod.level(s, k) for k in jobs_mod.JOBS},
        passives=[p.key for p in passives_mod.PASSIVES if p.earned(g, s)],      # keys only: the definitions travel once (state.passive_defs)
        is_vice=(s.id == g.vice),
        color=s.color,
        hp=s.hp,
        max_hp=s.max_hp,
        stats=st,
        state=s.state,
        in_dungeon=s.in_dungeon,
        busy=s.busy,
        traits=list(s.traits),
        grounded=s.grounded,
        can_pull=g.can_pull_in(s),
        needs={k: round(s.needs.get(k)) for k in config.NEED_ORDER},
        dominant=s.needs.dominant(),
        row=(s.row or battle_default_row(s)),
        ward=s.id in g.ward,
        refuse_job=g.refusal(s, "job"),
        refuse_dungeon=g.refusal(s, "dungeon"),
        mood=s.mood_label(),
        power=(tp := power_mod.total_power(s))["total"],
        power_tag=power_mod.display(tp["total"]),
        morale=round(s.morale),
        morale_label=SocialEngine.morale_label(s.morale),
        request=s.request,
        sanity_label=sanity_mod.label(s),
        grief=[dict(name=x["name"], depth=round(x["depth"]), days=g.day - x["day"]) for x in s.grief],
        abilities=[_ability_card(s, k) for k in s.known_abilities()],
        spells=list(s.spells),
        spell_names=spells.names_for(s),
        spell_stage={k: spells.mutation_stage(get_ability(k), elements.slime_mastery(s, get_ability(k).element)) for k in s.spells if get_ability(k).element},
        mastery={b: elements.basic_level(s, b) for b in s.attuned},
        mastery_cap=elements.mastery_cap(s),
        can_master=elements.can_master(s),
        style=lv,
        feelings=[dict(key=k, name=emotions.EMOTIONS[k].name, emoji=emotions.EMOTIONS[k].emoji,
                       value=round(v), kind=emotions.EMOTIONS[k].kind, why=emotions.causes(s, k)) for k, v in
                  sorted(s.emotions.items(), key=lambda kv: -kv[1]) if v >= 3],
        stamina=s.stamina,
        mana=s.mana,
        buffs=[dict(b) for b in s.buffs],
        potion_slots=attributes.potion_slots(s),
        ascend=dict(next_rarity=ascension.next_rarity(s.rarity), rarity_cost=ascension.rarity_cost(s),
                    rarity_ready=(s.level >= config.RARITY_ASCEND_LEVEL and s.stars >= config.MAX_STARS), rarity_level=config.RARITY_ASCEND_LEVEL,
                    star_cost=ascension.star_cost(s), star_level=ascension.star_level(s), chamber=ascension.chamber_yield(s, g.buildings.level("chamber"))),
        gear=dict(s.gear),
        items={k: _item_view(v, s) for k, v in s.items.items()},
        task=s.task,
        party=(party.id if party else None),
        discipline=a.discipline,
        train_style=_train_style(g, s, a.discipline),
        progress=s.progress,
        outlook=_outlook_view(s),
        spec=(dict(key=s.spec, name=specialization.SPECS[s.spec].name, emoji=specialization.SPECS[s.spec].emoji,
                   disc=s.spec_disc) if s.spec in specialization.SPECS else None),
        spec_options=[dict(discipline=r["discipline"], style=r["style"], name=r["spec"].name, emoji=r["spec"].emoji,
                           ability=get_ability(r["spec"].ability).name, ok=r["ok"], reason=r["reason"],
                           level=r["level"], desc=r["spec"].description) for r in specialization.options(s)],
        prof=(dict(value=round(s.class_prof), earned=attributes.pure_earned(s), hybrid=(dict(value=round(s.spec_prof)) if s.spec else None))
              if light else dict(value=round(s.class_prof), idle=s.prof_idle,
                  drill={d.key: [g.academy.drill_gain(s, d.key, i + 1) for i in range(len(config.DRILL_TIERS))]
                         for d in sparring.DISCIPLINES}, earned=attributes.pure_earned(s), floor=config.PROF_FLOOR,
                  both=config.PROF_BOTH_CAPSTONES, one=config.PROF_ONE_CAPSTONE,
                  capstones=[dict(key=a.key, name=a.name, desc=a.description, usable=a.key in attributes.capstones(s),
                                  need=(config.PROF_ONE_CAPSTONE if i == 0 else config.PROF_BOTH_CAPSTONES))
                             for i, a in enumerate(attributes.PURE_CAPSTONES.get(s.archetype, ()))],
                  hybrid=(dict(value=round(s.spec_prof), idle=s.spec_idle, scale=round(attributes.hybrid_scale(s) * 100),
                               capstone=(lambda k: dict(key=k, name=get_ability(k).name, desc=get_ability(k).description,
                                                        usable=True)
                                         if k else None)(attributes.hybrid_capstone(s)),
                               name=(specialization.SPECS[s.spec].name if s.spec in specialization.SPECS else ""))
                          if s.spec else None))),
    )
    if light:                                      # lists, parties and avatars: the card-only fields are never built
        v["children"] = list((idx or {}).get("kids", {}).get(s.id, []))          # the one tie field lists use
        return v
    v.update(
        level_cap=s.level_cap,
        total_xp=s.total_xp,
        trades=[dict(key=k, name=j.name, emoji=j.emoji, level=jobs_mod.level(s, k), xp=s.job_xp.get(k, 0), talent=s.archetype in j.talents,
                     floor=jobs_mod.xp_for(jobs_mod.level(s, k)),
                     next=(jobs_mod.xp_for(jobs_mod.level(s, k) + 1) if jobs_mod.level(s, k) < config.JOB_MAX_LEVEL else None),
                     max=config.JOB_MAX_LEVEL, current=(s.job == k))
                for k, j in jobs_mod.JOBS.items() if s.job_xp.get(k, 0) > 0 or s.job == k],
        behavior=s.behavior,
        merged=s.merged,
        wins=s.wins,
        fights=g.recent_fights(s),
        row_set=s.row,
        power_parts=tp["parts"],
        power_mult=tp["multiplier"],
        goal=(s.goal or {}).get("text", ""),
        trust=round(s.trust),
        memories=memory_mod.recent(s),
        sanity=round(s.sanity),
        sanity_max=config.SANITY_MAX[s.rarity],
        mood_cap=round(sanity_mod.mood_cap(s), 2),
        talked=bool(s.cared.get("day") == g.day and s.cared.get("talk")),
        praised=bool(s.cared.get("day") == g.day and s.cared.get("praise")),
        hobby=routine_mod.hobby(s)[1],
        hatch_in=rituals_mod.next_hatch_in(g, s),
        coping=coping_mod.STYLE_TEXT[coping_mod.style(s)],
        coping_healthy=coping_mod.style(s) not in ("vent", "dwell"),
        burnt=meaning_mod.burned_out(s),
        meaning=({k: round(v, 2) for k, v in meaning_mod.scores(s).items()} if s.life and s.life.get("days") else None),
        morale_factor=round(SocialEngine.morale_factor(s.morale), 2),
        spell_style=spells.name_style(s.archetype),
        attuned=list(s.attuned),
        element_slots=elements.slot_count(s),
        mastery_paused=(elements.stars_to_resume(s) if elements.mastery_paused(s) else None),
        style_label=sparring.style_label(s),
        style_xp={d.key: dict(zip(("xp", "next"), sparring.style_progress(s, d.key))) for d in sparring.DISCIPLINES},
        style_cap=g.buildings.style_cap(),
        content=round(s.content),
        content_label=emotions.content_label(s),
        feeling_effects={k: round(100 * (m - 1)) for k, m in emotions.modifiers(s)[0].items() if abs(m - 1) >= 0.01},
        awareness=(dict(stage=awakening.stage(s), name=awakening.STAGE_NAME[awakening.stage(s)],
                        points=round(s.awareness, 1), temperament=awakening.outcome(s),
                        outcome=awakening.OUTCOME_NAME.get(awakening.outcome(s), ""),
                        why=(awakening.why(s) if awakening.outcome(s) else ""), despair_stage=awakening.despair_stage(s),
                        life={k: round(v, 2) for k, v in awakening.scores(s).items()} if s.life and s.life.get("days") else None)
                   if awakening.candidate(s) else None),
        **_ties_view(g, s, idx),
        parents=list(s.parents),
        parent_names=list(s.parent_names),
        generation=s.generation,
        merge_bonus=dict(s.merge_bonus),
        core=s.core_stats(),
        max_stamina=s.max_stamina,
        max_mana=s.max_mana,
        star_attrs=attributes.star_attributes(s),
        next_star_attr=next(({"star": i + 2, "label": attributes.ATTR_LABEL[k], "value": v}
                             for i, (k, v) in enumerate(attributes.STAR_ATTRS.get(s.archetype, []))
                             if s.stars < i + 2), None),
        rarity_skills=[dict(key=k, name=get_ability(k).name, desc=get_ability(k).description)
                       for k in attributes.rarity_skills(s)],
        next_rarity_skill=(get_ability(attributes.RARITY_SKILLS[s.archetype][config.RARITIES.index(s.rarity)]).name
                           if s.rarity != "legendary" and s.archetype in attributes.RARITY_SKILLS else None),
        weapons=dict(memory=list(s.weapon_memory), slots=config.WEAPON_MEMORY, favourite=items_mod.favourite_family(s),
                     proficiency={f: dict(uses=s.proficiency.get(f, 0), level=items_mod.proficiency_level(s, f))
                                  for f in items_mod.FAMILIES if s.proficiency.get(f, 0) or f in s.weapon_memory}),
        gear_sets=equipment.set_status(s.gear),
        hunt=(s.hunt.to_dict() if s.hunt else None),
        can_evolve=can_evolve(s),
        evolve_cost=(evolve_cost(s) if can_evolve(s) else None),
        exp=dict(s.exp),
    )
    return v


def _item_view(it, holder=None) -> dict:
    return dict(uid=it.uid, base=it.base, name=it.name, emoji=it.spec.emoji, slot=it.slot, rarity=it.rarity,
                stars=it.stars, level=it.level, family=it.spec.family, title=it.title, durability=(None if it.unbreakable else it.durability),
                max_durability=(None if it.unbreakable else it.max_durability), ego=it.ego,
                stats=(it.stats_for(holder) if holder else it.base_stats()),
                mods=[it.mod_text(m) for m in it.mods], bond=it.bond,
                compat=(it.compat(holder) if holder else None), fits=list(it.spec.fits),
                level_cost=(it.level_cost() if it.level < config.ITEM_MAX_LEVEL else None),
                star_cost=(it.star_cost() if it.level >= config.ITEM_MAX_LEVEL and it.stars < config.MAX_STARS else None),
                rarity_cost=(it.rarity_cost() if it.stars >= config.MAX_STARS and it.level >= config.ITEM_MAX_LEVEL
                             and items_mod.next_rarity(it.rarity) and not it.ego else None),
                repair_cost=it.repair_cost(), salvage=(None if it.ego else it.salvage_yield()),
                holder=(holder.id if holder else None))


def _pit_view(g: Game) -> dict:
    th = dungeon.pit_theme(g.dungeon_seed, g.day)
    from . import terrain as terrain_mod
    return dict(day=th.day, title=th.title, terrain=dict(key=th.terrain.key, name=th.terrain.name,
                emoji=th.terrain.emoji, effects=terrain_mod.describe(th.terrain), desc=th.terrain.desc),
                families=[dungeon.family_plural(f) for f in th.families])


def _spec_table() -> list:
    rows = []
    for (a, b), key in specialization.BY_PAIR.items():
        sp = specialization.SPECS[key]
        rows.append(dict(kind="discipline", primary=a, secondary=b, name=sp.name, emoji=sp.emoji,
                         ability=get_ability(sp.ability).name, desc=sp.description))
    for (a, b), key in specialization.BY_CLASS.items():
        sp = specialization.SPECS[key]
        rows.append(dict(kind="class", primary=a, secondary=b, name=sp.name, emoji=sp.emoji,
                         ability=get_ability(sp.ability).name, desc=sp.description))
    return rows


def _outlook_view(s):
    o = outlook.outlook_of(s)
    return dict(key=o.key, name=o.name, emoji=o.emoji, perk=o.perk, wish=o.wish) if o else None


def ability_view(a) -> dict:
    return dict(key=a.key, name=a.name, kind=a.kind, power=a.power, target=a.target, cooldown=a.cooldown,
                element=a.element, tier=a.tier, creator=a.creator, description=a.description, forms=spells.mutation_view(a))




def away_view(g: Game) -> list:
    """Everything that keeps slimes away from the colony, with the time left. `hours` are game hours; in live mode
    `real_sec` is the wall-clock estimate at the current speed (the browser counts it down)."""
    rate = g.clock_rate() if g.live else None          # (turn mode: hours only, no real-time estimate)

    def item(kind, label, ids, hours, **extra):
        hours = max(0.0, float(hours)) if hours is not None else None
        return dict(kind=kind, label=label, ids=list(ids), names=[g.roster[i].name for i in ids if i in g.roster],
                    hours=(round(hours, 2) if hours is not None else None),
                    real_sec=(round(hours / rate * 3600) if (rate and hours is not None) else None), **extra)

    out = []
    hunts = {}
    for s in g.slimes():
        if s.hunt and s.state == "hunting":
            hunts.setdefault((s.hunt.zone, s.hunt.ticks_left, s.hunt.group), []).append(s.id)
    vice = g.vice_slime()
    for (zone, left, group), ids in hunts.items():
        z = next((z for z in ZONES if z.key == zone), None)
        lead = f" · led by 🎖 {vice.name}" if group and vice and vice.id in ids else ""
        out.append(item("hunt", f"🏹 Hunting: {z.name if z else zone}{lead}", ids, left))
    tasks = {}
    for s in g.slimes():
        if s.task and s.state == "studying":
            tasks.setdefault((s.task.get("kind", "study"), s.task.get("ticks_left", 0)), []).append(s.id)
    for (kind, left), ids in tasks.items():
        out.append(item("study", "🥋 Drilling" if kind == "drill" else f"📚 {str(kind).replace('_', ' ').title()}", ids, left))
    for e in g.stranded:
        ids = [i for i in e["ids"] if i in g.roster]
        if ids:
            out.append(item("stranded", f"🆘 Stranded scouts, floor {e['stuck']}", ids, g.stranded_left(e), sid=e["id"]))
    for key, j in jobs_mod.JOBS.items():
        ids = [s.id for s in jobs_mod.workers(g) if s.job == key]
        if ids:
            out.append(item("job", f"{j.emoji} Working: {j.name}", ids, None))
    for key, t in g.construction.items():
        b = BUILDINGS.get(key)
        out.append(item("build", f"🚧 Upgrading: {b.name}", [], g.remaining_hours(t)))
    for e in g.expeditions:
        ids = [i for i in e["ids"] if i in g.roster]
        if ids:
            where = (places_mod.PLACES.get(g.roster[ids[0]].in_dungeon).title if g.roster[ids[0]].in_dungeon in places_mod.PLACES else "🕳 Dungeon")
            out.append(item("expedition", where, ids, g.remaining_hours(e["until"]) if g.timed else None))
    for pid, d in g.delves.items():
        ids = [m.id for m in g._members_in("main", pid)]
        if ids:
            left = g.remaining_hours(d.get("ready_tick", 0)) if g.timed else 0
            out.append(item("delve", f"🕳 Hollow Descent, floor {d['floor']}", ids, left if left > 0 else None,
                            pid=pid, ready=left <= 0))
    return out


def _jobs_view(g: Game) -> dict:
    posts = []
    for j in jobs_mod.JOBS.values():
        hold = jobs_mod.workers(g, j.key)
        posts.append(dict(key=j.key, name=j.name, emoji=j.emoji, desc=j.desc, talents=list(j.talents), min_stars=j.min_stars,
                          classes=list(j.classes), discipline=j.discipline, forages=j.forages, building=j.building,
                          bname=BUILDINGS.get(j.building).name, bemoji=BUILDINGS.get(j.building).emoji,
                          blevel=g.buildings.level(j.building), slots=jobs_mod.slots(g, j.key), used=len(hold),
                          mult=round(g.buildings.job_mult(j.building), 2),
                          holders=[dict(id=s.id, name=s.name, level=jobs_mod.level(s, j.key), state=s.state,
                                        foraging=(s.state == "hunting")) for s in hold]))
    hurt, wounded = jobs_mod.injured(g)
    hungry = jobs_mod.hungry(g)
    chef = jobs_mod.holder(g, "chef")
    return dict(
        forage=g.forage, shift=jobs_mod.SHIFT_HOURS, posts=posts, plans=g.plans, plan_conditions=jobs_mod.PLAN_CONDITIONS, plan_slots=jobs_mod.PLAN_SLOTS,
        pantry_days=round(jobs_mod.pantry_days(g), 1),
        trainer={d: round((jobs_mod.trainer_bonus(g, d) - 1) * 100) for d in jobs_mod.TRAINERS},
        kitchen=dict(pref=g.recipe_pref, pantry=dict(g.pantry), total=jobs_mod.pantry_total(g), cap=jobs_mod.pantry_cap(g),
                     hungry=len(hungry), hungry_names=[s.name for s in hungry[:8]], hungry_list=[dict(id=s.id, name=s.name, food=round(s.needs.get("food"))) for s in hungry], chef_level=(jobs_mod.level(chef, "chef") if chef else 0),
                     recipes=[dict(key=r.key, name=r.name, emoji=r.emoji, cost=r.cost, nutrition=r.nutrition, servings=r.servings,
                                   morale=r.morale, level=r.level, cold=r.cold, stock=g.pantry.get(r.key, 0)) for r in jobs_mod.RECIPES.values()]),
        hospital=dict(injured=len(hurt), wounded=len(wounded), names=[s.name for s in sorted(hurt, key=lambda s: s.hp / s.max_hp)[:8]],
                      rate=round(config.HOSPITAL_HEAL[g.buildings.level("hospital") - 1] * 100), on_duty=bool(jobs_mod.holder(g, "doctor")),
                      beds=config.HOSPITAL_BEDS[g.buildings.level("hospital") - 1], used=g.ward_count()),
        forge=dict(progress=int(g.forge_progress), shifts=config.CRAFT_SHIFTS, next="weapon", relic_cost=dict(config.CRAFT_RELIC_COST),
                   relic_progress=int(g.relic_progress), reliquary=g.buildings.level("reliquary"),
                   rarity_max=g.buildings.relic_rarity_max(), rarity_levels=dict(config.RELIC_RARITY_LEVEL),
                   share=config.CRAFT_COST_SHARE),
    )


def colony_mood(g: Game) -> dict:
    """How the colony feels at a glance: slimes by contentment, and who is struggling and why (worst first)."""
    from collections import Counter
    labels = Counter(emotions.content_label(s) for s in g.slimes())
    rows = []
    for s in g.slimes():
        why, weight = [], 0.0
        o = awakening.outcome(s) if awakening.candidate(s) else ""
        if o in ("despair", "cog"):
            why.append(awakening.OUTCOME_NAME[o]); weight += 3
        if meaning_mod.burned_out(s):
            why.append("going through the motions"); weight += 2
        if s.grief:
            why.append(f"grieving {max(s.grief, key=lambda x: x['depth'])['name']}"); weight += 2
        if sanity_mod.frac(s) < 0.4:
            why.append(f"sanity {sanity_mod.label(s)}"); weight += 2
        bad = [(k, v) for k, v in s.emotions.items() if emotions.EMOTIONS[k].kind == "bad" and v >= 45]
        if bad:
            k, v = max(bad, key=lambda kv: kv[1])
            c = emotions.causes(s, k)
            why.append(f"{emotions.EMOTIONS[k].name.lower()}{' (' + c[0] + ')' if c else ''}"); weight += v / 50
        if s.content < 35:
            why.append(emotions.content_label(s)); weight += 1
        if why:
            rows.append((weight, dict(id=s.id, name=s.name, why=why)))
    order = ("thriving", "content", "getting by", "struggling", "worn down")
    return dict(labels={k: labels[k] for k in order if labels[k]}, struggling=[r for _, r in sorted(rows, key=lambda x: -x[0])][:8],
                more=max(0, len(rows) - 8))


# Fields only the slime card (the drawer) reads: sent for the open slime only, so a big colony's reply stays small.
_DRAWER_ONLY = ("level_cap", "total_xp", "trades", "behavior", "merged", "wins", "fights", "row_set", "power_parts", "power_mult", "goal", "trust",
                "memories", "sanity", "sanity_max", "mood_cap", "talked", "praised", "hobby", "hatch_in", "coping", "coping_healthy", "burnt",
                "meaning", "morale_factor", "spell_style", "attuned", "element_slots", "mastery_paused", "style_label", "style_xp", "style_cap",
                "content", "content_label", "feeling_effects", "awareness", "relations", "near", "friction", "parents", "parent_names",
                "generation", "merge_bonus", "core", "max_stamina", "max_mana", "star_attrs", "next_star_attr", "rarity_skills",
                "next_rarity_skill", "weapons", "gear_sets", "hunt", "can_evolve", "evolve_cost", "exp")


def light_view(v: dict) -> dict:
    """The slime as lists, parties and avatars need it: no drawer-only fields, a short proficiency, only the ready specializations."""
    for k in _DRAWER_ONLY:
        v.pop(k, None)
    prof = v.get("prof") or {}
    hyb = prof.get("hybrid")
    v["prof"] = dict(value=prof.get("value", 0), earned=prof.get("earned", False), hybrid=(dict(value=hyb["value"]) if hyb else None))
    v["spec_options"] = [o for o in v.get("spec_options", []) if o["ok"]]
    v["detail"] = False
    return v


def snapshot(g: Game) -> dict:
    idx = bond_index(g)
    sel = getattr(g, "detail_id", None)
    slimes = [dict(slime_view(g, s, idx), trouble=g.trouble(s)) if s.id == sel else light_view(slime_view(g, s, idx, light=True)) for s in g.slimes()]
    for v in slimes:
        v.setdefault("detail", True)
    parties = [dict(id=p.id, name=p.name, members=list(p.members), full=len(p.members) == g.parties.size,
                    synergy=round(g.party_synergy(p.id) - 1, 4) if len(p.members) > 1 else 0.0,
                    in_delve=p.id in g.delves, away=any(g.slime(i).busy for i in p.members), activity=g.party_activity(p.id),
                    leader=(lambda l: l.id if l else None)(g.party_leader(p.id)), leader_set=p.leader is not None, temp=p.temp,
                    entry=(g.entry_options(p.id) if p.members else [1]),
                    min_progress=min((g.slime(i).progress for i in p.members), default=0))
               for p in g.parties.parties.values()]
    run = g.battle_run()
    return dict(
        colony_mood=colony_mood(g),
        away=away_view(g),
        vice=(lambda v: dict(id=v.id, name=v.name) if v else None)(g.vice_slime()), vice_min_stars=config.VICE_MIN_STARS,
        vice_challenge=(lambda c: dict(id=c["challenger"], name=g.roster[c["challenger"]].name)
                        if c and c["challenger"] in g.roster else None)(g.vice_challenge),
        vice_hunt_max=config.VICE_HUNT_MAX_PARTIES,
        battle=(dict(run.view(), kind=g.flow["kind"], pid=g.flow.get("pid"), camp_next=bool(g.flow.get("camp_next")),
                     pack=[dict(key=k, n=n, label=g.pack_label(k)) for k, n in sorted((g.pack_of(g.flow.get("pid")) or {}).items())]) if run else None),
        pack_stock=dict(food=g.wallet.get("food"), allowance=g.pack_allowance(),
                        dishes=[dict(key="dish:" + k, n=n, label=g.pack_label("dish:" + k), nutrition=jobs_mod.RECIPES[k].nutrition)
                                for k, n in sorted(g.pantry.items()) if n > 0 and k in jobs_mod.RECIPES],
                        potions=[dict(key="potion:" + k, n=n, label=g.pack_label("potion:" + k)) for k, n in sorted(g.potions.items()) if n > 0]),
        battle_end=_take_battle_end(g),
        tick=g.tick_count, day=g.day, wallet=g.wallet.to_dict(), party_size=g.parties.size,
        free_pull=dict(available=g.free_pull_available(), hours=g.hours_to_free_pull()),
        potions=dict(stock=[dict(kind=k.split(':')[0], grade=int(k.split(':')[1]), n=n) for k, n in sorted(g.potions.items())],
                     kinds=[dict(key=p.key, name=p.name, emoji=p.emoji, effect=p.effect, herbs=list(p.herbs),
                                 costs=[potions_mod.cost(p.key, i + 1) for i in range(5)])
                            for p in potions_mod.KINDS.values()],
                     lab=g.buildings.level("alchemy"),
                     grades=[dict(grade=i + 1, bonus=potions_mod.bonus(i + 1), hours=potions_mod.hours(i + 1),
                                  brew_hours=potions_mod.brew_hours(i + 1)) for i in range(5)],
                     herbs={c: g.wallet.get(potions_mod.herb_key(c)) for c in config.HERBS},
                     autonomy=g.autonomy, autonomy_share=config.AUTONOMY_SHARE,
                     auto_gel=int(g.gel_budget()), auto_gel_hour=g.auto_gel_rate, auto_gel_choices=list(config.AUTO_GEL_CHOICES),
                     auto_gel_max=config.AUTO_GEL_MAX),
        keeper=dict(level=g.keeper.level, xp=g.keeper.xp, xp_next=keeper_mod.xp_to_next(g.keeper.level),
                    title=keeper_mod.title(g.keeper.level, g.keeper.title_pick), points=g.keeper.points, max_level=config.KEEPER_MAX_LEVEL,
                    respec=dict(cost=g.keeper.respec_cost(), count=g.keeper.respecs),
                    achievements=[dict(key=a.key, name=a.name, emoji=a.emoji, desc=a.desc, title=a.title,
                                       done=a.key in g.keeper.achieved) for a in achievements_mod.ACHIEVEMENTS.values()],
                    gentle=dict(sacrifices=g.sacrifices, tracked=g.sacrifices_tracked, badges=achievements_mod.gentle_badges(g)),
                    title_pick=g.keeper.title_pick,
                    branches={k: dict(name=v[0], emoji=v[1]) for k, v in keeper_mod.BRANCHES.items()},
                    skills=[dict(key=sk.key, branch=sk.branch, name=sk.name, emoji=sk.emoji, level=sk.level,
                                 per_rank=sk.per_rank, max_rank=sk.max_rank, rank=g.keeper.rank(sk.key),
                                 why_not=g.keeper.why_not(sk.key)) for sk in keeper_mod.SKILLS.values()],
                    actives=[dict(key=a.key, branch=a.branch, name=a.name, emoji=a.emoji, desc=a.desc,
                                  cooldown_days=a.cooldown_days, needs=keeper_mod.SKILLS[a.needs].name,
                                  unlocked=g.keeper.unlocked(a.key), ready=g.keeper.ready(a.key, g.day))
                             for a in keeper_mod.ACTIVES.values()]),
        family=dict(g.family_tree(), kinds={k: dict(label=relationships.LABEL[k], emoji=relationships.EMOJI[k])
                                            for k in relationships.KINDS},
                    bud_cost=config.BUD_COST),
        ascension=dict(stones={r: g.wallet.get(ascension.stone_key(r)) for r in config.RARITIES},
                       total=ascension.stone_total(g.wallet), values={r: ascension.stone_value(r) for r in config.RARITIES},
                       rarity_gel=config.RARITY_ASCEND_GEL, star_stones=config.STAR_ASCEND_STONES,
                       rates=config.STONE_RATES, merge=config.STONE_MERGE, max_party=config.ADV_MAX_PARTY,
                       max_runs=config.ADV_MAX_RUNS, chamber=g.buildings.level("chamber")),
        auto_care=g.needs.auto_care, slimes=slimes, parties=parties, playlog=_playlog_info(g),
        buildings=g.building_report(),
        version=config.VERSION, whats_new=about_mod.WHATS_NEW,
        stranded=[dict(id=e["id"], ids=e["ids"], names=[g.roster[i].name for i in e["ids"] if i in g.roster], first=e["first"], last=e["last"],
                       stuck=e["stuck"], hours_left=g.stranded_left(e), rescue_hours=g.rescue_hours(e), rescue_lobby=g.lobby_hours("rescue", g.rescue_hours(e)), food=g.rescue_food(e),
                       path=g.rescue_path(e), need=max([f for f in range(1, e["stuck"]) if g._knowledge(f) < 100.0], default=0)) for e in g.stranded],
        modifiers={k: dict(name=m.name, emoji=m.emoji, desc=m.desc, boon=m.boon) for k, m in modifiers_mod.MODIFIERS.items()},
        jobs=_jobs_view(g),
        rest=dict(used=g.resting_count(), cap=g.buildings.rest_capacity()),
        shadow=dict(left=round(g.shadow_left(), 2), hours=math.ceil(g.shadow_left() * config.SHADOW_HOURS), fight_limit=g.fight_limit()),
        conflicts=[dict(id=c.id, a=c.a, b=c.b, severity=c.severity, age=c.age, reason=c.reason, retry=c.retry, cool=c.cool,
                        brawls=c.brawls, away=[g.slime(i).name for i in (c.a, c.b) if g.slime(i).busy])
                   for c in g.conflicts.conflicts],
        graveyard=[dict(e, gather=g.can_gather(e)) for e in list(g.graveyard)[-50:]], fallen=len(g.graveyard), departed=list(g.departed)[-50:], journal=list(g.journal)[-60:],
        dungeon=dict(
            best_floor=g.best_floor, boss_every=config.MAIN_BOSS_EVERY, floors=g.intel_report(),
            max_floor=dungeon.MAX_FLOOR, cleared=g.descent_cleared,
            pit=dict(_pit_view(g), lure_cost=config.PIT_LURE_COST, lure_xp=config.PIT_LURE_XP, lure_gear=config.PIT_LURE_GEAR),
            delves={str(pid): dict(floor=d["floor"], start=d["start"], hours=d["hours"],
                                   pack=[dict(key=k, n=n, label=g.pack_label(k)) for k, n in sorted((d.get("pack") or {}).items())],
                                   boss_floor=g._checkpoint_after(d["floor"]), can_leave=g.can_leave(pid),
                                   knowledge=g._knowledge(d["floor"]),
                                   retreat=dict(cost=g.retreat_cost(pid), ambush=round(g.retreat_ambush_chance(pid), 2)),
                                   stop=g.stop_view(pid), modifier=((dungeon.floor_modifier(g.dungeon_seed, d["floor"]) or None) if dungeon.intel_level(g._knowledge(d["floor"])) >= 2 else None),
                                   camp_left=g.camp_left(pid), camp_limit=g.camp_limit(pid), relief=round(g.relief(pid), 2),
                                   joinable=g.joinable(pid), callers=[s.id for s in g.callers(pid)], call_cost=g.call_cost(d["floor"]),
                                   force_cap=g.force_cap(d["floor"]), called=(d.get("called") == d["floor"]),
                                   ready_in=(max(0, d.get("ready_tick", 0) - g.tick_count) if g.timed else 0),
                                   next_lobby=g.lobby_hours("main", dungeon.clear_hours(d["floor"], sum(s.level for s in g._members_in("main", pid)) / max(1, len(g._members_in("main", pid))), g._knowledge(d["floor"]), max(1, len(g._members_in("main", pid))))),
                                   next_hours=dungeon.clear_hours(d["floor"], sum(s.level for s in g._members_in("main", pid)) / max(1, len(g._members_in("main", pid))), g._knowledge(d["floor"]), max(1, len(g._members_in("main", pid)))),
                                   members=[m.id for m in g._members_in("main", pid)])
                    for pid, d in g.delves.items()},
            session=dict(max_hours=config.SESSION_MAX_HOURS, pit_hours=config.PIT_SESSION_HOURS, grind_ticks=config.GRIND_TICKS, grind_runs=config.GRIND_MAX_RUNS,
                         adv_ticks=config.ADV_TICKS, adv_runs=config.ADV_MAX_RUNS, wave_ticks=config.WAVE_TICKS, wave_max=config.WAVE_MAX_WAVES, wave_level=config.WAVE_MAX_LEVEL, wave_stop=config.WAVE_STOP_HP),
            grind_depths=config.GRIND_DEPTHS, scout_hours=[config.SCOUT_MIN_HOURS, config.SCOUT_MAX_HOURS],
            scout_max_floors=config.SCOUT_MAX_FLOORS, scout_food=config.SCOUT_FOOD_PER_HOUR,
            rescue_tailwind=dict(each=config.RESCUE_TAILWIND_SPEED, max=config.RESCUE_TAILWIND_MAX),
        ),
        passive_groups=[list(x) for x in passives_mod.GROUPS],
        passive_defs=[dict(key=p.key, name=p.name, emoji=p.emoji, group=p.group, desc=p.desc, need=p.need) for p in passives_mod.PASSIVES],
        clock=dict(mode=g.time_mode, scale=g.time_scale, scales=list(config.LIVE_SCALES),
                   lobby_rate=config.LIVE_LOBBY_RATE * g.time_scale, dilation={p.key: p.dilation for p in places_mod.PLACES if p.dilation != 1.0},
                   rate_now=(g.clock_rate() if g.live else None),
                   expeditions=[dict(names=[g.roster[i].name for i in e["ids"] if i in g.roster],
                                     hours=max(0, e["until"] - g.tick_count),
                                     real_min=(round(max(0, e["until"] - g.tick_count) / max(1e-9, g.clock_rate()) * 60) if g.live else None))
                                for e in g.expeditions] if g.timed else []),
        reports=[dict(id=h['id'], title=h['title'], battles=h['battles'], summary=h['summary']) for h in g.held if h['paid']],
        held=[dict(title=h['title'], hours=max(0, h['due'] - g.tick_count)) for h in g.held if not h['paid']],
        places=[dict(key=p.key, name=p.name, emoji=p.emoji, blurb=p.blurb, drop=p.drop, loot=p.loot) for p in places_mod.PLACES if p.kind == "expedition" and p.drop == "loot"],
        story=[dict(key=c.key, title=c.title, hint=c.hint, done=c.key in g.chapters, text=c.text if c.key in g.chapters else "") for c in story_mod.CHAPTERS],
        stress=round(g.sacrifice_stress, 2), feathers=dict(have=g.feathers, cost=config.FEATHER_COST, hp=config.FEATHER_HP),
        gift=dict(morale=config.GIFT_MORALE_COST, morale_gain=config.GIFT_MORALE_GAIN, peace=config.GIFT_PEACE_COST,
                  potion=config.GIFT_POTION_PURPLE, merge_gear=config.GEAR_MERGE_COUNT, scrap=config.GEAR_SCRAP_REFUND),
        gear=dict(sets=[dict(key=k, name=v["name"], emoji=v["emoji"], pieces=list(v["pieces"]), bonus=v["bonus"]) for k, v in equipment.GEAR_SETS.items()],
                  shop=[dict(key=x.key, name=x.name, emoji=x.emoji, slot=x.slot, tier=x.tier,
                             stats=x.stats, cost=x.cost) for x in g.gear_shop()],
                  all=[dict(key=x.key, name=x.name, emoji=x.emoji, slot=x.slot, tier=x.tier, stats=x.stats,
                            cost=x.cost) for x in equipment.GEAR],
                  inventory=dict(g.inventory.items), pit_lost=list(g.pit_lost),
                  vault=[_item_view(i) for i in sorted(g.vault.values(), key=lambda i: -i.uid)],
                  materials={m: g.wallet.get(m) for m in config.MATERIAL_OF.values()},
                  adventure=dict(max_party=config.ADV_MAX_PARTY, max_runs=config.ADV_MAX_RUNS,
                                 lure_cost=config.ADV_LURE_COST, rates=config.ITEM_RARITY_RATES,
                                 armory=g.buildings.level("armory"), refuse_energy=config.REFUSE_ENERGY,
                                 pull_morale=config.PULLBACK_MORALE, pull_anger=config.PULLBACK_ANGER, max_groups=MAX_GROUPS)),
        zones=[dict(key=z.key, name=z.name, duration=z.duration, danger=z.danger, desc=z.description,
                    rewards=z.rewards, purple=z.purple_chance) for z in ZONES],
        disciplines=[dict(key=d.key, name=d.name, emoji=d.emoji, style=d.style, perk=d.perk,
                          desc=d.description, feeds=[a.name for a in all_archetypes() if a.discipline == d.key])
                     for d in sparring.DISCIPLINES],
        facilities={k: dict(name=bld_mod.BUILDINGS.get(k).name, emoji=bld_mod.BUILDINGS.get(k).emoji, level=g.buildings.level(k),
                            capacity=g.facility_capacity(k), users=[dict(id=s.id, name=s.name, party=(lambda p: p.name if p else None)(g.parties.party_of(s.id))) for s in g.facility_users(k)])
                    for k in bld_mod.FACILITIES},
        facility_yards=bld_mod.DRILL_YARDS, party_yard=bld_mod.PARTY_YARD, facility_arenas=bld_mod.SPAR_ARENAS, party_arena=bld_mod.PARTY_ARENA,
        drill=dict(base=config.PROF_DRILL, battle_style=config.BATTLE_STYLE_CAP, grounds=g.buildings.level("training_grounds"),
                   tiers=[dict(tier=i + 1, name=t[0], needs=t[1], ticks=t[2], cost=t[3], mult=t[4], style_xp=round(config.DRILL_STYLE_XP * t[5], 1), unlocked=g.buildings.level("training_grounds") >= t[1])
                          for i, t in enumerate(config.DRILL_TIERS)]),
        elements=dict(basics=list(elements.BASICS),
                      list=[dict(key=e.key, name=e.name, emoji=e.emoji, tier=e.tier,
                                 components=sorted(e.components)) for e in elements.ELEMENTS],
                      recipes=[dict(a=sorted(k)[0], b=sorted(k)[1], result=v) for k, v in elements.RECIPES.items()],
                      beats=dict(elements.BEATS)),
        library=dict(catalog=[ability_view(a) for a in g.library.catalog()],
                     style_names={st: {a.key: spells.style_name(a, st) for a in g.library.catalog() if spells.style_name(a, st) != a.name}
                                  for st in spells.STYLE_NAMES},
                     slots=g.library.spell_slots(), tier3=g.buildings.tier3_open(),
                     tier_mastery=config.SPELL_TIER_MASTERY, learn_cost=config.SPELL_LEARN_COST,
                     research_cost=config.RESEARCH_COST, study_cost=config.STUDY_COST),
        spell_defs={k: ability_view(get_ability(k)) for s in g.slimes() for k in s.spells},
        classes=[dict(key=a.key, name=a.name, emoji=a.emoji) for a in all_archetypes()],
        stances=list(BEHAVIORS),
        rates=dict(rarity=config.RARITY_RATES, purple_boost=config.PURPLE_RARITY_BOOST,
                   odds=dict(white=g.gacha.odds(False, False), purple=g.gacha.odds(True, False), white_favor=g.gacha.odds(False, True),
                             purple_favor=g.gacha.odds(True, True), luck=g.gacha.luck, favor=g.gacha.favor),
                   stars={r: GachaSystem.star_probabilities(r) for r in config.RARITIES}, scholar=sorted(config.SCHOLAR_CLASSES),
                   scholar_min=config.SCHOLAR_MIN_STARS,
                   pull_cost=config.PULL_COST, gel_merge=config.GEL_MERGE, bulk_n=config.PULL_BULK_N, bulk_discount=config.PULL_BULK_DISCOUNT),
        mercy=dict(spar_cost=config.SPAR_COST, train_ticks=config.SPAR_TICKS),
        spec=dict(cost=config.SPEC_COST, style=config.SPEC_MIN_STYLE, level=config.SPEC_MIN_LEVEL, table=_spec_table()),
        outlooks=[dict(key=o.key, name=o.name, emoji=o.emoji, perk=o.perk) for o in outlook.OUTLOOKS.values()],
        max_stress_amp=config.SACRIFICE_STRESS_AMP,
    )


# ---- command handlers: (game, args) -> (log lines, result dict) ---------------------------------------
Handler = Callable[[Game, dict], Tuple[List[str], dict]]
HANDLERS: Dict[str, Handler] = {}


def command(name: str):
    def deco(fn: Handler) -> Handler:
        HANDLERS[name] = fn
        return fn
    return deco


def _msg(text: str) -> Tuple[List[str], dict]:
    return [text], {}


def _battle(report) -> dict:
    return dict(log=list(report.log), victory=report.victory, winner=report.winner, rounds=report.rounds,
                xp=report.xp, loot=dict(report.loot), deaths=list(report.deaths),
                knocked_out=list(report.knocked_out))


def _i(args: dict, key: str, default: Optional[int] = None) -> int:
    try:
        return int(args[key])
    except (KeyError, TypeError, ValueError):
        if default is not None:
            return default
        raise InvalidAction(f"Missing or invalid '{key}'.")


@command("state")
def _state(g, a):
    return [], {}


@command("pull")
def _pull(g, a):
    new = g.pull(_i(a, "n", 1), a.get("pay", "white_gel"))
    return ([f"Pulled {s.name} the {s.arch.name} ({s.rarity}, {s.star_str()})" for s in new],
            dict(pulled=[slime_view(g, s) for s in new]))


@command("feed")
def _feed(g, a):
    return _msg(g.feed(_i(a, "id")))


@command("serve")
def _serve(g, a):
    return _msg(g.serve(_i(a, "id"), a.get("dish")))


@command("serve_hungry")
def _serve_hungry(g, a):
    return g.serve_hungry(), {}


@command("sleep")
def _sleep(g, a):
    return _msg(g.sleep(_i(a, "id")))


@command("wake")
def _wake(g, a):
    return _msg(g.wake(_i(a, "id")))


@command("hospital")
def _hospital(g, a):
    return _msg(g.admit(_i(a, "id")))


@command("admit_hurt")
def _admit_hurt(g, a):
    return g.admit_hurt(), {}


@command("sleep_tired")
def _sleep_tired(g, a):
    return g.sleep_tired(float(a.get("below", config.TASK_MIN_ENERGY))), {}


@command("set_plan")
def _set_plan(g, a):
    return _msg(g.set_plan(str(a.get("key", "")), a.get("slots") or [], a.get("rules") or []))


@command("ack_report")
def _ack_report(g, a):
    g.ack_report(_i(a, "id"))
    return [], {}


@command("set_row")
def _set_row(g, a):
    return _msg(g.set_row(_i(a, "id"), str(a.get("row", "auto"))))


@command("wake_all")
def _wake_all(g, a):
    return g.wake_all(), {}


@command("pet")
def _pet(g, a):
    return _msg(g.pet(_i(a, "id")))


@command("praise")
def _praise(g, a):
    return _msg(g.praise(_i(a, "id")))


@command("memorial")
def _memorial(g, a):
    return g.memorial(_i(a, "gid")), {}


@command("stance")
def _stance(g, a):
    return _msg(g.set_behavior(_i(a, "id"), a.get("stance", "")))


@command("hunt")
def _hunt(g, a):
    return _msg(g.hunt(_i(a, "id"), a.get("zone", "")))


@command("recall")
def _recall(g, a):
    return _msg(g.recall(_i(a, "id")))


@command("party_hunt")
def _party_hunt(g, a):
    return g.party_hunt(_i(a, "pid"), a.get("zone", "")), {}


@command("about")
def _about(g, a):
    return [], about_mod.build()


def _playlog_info(g) -> dict:
    """The recorder's switch and how much it holds (the size is worked out again only when the log changes)."""
    n = len(g.playlog)
    key = (n, g.playlog[-1].get("tick") if n else None)
    cached = getattr(g, "_plog_kb", None)
    if not cached or cached[0] != key:
        g._plog_kb = cached = (key, playlog_mod.size_kb(g))
    return dict(on=g.playlog_on, n=n, kb=cached[1], max_kb=config.PLAYLOG_MAX_KB)


@command("playlog_set")
def _playlog_set(g, a):
    return [g.playlog_set(bool(a.get("on")))], {}


@command("playlog_clear")
def _playlog_clear(g, a):
    return [g.playlog_clear()], {}


@command("playlog_export")
def _playlog_export(g, a):
    return [], playlog_mod.export(g)


@command("guide")
def _guide(g, a):
    return [], dict(sections=guide_mod.build())


@command("sync")
def _sync(g, a):
    return [], {}


@command("set_time")
def _set_time(g, a):
    return _msg(g.set_time_mode(a.get("mode", "turn"), a.get("scale")))


@command("wait")
def _wait(g, a):
    if g.live:
        raise InvalidAction("Time passes by itself in live mode (switch to turn-based in the menu to skip ahead).")
    hours = max(1, min(72, _i(a, "hours", 1)))
    ev = g.tick(hours)
    return [f"{hours} hour(s) pass."] + ev, {}


@command("auto_care")
def _auto_care(g, a):
    g.needs.auto_care = bool(a.get("on", True))
    return _msg(f"Auto-care {'on' if g.needs.auto_care else 'off'}.")


@command("rest")
def _rest(g, a):
    return _msg(g.rest(_i(a, "id")))


@command("party_rest")
def _party_rest(g, a):
    return _msg(g.party_rest(_i(a, "pid")))


@command("party_create")
def _party_create(g, a):
    p = g.create_party(str(a.get("name", ""))[:24])
    return _msg(f"Created party '{p.name}'.")


@command("party_add")
def _party_add(g, a):
    return _msg(g.party_add(_i(a, "pid"), _i(a, "id")))


@command("party_remove")
def _party_remove(g, a):
    return _msg(g.party_remove(_i(a, "id")))


@command("party_disband")
def _party_disband(g, a):
    g.party_disband(_i(a, "pid"))
    return _msg("Party disbanded.")


@command("party_fill")
def _party_fill(g, a):
    return _msg(f"Added {g.party_autofill(_i(a, 'pid'))} slime(s) to the party.")


@command("spar")
def _spar(g, a):
    r = g.spar(_i(a, "a"), _i(a, "b"), a.get("discipline", ""))
    return r.summary, dict(battle=[_battle(x) for x in r.reports])


@command("spar_parties")
def _spar_parties(g, a):
    r = g.spar_parties(_i(a, "pid"), _i(a, "other"), a.get("discipline", ""))
    return r.summary, dict(battle=[_battle(x) for x in r.reports])


@command("study")
def _study(g, a):
    return _msg(g.study(_i(a, "id"), a.get("element", "")))


@command("learn")
def _learn(g, a):
    return _msg(g.learn_spell(_i(a, "id"), a.get("spell", "")))


@command("forget")
def _forget(g, a):
    return _msg(g.forget_spell(_i(a, "id"), a.get("spell", "")))


@command("research_preview")
def _research_preview(g, a):
    pv = g.research_preview(_i(a, "id"), a.get("a", ""), a.get("b", ""))
    el = pv["element"]
    return [], dict(element=dict(key=el.key, name=el.name, emoji=el.emoji, tier=el.tier), cost=pv["cost"],
                    hours=pv["hours"], chance=round(pv["chance"], 3), a=ability_view(pv["a"]),
                    b=ability_view(pv["b"]))


@command("research")
def _research(g, a):
    return _msg(g.research(_i(a, "id"), a.get("a", ""), a.get("b", ""), (a.get("name") or None)))


@command("cancel_task")
def _cancel(g, a):
    return _msg(g.cancel_task(_i(a, "id")))


@command("upgrade")
def _upgrade(g, a):
    return _msg(g.upgrade_building(a.get("key", "")))


@command("buy_gear")
def _buy(g, a):
    return _msg(g.buy_gear(a.get("key", "")))


@command("equip")
def _equip(g, a):
    return _msg(g.equip(_i(a, "id"), a.get("key", "")))


@command("unequip")
def _unequip(g, a):
    return _msg(g.unequip(_i(a, "id"), a.get("slot", "")))


@command("equip_item")
def _equip_item(g, a):
    return _msg(g.equip_item(_i(a, "id"), _i(a, "uid")))


@command("unequip_item")
def _unequip_item(g, a):
    return _msg(g.unequip_item(_i(a, "id"), a.get("slot", "")))


@command("level_item")
def _level_item(g, a):
    return _msg(g.level_item(_i(a, "uid")))


@command("ascend_star")
def _ascend_star(g, a):
    return _msg(g.ascend_star(_i(a, "uid")))


@command("ascend_rarity")
def _ascend_rarity(g, a):
    return _msg(g.ascend_rarity(_i(a, "uid")))


@command("repair_item")
def _repair_item(g, a):
    return _msg(g.repair_item(_i(a, "uid")))


@command("salvage_item")
def _salvage_item(g, a):
    return _msg(g.salvage_item(_i(a, "uid")))


@command("fuse_ego")
def _fuse_ego(g, a):
    return g.fuse_ego(_i(a, "uid"), _i(a, "id")), {}


@command("adventure")
def _adventure(g, a):
    r = g.adventure([int(x) for x in a.get("ids", [])], _i(a, "runs", 1), bool(a.get("lure")), bool(a.get("recall")))
    return r.summary + [f"Session over: {r.stop_reason}"], dict(battle=[_battle(x) for x in r.runs[-3:]])


@command("slime_rarity")
def _slime_rarity(g, a):
    return _msg(g.ascend_slime_rarity(_i(a, "id")))


@command("unground")
def _unground(g, a):
    return _msg(g.unground(_i(a, "id")))


@command("slime_star")
def _slime_star(g, a):
    return _msg(g.ascend_slime_star(_i(a, "id")))


@command("merge_stones")
def _merge_stones(g, a):
    return _msg(g.merge_stone_rarity(a.get("rarity", "")))


@command("merge_gel")
def _merge_gel(g, a):
    return _msg(g.merge_gel(_i(a, "n", 1)))


@command("destroy_slime")
def _destroy_slime(g, a):
    return g.destroy_slime(_i(a, "id")), {}


@command("quarry")
def _quarry(g, a):
    r = g.quarry([int(x) for x in a.get("ids", [])], _i(a, "runs", 1), bool(a.get("recall")))
    return r.summary + [f"Session over: {r.stop_reason}"], dict(battle=[_battle(x) for x in r.runs[-3:]])


@command("explore")
def _explore(g, a):
    r = g.explore(str(a.get("place", "")), [int(x) for x in a.get("ids", [])], _i(a, "runs", 1), bool(a.get("recall")))
    return r.summary + [f"Session over: {r.stop_reason}"], dict(battle=[_battle(x) for x in r.runs[-3:]])


MAX_GROUPS = 12


@command("send_groups")
def _send_groups(g, a):
    """Send several groups (parties, or slimes picked one by one) on the same kind of trip at once. Each group is its own
    expedition and fights separately; a group that cannot go stays home and the others go on without it."""
    kind = str(a.get("kind", "adventure"))
    groups = [[int(x) for x in grp] for grp in a.get("groups", []) if grp]
    runs, lure, recall = _i(a, "runs", 1), bool(a.get("lure")), bool(a.get("recall"))
    if not groups:
        raise InvalidAction("Pick at least one party or slime to send.")
    if len(groups) > MAX_GROUPS:
        raise InvalidAction(f"At most {MAX_GROUPS} groups can be sent at once.")
    log: List[str] = []
    battles: List[dict] = []
    sent = failed = 0
    first = None
    for i, ids in enumerate(groups, 1):
        names = ", ".join(g.roster[x].name for x in ids if x in g.roster) or "nobody"
        try:
            if kind == "adventure":
                r = g.adventure(ids, runs, lure, recall)
            elif kind == "quarry":
                r = g.quarry(ids, runs, recall)
            else:
                r = g.explore(kind, ids, runs, recall)
        except GameError as e:
            failed += 1
            first = first or e
            log.append(f"✋ Group {i} ({names}) stays home: {e}")
            continue
        sent += 1
        log.append(f"▶ Group {i}: {names}")
        log.extend(r.summary)
        log.append(f"   Session over: {r.stop_reason}")
        battles.extend(_battle(x) for x in r.runs[-2:])
    if not sent:
        raise first
    log.insert(0, f"Sent {sent} group(s)" + (f"; {failed} stayed home." if failed else "."))
    return log, dict(battle=battles, sent=sent, failed=failed)


@command("keeper_learn")
def _keeper_learn(g, a):
    return _msg(g.keeper_learn(a.get("key", "")))


@command("craft_feather")
def _craft_feather(g, a):
    return _msg(g.craft_feather(_i(a, "n", 1)))


@command("keeper_respec")
def _keeper_respec(g, a):
    return _msg(g.keeper_respec())


@command("keeper_title")
def _keeper_title(g, a):
    return _msg(g.keeper_title(str(a.get("key", ""))))


@command("keeper_use")
def _keeper_use(g, a):
    return _msg(g.keeper_use(a.get("key", "")))


@command("bud")
def _bud(g, a):
    return g.bud(_i(a, "a"), _i(a, "b")), {}


@command("answer_request")
def _answer_request(g, a):
    return _msg(g.answer_request(_i(a, "id"), bool(a.get("accept"))))


@command("talk")
def _talk(g, a):
    return _msg(g.talk(_i(a, "id")))


@command("autonomy")
def _autonomy(g, a):
    return _msg(g.set_autonomy(bool(a.get("on", True))))


@command("auto_gel")
def _auto_gel(g, a):
    return _msg(g.set_auto_gel(int(a.get("rate", config.AUTO_GEL_PER_HOUR))))


@command("brew")
def _brew(g, a):
    return g.brew(_i(a, "id"), a.get("kind", ""), _i(a, "grade", 1)), {}


@command("use_potion")
def _use_potion(g, a):
    return _msg(g.use_potion(_i(a, "id"), a.get("kind", ""), _i(a, "grade", 1)))


@command("slime_repair")
def _slime_repair(g, a):
    return g.slime_repair(_i(a, "id")), {}


@command("mediate")
def _mediate(g, a):
    return _msg(g.mediate(_i(a, "cid"), a.get("method", "talk")))


@command("merge_preview")
def _merge_preview(g, a):
    t, d = _i(a, "target"), _i(a, "donor")
    return [], dict(g.sacrifice_preview(t, d), parts=g.compat(t, d))


@command("merge")
def _merge(g, a):
    return g.merge(_i(a, "target"), _i(a, "donor")), {}


@command("evolve")
def _evolve(g, a):
    return g.evolve(_i(a, "id")), {}


@command("compat")
def _compat(g, a):
    return [], g.compat(_i(a, "a"), _i(a, "b"))


@command("council")
def _council(g, a):
    c = g.council()
    rows = [dict(id=r["slime"].id, name=r["slime"].name, verdict=r["verdict"], score=r["score"],
                 avg_compat=r["avg_compat"], close=r["close"], reasons=r["reasons"]) for r in c["rows"]]
    merges = [dict(target=m["target"].id, target_name=m["target"].name, donor=m["donor"].id,
                   donor_name=m["donor"].name, xp=m["xp"], compat=m["compat"], grief=m["grief"], net=m["net"],
                   relief=g.unwelcome(m["donor"]))
              for m in c["merges"]]
    return [], dict(rows=rows, merges=merges, stress=round(g.sacrifice_stress, 2))


@command("enter_dungeon")
def _enter(g, a):
    start = a.get("start")
    return _msg(g.enter_dungeon(_i(a, "pid"), int(start) if start not in (None, "") else None, bool(a.get("recall")), _pack_arg(a)))


def _pack_arg(a):
    """A pack chosen in the page ({key: count}), or None for the automatic one."""
    p = a.get("pack")
    return {str(k): int(v) for k, v in p.items() if str(v).lstrip("-").isdigit()} if isinstance(p, dict) else None


@command("retreat")
def _retreat(g, a):
    return g.retreat(_i(a, "pid")), {}


@command("leave_dungeon")
def _leave(g, a):
    return _msg(g.leave_dungeon(_i(a, "pid")))


@command("specialize")
def _specialize(g, a):
    return _msg(g.specialize(_i(a, "id"), a.get("discipline", "")))


@command("scout_plan")
def _scout_plan(g, a):
    return [], g.scout_plan(a.get("pid"), _i(a, "first"), _i(a, "last"), a.get("ids"))


def _finish_delve(r):
    return [r.log[0]] + [l for l in r.log if "cleared" in l or "fallen" in l or "bounty" in l
                         or "found" in l or "carries" in l or "lost in" in l], dict(battle=[_battle(r)])


def _finish_grind(r):
    return r.summary + [f"Session over: {r.stop_reason}"], dict(battle=[_battle(x) for x in r.runs[-3:]])


def _finish_skirmish(r):
    return [r.log[-1]], dict(battle=[_battle(r)])


_FINISH = dict(delve=_finish_delve, pit=_finish_grind, skirmish=_finish_skirmish)


def _flow_result(g, kind, r):
    """A command that may have paused for orders: `pending` while a battle waits, the usual result once it ends."""
    if r is None:
        run = g.battle_run()
        return ([], dict(pending=True)) if run else ([], dict(pending=False))
    log, result = _FINISH[kind](r)
    return log, dict(result, pending=False)


def _manual(a) -> bool:
    return bool(a.get("manual"))


@command("commander_gift")
def _commander_gift(g, a):
    return g.commander_gift(_i(a, "pid"), str(a.get("kind", "")), (None if a.get("id") is None else _i(a, "id")),
                            str(a.get("potion", "")), _i(a, "grade", 1)), {}


@command("merge_items")
def _merge_items(g, a):
    return [g.merge_items(_i(a, "target"), _i(a, "donor"))], {}


@command("destroy_gear")
def _destroy_gear(g, a):
    return [g.destroy_gear(str(a.get("key", "")), _i(a, "n", 1))], {}


@command("merge_gear")
def _merge_gear(g, a):
    return [g.merge_gear(str(a.get("key", "")), str(a.get("into", "")))], {}


@command("assign_job")
def _assign_job(g, a):
    return [g.assign_job(_i(a, "id"), str(a.get("job", "")))], {}


@command("set_recipe")
def _set_recipe(g, a):
    key = str(a.get("recipe", "auto"))
    if key != "auto" and key not in jobs_mod.RECIPES:
        raise InvalidAction(f"Unknown recipe '{key}'.")
    g.recipe_pref = key
    return [f"The chef will cook {'the best recipe available' if key == 'auto' else jobs_mod.RECIPES[key].name}."], {}


@command("stop_job")
def _stop_job(g, a):
    return [g.stop_job(_i(a, "id"))], {}


@command("set_forage")
def _set_forage(g, a):
    return [g.set_forage(bool(a.get("on")))], {}


@command("rename_slime")
def _rename_slime(g, a):
    return [g.rename_slime(_i(a, "id"), a.get("name", ""))], {}


@command("set_color")
def _set_color(g, a):
    return [g.set_color(_i(a, "id"), str(a.get("color", "")))], {}


@command("rename_party")
def _rename_party(g, a):
    return [g.rename_party(_i(a, "pid"), a.get("name", ""))], {}


@command("appoint_vice")
def _appoint_vice(g, a):
    return [g.appoint_vice(_i(a, "id"))], {}


@command("dismiss_vice")
def _dismiss_vice(g, a):
    return [g.dismiss_vice()], {}


@command("set_leader")
def _set_leader(g, a):
    return [g.set_party_leader(_i(a, "pid"), _i(a, "id"))], {}


@command("vice_hunt")
def _vice_hunt(g, a):
    return g.vice_organize_hunt(str(a.get("zone", "")), _i(a, "parties", 1)), {}


@command("challenge_vice")
def _challenge_vice(g, a):
    return [g.challenge_vice(_i(a, "id"))], {}


@command("resolve_challenge")
def _resolve_challenge(g, a):
    return g.resolve_challenge(bool(a.get("approve"))), {}


@command("drill")
def _drill(g, a):
    return [g.drill(_i(a, "id"), str(a.get("discipline", "")), _i(a, "tier", 1))], {}


@command("party_train")
def _party_train(g, a):
    return g.party_train(_i(a, "pid"), _i(a, "tier", 1)), {}


@command("drill_party")
def _drill_party(g, a):
    return g.drill_party(_i(a, "pid"), str(a.get("discipline", "")), _i(a, "tier", 1)), {}


@command("delve_next")
def _delve_next(g, a):
    return _flow_result(g, "delve", g.delve_next(_i(a, "pid"), _manual(a), [int(x) for x in a.get("join", [])]))


@command("delve_stop_rest")
def _delve_stop_rest(g, a):
    return [g.stop_rest(_i(a, "pid"))], {}


@command("delve_stop_buy")
def _delve_stop_buy(g, a):
    return [g.stop_buy(_i(a, "pid"), str(a.get("item", "")))], {}


@command("call_reinforcements")
def _call_reinforcements(g, a):
    return [g.call_reinforcements(_i(a, "pid"), _i(a, "rid"))], {}


@command("battle_act")
def _battle_act(g, a):
    kind = g.flow["kind"] if g.flow else None
    t = a.get("target")
    return _flow_result(g, kind, g.battle_act(str(a.get("ability", "")), None if t is None else int(t)))


@command("battle_auto_turn")
def _battle_auto_turn(g, a):
    kind = g.flow["kind"] if g.flow else None
    return _flow_result(g, kind, g.battle_auto_turn())


@command("battle_end_turn")
def _battle_end_turn(g, a):
    kind = g.flow["kind"] if g.flow else None
    return _flow_result(g, kind, g.battle_end_turn())


@command("battle_give")
def _battle_give(g, a):
    sid = a.get("id")
    return g.battle_give(str(a.get("key", "")), None if sid in (None, "", "all") else int(sid)), {}


@command("battle_camp_next")
def _battle_camp_next(g, a):
    return _msg(g.battle_camp_next(bool(a.get("on", True))))


@command("battle_manual")
def _battle_manual(g, a):
    kind = g.flow["kind"] if g.flow else None
    return _flow_result(g, kind, g.battle_set_manual(bool(a.get("manual"))))


@command("delve_camp")
def _delve_camp(g, a):
    out = g.delve_camp(_i(a, "pid"), _i(a, "hours", 4))
    return (out or ["A quiet night at camp."]), {}


@command("descend")
def _descend(g, a):
    r = g.descend(_i(a, "pid"))
    return [r.log[0]], dict(battle=[_battle(r)])


@command("rescue")
def _rescue(g, a):
    return g.rescue(a.get("pid"), _i(a, "sid"), a.get("ids")), {}


@command("scout")
def _scout(g, a):
    r = g.scout(a.get("pid"), _i(a, "first"), _i(a, "last", _i(a, "first")), _i(a, "hours", 0), a.get("ids"))
    return r.log, dict(before=r.before, after=r.after, survivors=r.survivors, complete=r.complete,
                       required=r.required, stranded=r.stranded)


@command("grind")
def _grind(g, a):
    return _flow_result(g, "pit", g.grind(_i(a, "pid"), _i(a, "depth", 3), min(60, _i(a, "runs", 1)), lure=bool(a.get("lure")), recall=bool(a.get("recall"))))


@command("wave")
@command("skirmish")
def _skirmish(g, a):
    return _flow_result(g, "skirmish", g.battle(_i(a, "pid"), _i(a, "tier", 1), _manual(a), a.get("lo") and _i(a, "lo"), a.get("hi") and _i(a, "hi"), _i(a, "waves", 1),
                                                bool(a.get("recall")), None if a.get("stop_hp") is None else _i(a, "stop_hp"), _pack_arg(a)))


SESSION_TITLES = dict(send_groups="Expeditions", grind="The Gloop Pit", adventure="The Wayfarer's Rift", quarry="The Starfall Quarry", explore="An expedition", skirmish="Wave simulation",
                      wave="Wave simulation", delve_next="The Hollow Descent", spar="Sparring match", spar_parties="Party sparring")


# ---- session -----------------------------------------------------------------------------------------------
READ_ONLY = {"state", "sync", "slime_detail", "peek_save"}       # commands that change nothing (unless the clock moved): no save in the reply
BATTLE_CMDS = {"state", "battle_act", "battle_auto_turn", "battle_end_turn", "battle_manual", "commander_gift", "battle_camp_next", "battle_give"}


class Session:
    """Holds one Game. `call` is the only method transports need."""

    def __init__(self):
        self.game: Optional[Game] = None

    def new_game(self, seed: Optional[int] = None, party_size: int = 5) -> None:
        self.game = Game(seed, int(party_size))
        self.game.forage = True
        self.game.deferred_turn = True                 # turn mode: sessions keep the party away until the player waits

    def call(self, cmd: str, args: Optional[dict] = None) -> dict:
        args = dict(args or {})
        if "_sel" in args:                                 # the slime whose card is open: it gets the full view in the state.
            sel = args.pop("_sel")                         # A call that does not say (a background sync, a lookup) keeps the
            if self.game is not None:                      # card that is open, so it never falls back to the short view
                self.game.detail_id = sel
        try:
            if cmd == "slime_detail":                      # one slime's full view, without the rest of the state
                if self.game is None:
                    return dict(ok=False, error="No game in progress.", log=[], result={}, state=None, save=None)
                g0 = self.game
                return dict(ok=True, error=None, log=[], result=dict(slime=dict(slime_view(g0, g0.slime(int(args.get("id", 0))), bond_index(g0)),
                                                          trouble=g0.trouble(g0.slime(int(args.get("id", 0)))))), state=None, save=None)
            if cmd == "new_game":
                self.new_game(args.get("seed"), args.get("party_size", 5))
                return self._ok(["A new colony begins. The Last Gacha Well hums..."], {})
            if cmd == "peek_save":                      # look inside a save without touching the colony in play
                g2 = Game.from_dict(args["save"])
                return dict(ok=True, error=None, log=[], state=None, save=None,
                            result=dict(slimes=len(g2.roster), day=g2.day + 1, keeper=g2.keeper.level, best_floor=g2.best_floor,
                                        gel=g2.wallet.get("white_gel"), purple=g2.wallet.get("purple_gel")))
            if cmd == "load":
                self.game = Game.from_dict(args["save"])
                self.game.deferred_turn = True
                pend, self.game.pending_battle = self.game.pending_battle, None
                if pend and pend.get("cmd") in HANDLERS:        # the save was taken mid-battle: leaving does not undo it
                    for sl in self.game.slimes():            # (the session's own away-flags are set again by the re-run)
                        if sl.in_dungeon in ("wave", "grind"):
                            sl.in_dungeon = ""
                    r = self.call(pend["cmd"], dict(pend.get("args") or {}, manual=False))
                    if r["ok"]:
                        r["log"] = ["Save loaded. You left in the middle of a battle you were commanding: the slimes fought it out on their own."] + r["log"]
                    return r
                return self._ok(["Save loaded."], {})
            if self.game is None:
                return dict(ok=False, error="No game in progress.", log=[], result={}, state=None, save=None)
            if cmd not in HANDLERS:
                raise InvalidAction(f"Unknown command '{cmd}'.")
            if self.game.flow is not None:             # a battle is under way: only battle orders (and reads) are allowed
                if cmd not in BATTLE_CMDS:
                    raise InvalidAction("A battle is under way - finish it first (or press Auto to let the slimes finish it).")
                woke = []
            else:
                woke = self.game.sync()                # live mode: the wall clock moves the colony forward first
            g = self.game
            g.last_due = 0
            before = g.wallet.to_dict()
            tick0 = g.tick_count
            log, result = HANDLERS[cmd](g, args)
            if cmd not in BATTLE_CMDS:                 # a battle left waiting for orders is remembered in the save (see "load")
                g.pending_battle = dict(cmd=cmd, args=dict(args)) if g.flow is not None else None
            elif g.flow is None:
                g.pending_battle = None
            battles = result.get("battle") if isinstance(result, dict) else None
            if battles and g.timed and g.last_due > g.tick_count and cmd in SESSION_TITLES:      # the party is away: the report and haul come with it
                hours = g.last_due - g.tick_count
                g.hold_session(before, g.last_due, SESSION_TITLES[cmd], battles, log)
                result = {k: v for k, v in result.items() if k != "battle"}
                log = [f"{SESSION_TITLES[cmd]}: the party set out. The report and the haul arrive in {hours}h."]
            return self._ok(woke + log, result, save=cmd not in READ_ONLY or bool(woke) or g.tick_count != tick0)
        except GameError as e:
            return self._fail(str(e))
        except KeyError as e:                         # unknown zone / class / spell keys from the client
            return self._fail(f"Unknown {str(e).strip(chr(39))}.")
        except (ValueError, TypeError) as e:
            return self._fail(f"Bad request: {e}")
        except Exception as e:                        # never let a stray error kill the session: report it and keep the game as it was
            return self._fail(f"Something went wrong ({type(e).__name__}: {e}). Your colony is unchanged.")

    def call_json(self, cmd: str, args_json: str = "{}") -> str:
        """String in / string out - what the Pyodide transport uses."""
        return json.dumps(self.call(cmd, json.loads(args_json or "{}")))

    # -- envelopes
    def _ok(self, log, result, save: bool = True) -> dict:
        return dict(ok=True, error=None, log=log, result=result, state=snapshot(self.game),
                    save=self.game.to_dict() if save else None)

    def _fail(self, msg: str) -> dict:
        return dict(ok=False, error=msg, log=[], result={},
                    state=snapshot(self.game) if self.game else None, save=None)
