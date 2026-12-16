"""The in-game booklet: plain-language descriptions of every attribute and system, with what raises and lowers
them. Built from the live constants so the numbers never go stale."""
from . import achievements, bestiary, config, elements, emotions, passives, specialization, sparring
from .abilities import get_ability


def _pct(x: float) -> str:
    return f"{x * 100:+.0f}%"


def _el(key: str) -> str:
    e = elements.get(key)
    return f"{e.emoji}{e.name}"


def _elements_section() -> dict:
    c = config
    basics = [e for e in elements.ELEMENTS if e.tier == 1]
    rec = []
    for pair, res in elements.RECIPES.items():
        a, b = sorted(pair)
        r = elements.get(res)
        rec.append(dict(name=f"{_el(a)} + {_el(b)} = {_el(res)}",
                        text=f"Tier {r.tier} element. Needs effective mastery {c.SPELL_TIER_MASTERY[r.tier]} to cast; made of "
                             + ", ".join(sorted(r.components)) + "."))
    return dict(title="Elements and spells", icon="🔮", blurb="Four basic elements, their wheel and what they fuse into.", items=[
        dict(name="Basic elements", text=", ".join(f"{e.emoji}{e.name}" for e in basics) + ". Elemental mastery unlocks at "
             f"{c.MASTERY_MIN_STARS} stars for any class (mages get an extra element slot and study faster). Study an element from the "
             "slime card's Train tab (or the Academy's Library) to attune to it and raise its mastery."),
        dict(name="The wheel", text=" · ".join(f"{_el(a)} beats {_el(d)}" for a, d in elements.BEATS.items()) +
             f". Winning matchups deal x{c.ELEMENT_ADVANTAGE} damage, the reverse x{c.ELEMENT_DISADVANTAGE}. Fused elements count "
             "through their components."),
        dict(name="Mastery", text=f"Each effective mastery level adds {c.MASTERY_SPELL_BONUS:.0%} spell power. Casting an element builds "
             "its mastery. Attuned or native elements are immune to a terrain's hazard of that element."),
        dict(name="Spells", text=f"Learn spells in the Library (tier 1-3, costs rise with tier). A slime keeps {c.MAX_SPELLS} spells (more "
             "with Library levels). The Restricted Section (tier 3) opens at Library level 3."),
        dict(name="Each class names its spells", text="The Library sells one spell; each class casts it in its own way and calls it by its own name. "
             "Ember is a mage's flick of fire, a barbarian's Fire Blaze (its weapon set alight), a ranger's Fire Arrow, a bard's Burning Ballad and a "
             "druid's Wildfire Seed. Barbarians, paladins and rogues use blade names, rangers bow names, bards song names, druids nature names; "
             "mages, medics, necromancers and alchemists keep the Library's. Fused spells you named yourself keep your name. Only the name changes: "
             "a spell's power, element and forms are its own (non-casters swing it with their attack, casters with their magic)."),
        dict(name="Spell lab", text="Fuse two learned spells of different elements into a brand-new spell. It costs essence, takes hours, can "
             "fizzle and backfire (never fatal), and discovered spells join the Library for everyone."),
    ] + rec)


def _specialization_section() -> dict:
    c = config
    items = [
        dict(name="How it works", text=f"Cross-training builds new classes: a swordslime that trains hard in magic can become a Battlemage. "
             f"Reach style level {c.SPEC_MIN_STYLE} in a discipline outside the class (sparring, from the slime card's Train tab) and level {c.SPEC_MIN_LEVEL}, "
             f"then specialize for " + ", ".join(f"{v} {k.replace('_', ' ')}" for k, v in c.SPEC_COST.items()) +
             f". It is permanent, shifts stats (the new skill lends {c.SPEC_STAT_RATIO:.0%} of its stat), grants a signature ability and "
             "doubles affinity in both styles. Specialize from the slime card's Fight tab or the Academy."),
    ]
    disc = {d.key: d for d in sparring.DISCIPLINES}
    for (a, b), key in specialization.BY_PAIR.items():
        sp = specialization.SPECS[key]
        items.append(dict(name=f"{sp.emoji} {sp.name}", text=f"{disc[a].style}-type classes + {disc[b].style} training. Signature: "
                          f"{get_ability(sp.ability).name}. {sp.description}"))
    for (a, b), key in specialization.BY_CLASS.items():
        sp = specialization.SPECS[key]
        items.append(dict(name=f"{sp.emoji} {sp.name}", text=f"{a.capitalize()} + {disc[b].style} training. Signature: "
                          f"{get_ability(sp.ability).name}. {sp.description}"))
    return dict(title="Specialization (hybrid classes)", icon="🧬", blurb="Which cross-training makes which hybrid.", items=items)


def _passives_section() -> dict:
    """Every passive skill, by what earns it (the list comes from passives.py, so a new one shows up here by itself)."""
    items = [dict(name="What they are", text="Perks a slime earns by mastering something. They are always on (nothing to cast) and show on the slime's "
                                               "Fight tab: the earned ones first, the locked ones grouped below with what it takes. Some are personal combat "
                                               "perks, some lift the party the slime travels with, some make a trade's output bigger. Party perks do not stack "
                                               "(one slime with Hearth is enough), except Tailwind and the synergy ones, up to their limits.")]
    for key, title in passives.GROUPS:
        ps = [p for p in passives.PASSIVES if p.group == key]
        if ps:
            items.append(dict(name=title, text=" ".join(f"{p.emoji} {p.name}: {p.desc} (Needs: {p.need})" for p in ps)))
    return dict(title="Passive skills", icon="✨", blurb="Perks earned by mastering something.", items=items)


def _class_skills_section() -> dict:
    from . import attributes
    from .archetypes import ARCHETYPES
    items = []
    for cls, keys in attributes.RARITY_SKILLS.items():
        arch = ARCHETYPES.get(cls)
        rar = "; ".join(f"{r}: {get_ability(k).name} - {get_ability(k).description}" for r, k in zip(config.RARITIES[1:], keys))
        evo = attributes.EVOLUTION_SKILLS[cls]
        items.append(dict(name=f"{arch.emoji} {arch.name}",
                          text=f"By rarity - {rar}. First evolution: {evo[0].name} - {evo[0].description} "
                               f"The second evolution raises it to {evo[1].name}."))
    return dict(title="Class skills", icon="🌟", blurb="One class skill per rarity step, and one signature skill when a slime "
                "evolves (stars give attributes instead, see Rarity, stars and ascension).", items=items)


def build() -> list:
    c = config
    need_rows = [
        ("Energy", "Falls by 2.5 per hour awake. Sleeping (22 per hour) or the Rest Area (26 to 64 per hour by level) refills it. At zero a slime takes damage "
                   f"({c.STARVE_HP_LOSS:.0%} of max HP per hour together with hunger)."),
        ("Food", f"Falls by 2 per hour. One food item restores {c.FOOD_NUTRITION}. A slime at zero food starves and can die."),
        ("Safety", "Drops when a slime is wounded or witnesses death; recovers when healthy. Low safety breeds fear."),
        ("Belonging", "Falls by 1.5 per hour (more for chatty slimes); rises with petting, friends, parties and companionship. "
                      "Low belonging breeds loneliness."),
        ("Esteem", "Rises with victories, levelling, praise and being useful; falls with defeats. High esteem breeds pride."),
    ]
    sections = [
        dict(title="Getting started", icon="🎓", blurb="A new colony opens with a short clickable tour; skip it if you know the game.", items=[
            dict(name="The tour", text="It lights up one real button at a time (the Well, your free pull, a slime's card, a new party, the Descent, "
                                       "the time bar, Merge & destroy) and moves on once you have clicked it. Next skips a step, Skip tutorial ends it. "
                                       "Replay it any time from the slime menu at the top left (Menu > Tutorial)."),
            dict(name="Playtest recorder", text=f"Menu > Playtest recorder. Off by default. When on, every fight is written into the save: "
                 "where (Descent floor, wave, Pit depth, expedition), the party (class, rarity, stars, level, gear tiers, relics), by hand or "
                 "automatic, the result, rounds, deaths, and HP, stamina and mana left; Descent entries (with the pack), exits, retreats and "
                 f"camps too. Each fight adds about 0.5-2 KB (more for a bigger party), up to {c.PLAYLOG_MAX_KB / 1000:g} MB in all (the oldest "
                 "entries drop off): the save grows, so a "
                 "warning asks first. Export playtest log saves a .json file to share; clear it and turn the recorder off when you are done."),
        ]),
        dict(title="Needs and mood", icon="🫧", blurb="The five needs decide how a slime feels, whether it asks for care, "
             "and how well it fights.", items=[dict(name=n, text=t) for n, t in need_rows] + [
            dict(name="Mood", text=f"Mood is the weighted average of the needs that currently matter (the first unmet tier and "
                                   f"below). It scales battle power from x{c.MOOD_POWER_MIN} (miserable) to x{c.MOOD_POWER_MAX} (ecstatic)."),
            dict(name="Hospital ward and Rest Area", text=f"On a slime's card: Rest Area (greyed out when full), Hospital (greyed out when its beds are full, or the slime is not hurt) and Call back (greyed out for slimes in the Descent, scouting or a monster wave). Hospital patients heal {int(c.WARD_NO_DOCTOR_BONUS * 100)}% faster than in the Rest Area, or {int(c.WARD_DOCTOR_BONUS * 100)}% faster with a doctor on duty, and go home once healed. Beds: {', '.join(map(str, c.HOSPITAL_BEDS))} by Hospital level."),
            dict(name="Merging a troublemaker", text=f"A troublemaker is a slime that came to blows with more different slimes in the last {c.NUISANCE_DAYS} game days than {round(c.NUISANCE_SHARE * 100)}% of the colony (rounded down; a colony of up to {c.NUISANCE_FLOOR} counts as {c.NUISANCE_FLOOR}, so it takes at least {int(c.NUISANCE_FLOOR * c.NUISANCE_SHARE) + 1} different slimes; in a colony of 40 it takes 5), or one more than half the colony dislikes (at least {c.DISLIKED_MIN} slimes; a slime dislikes another when their bond is {c.DISLIKE_BOND} or lower, it remembers a grudge against it, or they are rivals). The colony's size here is its average over the last {c.NUISANCE_DAYS} days (rounded to the nearest slime), so a day of deaths or merges, or a big pull, barely moves the limit; only a lasting change does. Fights older than {c.NUISANCE_DAYS} days are forgiven. A slime that was only snapped at does not have the fight counted against it, and one feud with one slime is never enough. Merging or destroying a troublemaker changes nobody's morale and adds no sacrifice stress; only its partner and best friend grieve it, at half depth. Those it fought with breathe easier: calmer, a little more content, their grudges fading. Being weak is no reason: a weak but liked slime is still mourned, whether it is merged or destroyed."),
            dict(name="The Keeper's shadow", text=f"After a troublemaker is removed the colony quarrels less for {c.SHADOW_HOURS // 24} days: half as often at first, easing back to normal. Slimes with fights of their own on record are afraid they could be next and hold back even more ({c.SHADOW_FEAR_FACTOR:.1f}x; timid ones most, grumpy and proud ones less, brave ones hardly at all). Removing another within the week makes them anxious too, and the shadow never cuts quarrels below {c.SHADOW_FLOOR:.1f}x. Respect works more gently: a slime you talked with, or made peace for, in the last {c.RESPECT_DAYS} days starts quarrels {c.RESPECT_FACTOR:.1f}x as often."),
            dict(name="Refusing orders", text=f"A slime can refuse a post or an expedition (the Descent, Pit, Rift, Quarry, hunts, scouting, rescues): when its energy is under {c.REFUSE_ENERGY}%, when it is badly hurt (under {int(c.REFUSE_HP['job'] * 100)}% HP for a post, {int(c.REFUSE_HP['dungeon'] * 100)}% for an expedition), in a bleak mood, or in a rage. Pickers hide slimes under {c.REFUSE_ENERGY}% energy altogether and show the other refusers greyed out with the reason. Merging and sacrifice never ask. Town > Buildings has a 'Wake everybody' button that leaves slimes under {c.REFUSE_ENERGY}% energy asleep; a tired one wakes grumpy."),
            dict(name="Faces", text="Every slime shows its mood on its face: from a wide grin (ecstatic) to a tearful frown (miserable), eyes shut when asleep. A strong feeling (50 or more) takes over the face: angry brows, wide-eyed fear, a smug smirk, blushing affection, a calm smile and so on.")]),
        dict(title="Minds", icon="💭", blurb="Slimes remember, want things and ask for them.", items=[
            dict(name="Memories", text="Each slime remembers who ate its snack, who tended it, who fought beside it and who fell. Memories fade over a few weeks. Grudges make quarrels likelier and become the stated reason; thanks make them rarer."),
            dict(name="Meaning", text=f"Every slime keeps a short record of its days: your care (talk, pat, praise, a granted request), connection (its ties and how much it belongs), purpose (varied days, growing, achieving or being praised, choosing for itself; the same post day after day halves it) and hardship (the sanity it lost). Your care can stand in for at most {int(c.KEEPER_CARE_SHARE * 100)}% of connection and purpose. A slime whose purpose stays low for {c.BURNOUT_DAYS} days while it is not lonely burns out: it goes through the motions (joy and pride at most {c.BURNOUT_FEELING_CAP}, mood at most {int(c.BURNOUT_MOOD_CAP * 100)}%) and asks to be taken off its post. Praise, a change of routine and choices of its own bring the spark back."),
            dict(name="Grief", text=f"When a slime dies (or is sacrificed, or leaves), those close to it grieve: a partner most, then a best friend, a mentor or mentee, a friend, and a little anyone it got on with. Grief holds sadness and loneliness up and fades over one to three weeks: {c.GRIEF_FADE} a day, {c.GRIEF_COMFORT} more with a friend at home to sit with it, {c.GRIEF_TALK} more on a day you talk with it. It comes back in waves on each weekly anniversary and in the dungeon where it happened. Within {c.GRIEF_GATHER_DAYS} days of a death you can gather the colony at the Memorial Pond (Records): everyone at home grieving is eased and the mourners grow closer."),
            dict(name="Coping", text=f"When sadness, anger, fear, anxiety, loneliness or guilt reaches {c.COPE_AT} and a slime is at home and free, it does something about it once a day, in its own way: a chatty one talks it out with a friend, a kind one looks after someone else, a proud one trains, a brave one faces it, a lazy one sleeps it off, a glutton reaches for comfort food, a timid one keeps to itself (calmer but lonelier), and a grumpy one snaps at someone (which may start a quarrel). Anyone else turns it over and over, and it lingers. The slime card says how each one copes."),
            dict(name="Friends look after each other", text=f"A friend at home who sees a friend down (sadness, fear, anxiety or loneliness at {c.COMFORT_AT} or more) cheers it up once a day, and is remembered for it. Strong fear or joy spreads a little among party-mates away together. A lonely slime cuddles up to a friend first; cuddles are summed up once a day in the journal."),
            dict(name="Talking", text="A talk (💬 on the Mind tab) is how a slime tells you about its life: who it misses, who helped or hurt it, what it wants, how its days feel, or simply how it feels. It never says the same thing twice in a week. The first talk of the day also restores some sanity and soothes sadness, worry and loneliness."),
            dict(name="A day at home", text=f"Breakfast, lunch and dinner ({', '.join(f'{h}:00' for h in c.MEAL_HOURS)}): slimes at home who are getting hungry eat together, and everyone at a table grows a little closer. At {c.HOBBY_HOUR}:00 every free slime at home spends the evening on its hobby (from what it does most, else its personality: gossip, cooking, reading, tinkering, stargazing ...): time of its own that lifts the mood and gives the day meaning, and slimes who share a hobby grow closer. A slime too worn out (energy under {c.HOBBY_MIN_ENERGY}) just collapses. The card says what each one does in the evenings."),
            dict(name="Ties that need tending", text=f"A bond fades a little ({c.BOND_FADE} a day) on days two slimes do not share: when one is away, or they are on different trips. A partner who grows much closer to someone else may make the other jealous. A kind slime, or one with a guilty conscience, may apologise to someone who still holds a grudge against it, and kind slimes let go of grudges sooner."),
            dict(name="Same event, different meaning", text="A lost fight shames a proud slime, frightens a timid one, spurs a brave one and makes a grumpy one angrier; a win relieves a timid slime and softens a grumpy one; an ally falling hardens the brave and frightens the timid. A slime's first victory lands harder."),
            dict(name="Hatch days and feasts", text=f"Every {c.HATCH_EVERY} days after it was pulled (or born) a slime has a hatch day: the journal reminds you, and the first talk, pat or praise that day is noticed (joy and trust). Couples mark each {c.HATCH_EVERY} days together. After a boss falls in the Hollow Descent the next dinner is a feast: everyone at home eats together, is glad, and grows a little closer."),
            dict(name="Why it feels this way", text="Under each feeling on the Mind tab are its strongest reasons (a brawl with someone, hunger, missing a friend, your pat ...). When a feeling settles to its usual level, the usual reason shows instead: its nature, a good or hard stretch of life. The Colony tab's Colony mood counts slimes from thriving to worn down and lists who is struggling and why, worst first."),
            dict(name="Praise", text="Tell a slime it did well (the 👏 button on its Mind tab): esteem and pride, and being noticed gives its day meaning. The first praise of the day counts; more is just noise."),
            dict(name="Usual mood and contentment", text="Feelings settle back to a slime's usual mood, not to nothing: a chatty slime is a little cheerful, a grumpy one a little cross, a lazy one calm. Contentment (0-100) follows how life has felt over the last few days: a good one adds everyday joy and calm, a hard one a low hum of sadness and worry. Hunger, tiredness and loneliness keep a bad feeling simmering, but only events make it boil."),
            dict(name="How quarrels end", text=f"Most spats mend on their own (kind slimes let go fastest, grumpy and proud ones hold out). Once a day a slime with a guilty conscience may apologise, and a friend of both may talk them round. An unsettled quarrel grows, and at its worst comes to blows: after a brawl both keep apart for {c.CONFLICT_BRAWL_COOL} hours. A feud brawls at most {c.CONFLICT_MAX_BRAWLS} times, then they stop speaking: a cold war of {c.COLD_WAR_HOURS // 24} days with no more fights but no growing closer either."),
            dict(name="Goals", text="Every few days a slime picks a goal. After a hard loss it may never want to go back into the dungeons, and a frayed one wants to be left alone; otherwise it wants ordinary things, weighted by its personality, outlook, needs and ties: get stronger, master its fighting style, spend time with a friend, make a new friend, court someone it is sweet on, teach its mentee, explore, make something, take it easy, or be noticed. A grudge can make it want to beat a rival, but that is one wish among many. Idle slimes act on their goal now and then, and the journal says what they did."),
            dict(name="Requests", text="A slime may ask for a rest day, to join a friend's party, to be moved away from someone it holds a grudge against, or for a post that fits its class. Grant or decline from the slime's card or the Requests box. An unanswered request lapses after three days."),
            dict(name="Trust", text="Granting raises a slime's trust in you (+6), declining lowers it (-4, or -8 for a rest day, which also costs sanity). Trusting slimes put up with more: they refuse in a bleak mood later, and above 80 they go into the dungeons even when they would rather not."),
            dict(name="Drift", text="Experience rewrites traits: six knock-outs make a slime timid, 25 victories proud, 15 acts of healing kind. The new trait replaces its second one."),
        ]),
        dict(title="Awakening", icon="🧩", blurb="A 5-star legendary comes to realise it is code. How it takes it depends on its life.", items=[
            dict(name="Stages", text="Unaware, déjà vu (~4 days), suspicion (~10 days), awakened (~17 days). Boss kills and deaths witnessed speed it up. Only 5-star legendaries awaken."),
            dict(name="Its life record", text=f"Each day it records four things: care (your talk, pat, granted requests), connection (friends, best friend, partner, mentor, and how much it belongs), purpose (varied days, growing, winning, choosing for itself; the same post day after day halves it) and hardship (the sanity it lost). The outcome reads the last {c.LIFE_DAYS} days and is reviewed every {c.LIFE_REVIEW_DAYS} days, so a life that changes changes it."),
            dict(name="Your share", text=f"Your care can make up at most {int(c.KEEPER_CARE_SHARE * 100)}% of its connection and purpose. That is enough for it to settle, but peace also needs friends or purpose of its own."),
            dict(name="Settled", text="The default for a looked-after slime: it knows what it is, shrugs, and carries on. A faint undercurrent of wonder."),
            dict(name="At peace", text="Loved and doing things that matter to it: calm, curious, an undercurrent of wonder and calm."),
            dict(name="A cog in the machine", text=f"Fed and busy but unseen and unchosen: it does its work and feels little (joy, pride and wonder never above {c.COG_FEELING_CAP}, mood at most {int(c.COG_MOOD_CAP * 100)}%). After {c.COG_CHANGE_DAYS} days it asks to be taken off its post; after {c.LEAVE_COG_DAYS} it asks to leave."),
            dict(name="Despair", text=f"Isolated, grieving or mistreated. Dread deepens day by day. It refuses dungeons from the start; from day {c.DESPAIR_NEGLECT_DAY} it leaves its food half the time, from day {c.DESPAIR_BREAKDOWN_DAY} it eats only when you feed it by hand, refuses work and may break down. After {c.LEAVE_DESPAIR_DAYS} days it asks to leave. Company, purpose and your care lift it, over days."),
            dict(name="Leaving", text=f"A slime only leaves if you let it. Turning it down costs trust and a little sanity, and it waits {c.LEAVE_ASK_AGAIN_DAYS} days before asking again. Any slime that spends {c.LEAVE_SANITY_DAYS} days breaking (sanity under 20%) without trusting you (under {c.LEAVE_TRUST}) may ask too. Those who leave are listed under Records."),
        ]),
        dict(title="Sanity", icon="🧠", blurb="How much a slime can take before it breaks.", items=[
            dict(name="The reserve", text="Common 60, uncommon 70, rare 80, epic 90, legendary 100. Rarer slimes also lose less from each blow (x1.3 for a common down to x0.7 for a legendary)."),
            dict(name="What wears it down", text="A friend or partner dying, any death in the colony a little, being knocked out, losing a battle, brawls and quarrels, and hours spent miserable (needs very low)."),
            dict(name="What builds it back", text="Sleep and the Rest Area (more with a better Barracks), a Hospital bed, idling at home in a good mood, winning fights, the Keeper's Soothe, and one talk a day. More talks or pets the same day help less and less."),
            dict(name="Why it matters", text="Sanity caps the mood: at full sanity there is no cap, at zero the best a slime can feel is grumpy, however well it is fed. Mood drives combat power. Under 20% of its reserve a slime refuses dungeons, under 10% it refuses work."),
        ]),
        dict(title="Morale", icon="🎖️", blurb="'Fight readiness' of a slime, 0-100.", items=[
            dict(name="What it does", text=f"Scales battle power from x{c.MORALE_POWER_MIN} to x{c.MORALE_POWER_MAX}. Below {c.MORALE_BROKEN} "
                                           f"a slime is broken and may freeze in battle ({c.MORALE_FREEZE_CHANCE:.0%} per turn)."),
            dict(name="Raises it", text=f"Victories ({c.MORALE_WIN:+d}, bosses {c.MORALE_BOSS_WIN:+d} more), rest, a good mood, Barracks levels, "
                                        "reconciliation, ascending, repairing its own gear, trusting a bonded weapon, Keeper abilities."),
            dict(name="Lowers it", text=f"Defeats ({c.MORALE_LOSS:+d}), a friend's death ({c.MORALE_FRIEND_DEATH:+d}), other deaths "
                                        f"({c.MORALE_ALLY_DEATH:+d}), quarrels and brawls, being knocked out, and merges or chamber sacrifices "
                                        "(worse while sacrifice stress is high)."),
            dict(name="Sacrifice stress", text="Every merge, chamber destruction or ego fusion adds stress; it decays by 1 per day and "
                                               "amplifies the morale cost of the next sacrifice.")]),
        dict(title="Feelings (emotions)", icon="🎭", blurb="Thirteen passing feelings, 0-100 each. They shift stats and combat "
             "attributes in proportion to their strength (total change per stat is capped at +-35%).",
             items=[dict(name=f"{e.emoji} {e.name}",
                         text=("Battle effect at 100: " + (", ".join(
                             [f"{k.upper()[:3]} {_pct(v)}" for k, v in e.stats.items()] +
                             [f"{k.replace('_', ' ')} {_pct(v)}" for k, v in e.mods.items()]) or "none") + ". "
                               f"Rises with: {emotions.TRIGGERS[e.key][0]} {emotions.TRIGGERS[e.key][1]}")) for e in emotions.EMOTIONS.values()]
             + [dict(name="Traits", text="Grumpy slimes anger easily, timid ones fear more, brave ones less, kind ones feel more "
                                         "affection, proud ones more pride, chatty ones get lonely faster.")]),
        _elements_section(),
        _passives_section(),
        _specialization_section(),
        dict(title="Stats and combat", icon="⚔️", blurb="What the numbers mean.", items=[
            dict(name="HP", text="Health. At zero a slime is knocked out (Pit, Rift, Quarry) or dies (Hollow Descent)."),
            dict(name="ATK", text="Strength: scales physical moves. Anger raises it, fear and sadness lower it."),
            dict(name="DEF", text="Armor: every hit is reduced by half of it. Anger lowers it, calm raises it."),
            dict(name="MAG", text="Magic: scales spells and healing. Wonder and dread raise it."),
            dict(name="SPD", text="Speed: who acts first. Sadness and loneliness lower it, anxiety and joy raise it."),
            dict(name="Stamina, mana and nature", text="Every skill burns one of three pools. ⚡ Stamina: physical skills (attack, defense or "
                 "speed based, no element). 🔷 Mana: magic without an element - heals, wards, curses, summons, Explosive Brew. 🍃 Nature: any "
                 f"skill with an element. A skill costs {c.POOL_PER_AP} per action point it needs (healing {c.HEAL_POOL_MULT}x as much), growing with "
                 "level like the pools do; the plain Splat and Defend are free, so a slime that runs dry still fights, just plainly. "
                 f"Pools refill a little every round (mana {c.MANA_ROUND_REGEN:.0%}, nature {c.NATURE_ROUND_REGEN:.0%} of the maximum) and "
                 f"{c.POOL_DEFEND:.0%} more on a Defend. Stamina and mana carry over between fights and come back by the hour "
                 f"({c.STAMINA_HOUR_REGEN:.0%}, x{c.STAMINA_SLEEP_MULT} asleep), at camp and at rest stops; nature is drawn from the "
                 f"surroundings and starts every fight {c.NATURE_START:.0%} full. Sword classes have the deepest stamina, casters the deepest "
                 "mana, druids the widest nature (elemental mastery widens it too). Stamina potions refill stamina, Arcane potions mana, "
                 f"Renewal potions nature. Under {c.WINDED_BELOW:.0%} stamina a slime is winded (x{c.STAMINA_WINDED_MULT} damage). Monsters "
                 f"have {int(c.FOE_POOL)} of each."),
            dict(name="Action points", text=f"Every turn brings {c.AP_PER_TURN} action points (AP); unspent ones are saved, up to {c.AP_MAX}. "
                 f"A turn can hold several actions while points last: a plain skill costs {c.AP_PER_TURN}, a heavy one 4-5, a big area skill "
                 f"(Explosive Brew, Rampage, Blorp Blast) {c.AP_MAX} - two turns' worth, so it can never open a fight. Buffs and "
                 f"wards cost 2-3, Defend {c.AP_DEFEND} (it ends the turn and the rest is saved). In a fight you lead, End turn saves the points "
                 "left; with saved points a slime can strike twice in one turn. The fight AI saves up for a big skill when that is worth more per "
                 "point, and braces with a Defend while it waits. Monsters play by the same rules: watch the gold dots on a foe's card to see "
                 "a big attack coming."),
            dict(name="Cooldowns", text="Cooldowns are cut to the minimum now that action points pace the big skills: a strong skill can't be "
                 "used twice in the same turn, and once-a-fight skills (Resurrection, Berserker's Oath) stay once a fight."),
            dict(name="Crit rate / damage", text=f"Base {c.CRIT_CHANCE:.0%} chance for x{c.CRIT_MULT} damage; raised by relics, star attributes, fury and some feelings."),
            dict(name="Other attributes", text="Evasion, guard (less damage taken), regeneration, spell power, resist and lifesteal come from "
                                               "stars, relics, potions and feelings."),
            dict(name="Terrain", text="Every battlefield boosts or dampens elements and may hurt both sides each round (attuned or native "
                                      "elements are immune).")]),
        dict(title="Rarity, stars and ascension", icon="✨", blurb="How a slime grows beyond levels.", items=[
            dict(name="Rarity", text="Common, uncommon, rare, epic, legendary. Each step multiplies stats and unlocks one class skill. "
                                     "Ascend with white gel: " + ", ".join(f"{k} {v}" for k, v in c.RARITY_ASCEND_GEL.items()) + "."),
            dict(name="Stars", text="1-5. Each star adds one class attribute, boosted by rarity (" + ", ".join(f"{k} x{v:g}" for k, v in c.STAR_ATTR_RARITY_BOOST.items()) +
                 "). A slime may ascend to 2/3/4/5 stars only once it has reached a level that depends on its rarity: " +
                 "; ".join(f"{k} " + "/".join(map(str, v)) for k, v in c.STAR_LEVELS.items()) + ". Stone costs are multiplied by " +
                 ", ".join(f"x{v:g} ({k})" for k, v in c.STAR_STONE_MULT.items()) + ". A slime may rise in rarity only at level 100 and 5 stars. Rising resets the stars to 1, but star attributes already unlocked are kept and hit harder at the new rarity; every star above the one that unlocked an attribute adds 10% to it. Ascend with ascension stones: " +
                 ", ".join(f"{k - 1}>{k}: {v}" for k, v in c.STAR_ASCEND_STONES.items()) +
                 f" (common equivalents; {c.STONE_MERGE} stones merge into one of the next rarity)."),
            dict(name="XP needed per level", text="Doubles with each rarity: x" +
                 ", x".join(f"{v:g} ({k})" for k, v in c.XP_RARITY_MULT.items()) + ". Stars do not change it. The Pit, hunts and the Hollow Descent all pay by the XP a level costs (the Descent multiplies its floor XP by 1, 1.33, 2, 3.2 or 5.3 for common to legendary, so rarer slimes keep pace; stars never change XP). The Pit pays by the XP a level costs: a common needs about 3.5 won runs per level, +50% per rarity step, and deeper depths pay more. Above level 50 stats grow at 60% per level, and the Pit pays more XP the higher your party's level."),
            dict(name="Merging", text=f"A donor's collected XP and {c.MERGE_STAT_SHARE:.0%} of its stats are absorbed; the share shrinks as an "
                                      f"attribute grows (down to {c.MERGE_SHARE_FLOOR:.0%}). The donor is consumed."),
            dict(name="Evolution", text="At the level cap a slime may evolve (costs essence) and raises its cap: " + " → ".join(str(x) for x in c.LEVEL_CAPS) + f". A legendary wearing an ego relic in all three slots (weapon, armor, charm) grows on to level {c.EGO_LEVEL_CAP}. Stats grow fully to level " + str(c.SOFT_LEVEL) + ", then at " + f"{c.SOFT_LEVEL_RATE:.0%}" + " per level.")]),
        _class_skills_section(),
        dict(title="Bonds, family and the Keeper", icon="💞", blurb="Relationships between slimes, and your own progress.", items=[
            dict(name="Ties", text="Friends (bond 25+), best friends (45+), rivals (sour bond and quarrels), mentors (8+ levels ahead) and "
                                   "couples (deep bond, compatibility, affection). Reviewed once a day. Each slime's card has a "
                                   "Relationships tab: its ties with the bond, who it is growing close to or clashing with, its parents and "
                                   "children. Community > Couples & family lists the couples (where a couple can have a child) and the family trees."),
            dict(name="Children", text=f"A couple together {c.BUD_MIN_DAYS}+ days can have a child (rest {c.BUD_COOLDOWN_DAYS} days between). "
                                       "Traits, class and rarity come from both parents."),
            dict(name="Compatibility", text="Traits, class chemistry, shared elements, friendship and bond decide how well two slimes work "
                                            "together; the party average becomes a +-10% synergy bonus."),
            dict(name="The Keeper", text="You level up by playing; each level gives a skill point for the four skill branches and unlocks "
                                         "daily abilities.")]),
        dict(title="Dungeons and death", icon="🕳️", blurb="Where death is possible.", items=[
            dict(name="Gentle Keeper badges", text="The Descent is meant to be hard enough that you merge and destroy slimes to get stronger. "
                 "Clearing a milestone floor for the first time while having sacrificed few slimes (merges, chamber destroys and ego fusions, "
                 "counted over the colony's whole life) earns a medal: " + "; ".join(
                     f"floor {f}: gold at {g} or fewer, silver at {s_}, bronze at {b}" for f, (g, s_, b) in ((f, achievements.gentle_limits(f, 5)) for f in sorted(c.GENTLE_FLOORS)))
                 + f" (for a party of five; below floor {c.HEART_FLOOR} every limit also grows with the party size: up to {c.GENTLE_EGO_PER_SLOT} more per party slot "
                   "by floor 100, for the ego fusions an endgame party needs, so gold always leaves room for what clearing takes)"
                 + ". Your first gold earns the title 'the Gentle'. Community > Keeper shows the medals and the count; the merge screens (Town > Merge & destroy and Community > Council) show how "
                   "many more sacrifices the next medal allows."),
            dict(name="The Deep Hollow (floors 51-100)", text=f"Below the Parched King's throne on floor {c.HEART_FLOOR} the Descent goes on for fifty more floors, "
                 f"with ten more bosses. From there every floor is built for slimes {c.DEEP_LEVEL_STEP:g} levels stronger than the last (floor 100 for level "
                 f"{int(c.HEART_FLOOR + c.DEEP_LEVEL_STEP * (100 - c.HEART_FLOOR))}, past the usual cap) and grows harder again by x{c.DEEP_GROWTH:g} a floor: "
                 "exponential. Expect to need legendary slimes, good relics and, for the last floors, ego relics (a legendary wearing three grows to level "
                 f"{c.EGO_LEVEL_CAP}). Clearing floor 100 ends the story."),
            dict(name="Hollow Descent", text="Permadeath. Floors in order; you may leave for free only after a boss floor (an emergency Retreat is the costed exception). Every slime must have "
                                             "cleared the floors above."),
            dict(name="Gloop Pit, Wayfarer's Rift, Starfall Quarry", text="Nobody dies. A knocked-out slime loses morale (never XP) and its relics are battered; in the Pit it also drops its gear. All three farming dungeons now and then (about 5% per foe) hand out a little extra gel, food, essence or scrap. The Pit (XP) is run by a full party, always fought automatically (no taking command); the Rift (relics) and the Quarry (ascension stones) take any 1-5 slimes. Each has its own sub-tab in Dungeons."),
            dict(name="Sending several groups at once", text=f"The Rift, the Quarry and the other places share one sender: a collapsible Parties list (tick several: each goes as its own group and fights separately) and a collapsible Individual slimes list with a search box and a class filter (slimes picked one by one are grouped in fives). One Send button sends every group. A group that cannot go stays home and the others leave. Slimes busy at home (resting, foraging, on a post, hunting, drilling or asleep) can be picked and are called away: each loses {c.PULLBACK_MORALE} morale and flares with anger (a sleeper is simply woken, with the usual cost if it is still tired). Slimes under {c.REFUSE_ENERGY}% energy are not listed; refusing ones are greyed out. The Pit and the Descent offer the same call-back when a party member is busy at home."),
            dict(name="Lures", text="A lure costs 1 purple gel per run. In the Wayfarer's Rift it multiplies the odds of rarer relics; in the Gloop Pit it draws richer prey: x1.5 XP and x3 chance of gear. If the purple gel runs out in a Pit session the remaining runs go without a lure."),
            dict(name="The pack", text=f"Before a party enters the Descent or sets out on a wave trip it packs what it will carry: raw rations, cooked dishes "
                 "(as many as the Cold Storage lets travel) and potions, chosen in the 🎒 Pack panel - or left to the game, which packs the best dishes first, "
                 "rations for the trip (at most 66% of the stores) and a stamina potion each. Packed items leave the stores; what is left comes home with the "
                 "party, and is lost with it. Inside, nothing comes from the colony. In automatic fights and between floors and waves the hungry eat the most "
                 "nourishing food first and the tired drink the highest-grade stamina potion."),
            dict(name="Supplies in a fight you lead", text=f"In a fight you lead by hand, a party slime low on food or energy (under {c.FIGHT_WARN_BELOW}%) shows 🍖 or 😴, "
                 "and you hand out the pack yourself: pick an item (a dish, a ration, a potion) and one slime, or everyone who needs it (food to the hungry, "
                 f"stamina potions to the tired - they also give back {c.STAMINA_POTION_ENERGY} energy per grade - vigor to the hurt). Camp asks the party to rest: "
                 "before the next wave in a wave simulation, or once the floor is won in the Descent (ambushes can strike there). None of it costs a turn."),
            dict(name="Take command", text="Hollow Descent floors and wave simulations can be fought by hand (the Gloop Pit is a farm and always fights on its own): every slime acts on its own turn "
                                           "(pick the ability, then the target). Switch to auto, for one turn or the rest of the fight, whenever you like. "
                                           "A Descent floor or wave simulation you lead yourself costs no waiting afterwards (the effort was yours): "
                                           "the party is ready for the next fight at once. Switch to auto and the usual time applies. "
                                           "Rift, Quarry and sparring are always automatic."),
            dict(name="Scouting", text="Reach 100% of every targeted floor within the hour budget or the whole party is lost."),
            dict(name="Quarrels away from home", text="Slimes only quarrel when they share a place: both at home, or away together in the same party. A quarrel waits (it does not "
                                                       "grow) while one of them is away, and you cannot mediate it (no talk, no snack) until they are together again."),
            dict(name="Commander's gifts", text="Purple gel is the one way to reach a party inside the Hollow Descent or in a wave simulation: "
                                                f"{c.GIFT_MORALE_COST} gel raises the whole party's morale by {c.GIFT_MORALE_GAIN}, {c.GIFT_PEACE_COST} gel settles quarrels inside the party, "
                                                f"and potions are bought and drunk at once for {'/'.join(map(str, c.GIFT_POTION_PURPLE))} gel (grades 1-5). "
                                                "In a manual battle the effect applies to the live fight."),
            dict(name="Capstones and proficiency", text=f"A legendary 5-star that never specialized earns two class capstones for good. Each slime has a class "
                                                         f"proficiency (0-100): the first capstone needs {c.PROF_ONE_CAPSTONE:.0f}, the second {c.PROF_BOTH_CAPSTONES:.0f}. "
                                                         f"Fighting, sparring and (for magic classes) studying raise it; after {c.PROF_IDLE_DAYS} idle days it fades by "
                                                         f"{c.PROF_DECAY:g} a day (never below {c.PROF_FLOOR:.0f}), and the second capstone goes first."),
            dict(name="Hybrid capstones", text=f"A specialized slime that reaches legendary 5-star gets one hybrid capstone, at no more than "
                                               f"{c.HYBRID_CAPSTONE_MAX:.0%} of a pure capstone's strength (30% to 60% depending on its second proficiency, which grows "
                                               f"from its hybrid skills and training in its secondary discipline). A slime that was pure first keeps its pure "
                                               f"capstones only while it keeps practising its original discipline; neglect it and they lock, the second one first."),
            dict(name="Vice Keeper", text=f"Community > Keeper: appoint a trusted slime ({c.VICE_MIN_STARS} stars or more) as Vice Keeper. In its own group (same party and "
                                          "same dungeon or task) it can mediate quarrels and feed and tend slimes even where you cannot reach, and it settles "
                                          "quarrels by itself (at home it leaves serious ones to you). It never merges or destroys, and cannot be merged or "
                                          "destroyed while in office."),
            dict(name="Party leaders", text=f"Every party has a leader: the one you set, else its highest-level member. A confident leader adds up to {c.LEADER_POWER:.0%} to the party's "
                                            "synergy, and while the party is away (in a dungeon, on a hunt) the leader settles quarrels between members."),
            dict(name="Vice Keeper hunts and challenges", text=f"The Vice Keeper can organise a hunt: it forms up to {c.VICE_HUNT_MAX_PARTIES} full parties from free, rested slimes, joins and leads the first, "
                                                              "and acts for every party in that hunt. The parties disband when the hunt ends. Any 3-star slime can challenge the Vice Keeper "
                                                              "for the post (a proud, stronger slime may ask by itself); you approve or reject, and an approved challenge is settled in a friendly duel."),
            dict(name="Cold Storage", text=f"An ice cellar next to the Kitchen: each level keeps {c.COLD_SERVINGS_PER_LEVEL} more cooked servings fresh in the pantry, "
                 f"lets a party carry up to {c.COLD_PACK_PER_LEVEL} dishes per level on a trip (eaten before raw rations: more food and a little morale), "
                 "and unlocks finer dishes for a skilled chef: the Smoked Fish Platter at level 2 and the Royal Banquet at level 4."),
            dict(name="Day plans for posts", text="Every post has a Day plan (in its building's tab): eight 3-hour shifts of the day, each work, forage or sleep, plus up to three 'if' rules checked at the start of every shift (the first that fits wins), e.g. 'if nobody is hurt: forage', 'if the pantry holds 10 days of food or more: sleep', 'if my energy is under 30%: sleep'. A sleep shift restores energy, and the worker goes back to the post afterwards. A blacksmith or brewer can forage twice, sleep, then craft."),
            dict(name="Formations: front and back rows", text=f"Every slime stands in the front or the back row of a fight (set it on the party card or the slime's Orders; 'auto' puts casters and archers at the back). Melee single-target blows can only reach the front row while someone stands there, unless the attacker uses arrows, spells, area attacks or backstabs. Whoever stands in the back row takes x{c.ROW_BACK_GUARD:g} damage, and a melee fighter in the back row hits for only x{c.ROW_BACK_MELEE:g}. Monsters line up too: casters, supports and hunters stand at the back. The manual arena only lets you pick targets that can be reached."),
            dict(name="Reports and hauls arrive with the party", text="When a party leaves for a dungeon session (Pit, Rift, Quarry, Descent floor, wave simulation, sparring) the fight is already settled, but its report and the resources it earned only arrive when the party is back: the report opens by itself and the haul is added to your stores then. A session ends early, and the party comes home earlier, if the whole party is knocked out."),
            dict(name="Session length", text=f"A Gloop Pit session lasts at most {c.PIT_SESSION_HOURS} hours inside, camping to heal included: with the Pit's x3 dungeon time that is about a day at home, up to {c.GRIND_MAX_RUNS} runs of 2 hours. A Wayfarer's Rift or Starfall Quarry session lasts at most {c.SESSION_MAX_HOURS} hours inside ({c.ADV_MAX_RUNS} runs, about 8 hours at home). The time is shown before you start, and the party comes home early if camping uses up the day. The session looks after its party's needs itself: hungry slimes eat from the stores (or the pantry), tired ones sleep until they are rested, and a session ends early rather than let anyone reach exhaustion or run out of food. Hospital patients show as 'hospital' (with their healing bonus) rather than 'resting'."),
            dict(name="Turn-based time and sessions", text="In turn-based mode a dungeon floor, a spar, a drill or a wave simulation no longer fast-forwards the colony: the party is shown as away with the hours still to go, and time moves only when you press +1h / +4h / +1 day. In live mode the same hours pass with the clock. Dismissing a slime from a work post mid-shift loses that shift: nothing is cooked, forged or brewed."),
            dict(name="Party training", text="The Party Training Yard (Academy > Facilities & trainers) is a fourth yard for a whole party: pick a party and everyone trains for themselves in their own field. Every member gains class proficiency and every pair grows closer, which raises the party's synergy. One flat drill cost for the whole party (1 white gel for the basic drill). Each level holds one more party; upgrades cost more than the single yards. Sparring against another party is separate (the Party Arena)."),
            dict(name="Proficiency and style are not the same", text=f"Class proficiency (0-100, it keeps capstones usable) rises with "
                 "every fight and hunt, and with drills, so it fills quickly. A fighting style (Swordsmanship, Marksmanship, Spellcraft, "
                 "levels 1-10 with permanent perks) grows from style XP: a spar gives the most "
                 f"({c.SPAR_STYLE_XP}, more in its own style or on a win), a drill a little (+{c.DRILL_STYLE_XP:g} basic, "
                 f"+{c.DRILL_STYLE_XP * 2:g} advanced, +{c.DRILL_STYLE_XP * 4:g} master), and every real fight a little in its own "
                 f"style (+{c.BATTLE_STYLE_GAIN:g} per class action, at most +{c.BATTLE_STYLE_CAP:g} a fight). Level 1 needs "
                 f"{c.STYLE_XP[0]} XP; the Training Grounds cap the level. A drill or spar trains the style of the yard chosen: each "
                 "slime's card picks its own discipline first. The Train tab shows each style's XP toward the next level."),
            dict(name="Facilities and places", text="Every drilling yard (Blade Yard, Archery Range, Mana Pool) and every sparring arena (Sword, Archery, Spell) is its own building with its own upgrade in Town > Buildings. A yard trains two slimes at once per level; an arena holds one duel (two slimes) per level. The Party Arena, where two whole parties spar as teams, holds one team match per level and costs far more to upgrade. When a facility is full you must wait or upgrade it; each panel in the Academy lists who is in it and how long is left."),
            dict(name="Training facility", text=f"A slime card's Train tab: solo drills in the Blade Yard, Archery Range or Mana Pool raise a slime's class proficiency "
                                                f"(base +{c.PROF_DRILL:g}, less near mastery, more with the Training Grounds). Tiers unlock with the Training Grounds: "
                                                + "; ".join(f"{t[0]} (level {t[1]}, {t[2]}h, x{t[4]:g})" for t in c.DRILL_TIERS) + ". No stars are needed, so a slime that has just risen in rarity "
                                                "and is back to one star can still drill (it just cannot study new elements until it has three stars again). Mages, Medics and Necromancers are always pulled at 3 stars or more, and a rarity ascension keeps their earned elemental mastery (it simply cannot grow until the stars catch up)."),
            dict(name="Rarity shapes", text="A slime's silhouette shows its rarity inside a round ring: common is a plain dome, uncommon grows round ears (green ring), rare is a "
                                             "droplet with a pointed tip (blue ring), epic wears a crown (purple ring), legendary a golden crown and halo (glowing gold ring)."),
            dict(name="Camping and reinforcements", text="Camping in the Hollow Descent is limited per floor: about as many hours as the floor number, stretched by how well the floor is scouted (floor 3 unscouted: 3 hours). Ambushes are always possible, and become rarer while another party closes in from below. Parties standing on the same floor can fight it together as one force, as many as the floor takes: by its place in the segment, the 1st floor (1, 6, 11 ...) takes one party, the 2nd two, the 3rd three, the 4th four, and the boss floor (5, 10, 15 ...) five. Pick who joins in the Strike force list on each party's Descent card. A 5-star mage attuned to two elements can call a party from home straight to the floor for purple gel (1, plus 1 per 5 floors): that party may fight on top of the floor's limit, one extra party; it does not need to have cleared the floors above (a party arriving on its own does)."),
            dict(name="Appointments", text="Non-combat posts live in their own buildings (no wages). Training Grounds: three trainers, one per discipline (sword, archery, magic), each 2 stars or more and of a class that fights in that discipline (a swordsman cannot teach magic; a rogue has a knack for sword and archery) - they speed up proficiency and fighting-style gains for drills and sparring in their discipline (+15%, more with their level and the building), but only for pupils who know less than they do: a trainer cannot teach itself or anyone as skilled. Each lesson that helps a pupil also sharpens the trainer a very little (+0.15 proficiency, next to the 6 or so a drill gives). Library: a librarian hurries students along and gives attuned slimes mastery. Armory: a blacksmith slowly (every 4 shifts) forges gear of the best tier on sale if the materials are there. Reliquary: a relicsmith mends worn relics for free and slowly forges new relics (always common: rarity is raised at the Reliquary). Alchemy Lab: a brewer brews potions from the herbs on hand. Kitchen: a chef cooks the recipe you pick into the pantry (porridge, stew, pie, feast as the chef levels up); hungry slimes eat from it first, and the Kitchen tab shows how many are hungry. Hospital: a medic doctor heals every injured slime at home every hour; the tab counts the injured and wounded. Appoint from each building's own screen; places = building level (trainers: one each). Work runs in 3-hour shifts; a finished shift earns a small bonus. Each trade has its own level and a natural talent (+25%). A working slime is not free for parties, hunts, drills or merging until dismissed; switching is free. A chef, blacksmith, brewer or doctor with nothing to do goes foraging for a shift and can be called back at once. Workers leave when too tired."),
            dict(name="Weaknesses and resistances", text="Every monster has an element (it is weak to what beats it and resists what it beats: water > fire > wind > earth > water), and many families are weak to or resist several more. Weakness x1.5, resistance x0.7 (never beyond x0.5 / x2): " + "; ".join(f"{fam}: weak to {', '.join(w) or 'nothing'}, resists {', '.join(r) or 'nothing'}" for fam, (w, r) in sorted(bestiary.FAMILY_TRAITS.items())) + ". Compound elements count through their components. A fully scouted floor lists what its foes are weak to and resist."),
            dict(name="Elemental floors", text="Every sixth floor from floor 3 that is not a boss floor (3, 9, 21, 27, 33, 39) is an elemental floor: its ground favours one basic element - that element's spells hit 25% harder and the element that beats it 20% softer, for both sides - and the floor's own creatures are favoured in its waves. Scouting reveals the element; bring spells of it (or avoid the opposing one)."),
            dict(name="Floor modifiers", text="Many floors of the Hollow Descent (never a boss floor) lie under a modifier that changes the whole fight, using the battle's own statuses: Poison Fog (everyone starts poisoned), Darkness (everyone is harder to hit), Thin Air (everyone slower), Brittle Ground (less armor for everyone), Bloodlust (foes hit harder, the party crits more) and Sacred Spring (the party mends each round). A floor scouted to 40% reveals its modifier; the fight log always shows it."),
            dict(name="Wave simulation", text=f"Dungeons > Wave simulation: a full party at home fights 1-{c.WAVE_MAX_WAVES} waves of monsters as a drill - a long grind can last days. You set the minimum and maximum monster level (1-{c.WAVE_MAX_LEVEL}, past the slimes' own cap) and a health line: the party comes home once a member ends a wave below it (default {c.WAVE_STOP_HP}%). Nobody can die and there is no loot. The XP is fixed by the monsters and their level (deeper monsters pay more; no luck, no rarity factor) and is split between the members. It also trains class (battle) proficiency and builds teamwork (bonds). Each wave takes 2 dungeon hours, a lost wave ends the simulation, and you can take command of every turn: waves you lead yourself cost no time. A long trip lives like a farming session: it lives on its pack (see The pack), camps between waves when the party is tired or hurt, and comes home when the pack has no food left and someone is hungry."),
            dict(name="Scouting", text="Dungeons > Scouting: send one to five slimes (no party needed) to learn floors. They must reach 100% of every floor within the hour budget; leave the budget empty for the safe budget the estimate recommends. Floors they finish stay fully known even if they run out of time on the last one. The floor above the first floor scouted must be scouted already or cleared in the Descent (by anyone in the colony, not each scout), so even a level-1 slime can scout onward over known floors."),
            dict(name="Rescue parties", text="Scouts that run out of budget are no longer lost on the spot: they are stranded on the floor they reached, and the Colony shows a timer (24 hours). One to five slimes can be sent to rescue them. Floors that are already scouted are a known road: rescuers only need to have walked the unscouted floors on the way, and each scouted floor costs a quarter hour instead of an hour. The trip takes 4 hours plus the floors to cross (hours inside: the lobby clock pays a third of them), and a slime with the Tailwind passive (the wind element mastered to the top level: an ordinary mage does not hasten it) makes the way 25% shorter, up to 50% with two or more. It costs food, can be ambushed (deaths are permanent) and succeeds more often the stronger and better-informed the rescuers are. A failed attempt leaves the scouts waiting if time remains; if the deadline passes they are lost, as before. Several parties can be in the Descent, a rescue or other expeditions at the same time, each with its own timer in live mode."),
            dict(name="Retreat", text="Mid-segment there is one costed way out: a Retreat. It costs purple gel (2, plus 1 per 5 floors deep), 12 morale per slime and drains the party's stamina, and the flight can be ambushed (35% base, higher deeper, lower on well-scouted floors) - a hit can be fatal, and deaths are permanent. Floors already cleared stay cleared for each slime, but to go back down the party must enter again from a checkpoint. At a checkpoint the exit is free."),
            dict(name="Wayside stops", text="On floors 3, 8, 13, 18 ... a wayside stop waits between fights. The party can rest there once (3 hours, +50% HP, no ambush) and buy one of each supply with white gel: Healing Salve (+35% HP), Trail Ration (+5 food), Ward Charm (+15% defense next fight) and Whetstone (+15% attack next fight). Prices rise with depth."),
            dict(name="Spell mutation", text="A fused (tier 2 or 3) spell changes form as its caster's mastery of the spell's element grows. Stage 1 (✦) comes one mastery level above the level needed to cast it, stage 2 (✦✦) three levels above: tier 2 spells at mastery 4 and 6, tier 3 at 6 and 8. Each form adds effects and about 10% / 25% more power: lava burns, lightning pierces armor and stuns, ice freezes, storm strikes several times, obsidian shields the caster, and healing fusions cleanse and turn overhealing into a shield. The weakest component of a compound element sets the mastery. The Academy shows each spell's forms."),
            dict(name="Draws in sparring", text=f"A spar ends when someone yields (1 HP). Spars use the pools too, so a healer that out-heals "
                 f"the damage burns its mana and runs dry. If over {c.SPAR_STALL_ROUNDS} rounds no pool has moved by more than "
                 f"{c.SPAR_STALL_SHARE:.0%} and at that pace nobody would fall before round {c.DUEL_ROUND_CAP} (two healers, two walls), it is a draw: both get the loser's share of style XP, and a drawn "
                 f"Vice Keeper challenge leaves the post where it is. A spar that is still moving goes on to round {c.DUEL_ROUND_CAP} and is decided on points."),
            dict(name="Party sparring", text="Academy > Facilities & trainers: pick two full parties at home and they fight each other as teams (non-lethal, loser left low on health) for a flat 3 white gel and 3 hours. Every member gains fighting-style XP and class proficiency in the chosen arena, and every pair inside each party grows closer, which raises that party's synergy (shown in the result). A single duel between two slimes costs 2."),
            dict(name="Waking, training and mood", text="Waking a sleeping slime costs mood (6 morale and a flash of anger) - unless it has already slept past half its energy, then it wakes for free; a confirm warns you before you wake a tired one. Sparring, drilling or hunting with a sleeper wakes it first (and is refused if it is too tired); a slime at a job leaves the job (the current shift is lost); a slime below half health is too hurt to spar and drills for 60%. The pickers tag sleeping, working and hurt slimes. A brawl now also costs both fighters 15 morale and stirs their anger. A duel costs 2 white gel; a party-vs-party spar (two full parties fight as teams) a flat 3."),
            dict(name="Fusing purple gel", text="Gacha tab: 100 white gel fuse into 1 purple gel (one, ten, or as many as you can afford)."),
            dict(name="Total power", text="The power number on a slime's card adds what it is (class, level, rarity, stars, stage, gear, relics, potions) and what it can do: its skills (scaled by the stat they use; capstones count double, spell forms count extra), star attributes, elemental mastery, fighting styles and class proficiency - then multiplies by its current mood and morale. The card shows each part; a party's power is its members' total times its synergy. Beside every slime's figure in the Colony a three-digit tag (001 to 999, a square-root scale where 999 is a top-end slime) shows the same power at a glance."),
            dict(name="Bulk pulls", text="A pull costs 10 gel (white or purple). Pulling 10 or more at once is 10% cheaper: 90 gel for ten."),
            dict(name="Foraging and hunts", text="Hunting (Dungeons > Hunts & foraging) costs no resources, only time and a little health: slimes bring back white gel, food and essence (and rarely purple gel), now and then a herb, scrap or a common stone. There are four zones, from the one-hour Dewdrop Pond to the Crust Road. Every hunt also gives a mild amount of XP, worked out like the Gloop Pit's: the XP a level costs spread over the hunts it should take (about 20 three-hour hunts per level for a common slime, +50% more for each rarity step, shorter or longer zones pro rata), so it keeps up with level and rarity. It also sharpens the hunter's class proficiency, and a party that hunts together grows closer (bonds, so party synergy rises). With foraging on, slimes that belong to no party, hold no post and have nothing to do hunt by themselves in the best zone they can clear safely (power at least 1.5x the zone's danger), as long as they are healthy (70% HP), rested (energy 50+) and fed (35+). Appointed chefs, blacksmiths, brewers and doctors forage for a 3-hour shift when their post has nothing to do. Anyone out can be called back at once. Slimes in a party, grounded, or the Vice Keeper never forage."),
            dict(name="Rest Area", text="The Rest Area restores energy fast (14 per hour at level 1, 40 at level 5) but HP heals only at the normal sleeping rate (8% per hour). To get health back quickly build a Hospital and appoint a medic doctor."),
            dict(name="Slime colour", text="The ring around a slime always shows its rarity; the body colour is separate. By default it follows the class, but open a slime and use the colour swatch beside its name to pick any colour (the arrow resets it)."),
            dict(name="Potion slots", text="A slime can have 2 potions active at once at 1 star, up to 6 at 5 stars; wait for one to wear off before adding another."),
            dict(name="No care inside", text="You cannot feed, pet, talk to or give potions to a slime that is inside a dungeon. "
                                              "Slimes' autonomy still helps them before they leave.")]),
        dict(title="Gear and relics", icon="🛠️", blurb="Two kinds of things a slime can wear, and how to get them.", items=[
            dict(name="Gear and relics", text=f"GEAR is bought at the Armory (Town > Armory (gear)): plain pieces in three tiers for weapon, armor and charm, "
                                              f"identical copies of one name. RELICS are one-of-a-kind pieces with their own rarity, stars, level and mods, "
                                              f"found in the Wayfarer's Rift, forged by an appointed relicsmith (Reliquary), or made by merging. A slime wears one gear piece "
                                              f"and one relic in each slot (weapon, armor, charm) at the same time. Their names never overlap, so a name tells you which it is "
                                              f"(a Wooden Bow is gear; a Wayfarer's Recurve is a relic)."),
            dict(name="Getting armor", text=f"Gear armor: Leather Wrap (tier 1, 30 white gel), Gel Mail (tier 2: 120 white gel and 10 essence, needs Armory level 3) "
                                            f"and Obsidian Plate (tier 3: 400 white gel, 40 essence and 1 purple gel, needs Armory level 5). Buy it in Town > Armory (gear), or merge "
                                            f"{c.GEAR_MERGE_COUNT} identical spares of one tier into the next. Relic armor (Padded Vest, Chain Shell, Robe of Threads) drops in the "
                                            f"Rift and comes from the relicsmith's forge. Equip either from the slime's Gear tab."),
            dict(name="Upgrading a relic", text=f"Tap a relic in Town > Relics: its window shows the whole road and what is missing. "
                 f"1) LEVEL it from 1 to {c.ITEM_MAX_LEVEL} with materials of its own tier ("
                 + ", ".join(f"{r}: {m}" for r, m in c.MATERIAL_OF.items())
                 + f"; break relics down to get them). 2) At level {c.ITEM_MAX_LEVEL}, ASCEND a star (back to level 1, stronger); the Reliquary must be at least "
                 f"as high as the relic's current stars (level 2 for the third star ... level 4 for the fifth). 3) At {c.MAX_STARS} stars and level "
                 f"{c.ITEM_MAX_LEVEL}, RAISE ITS RARITY (Reliquary level 3 for uncommon, 5 for rare, 8 for epic, 10 for legendary; {c.ITEM_ASCEND_RARITY} materials of its tier, 25 of the next tier's, essence and purple gel): "
                 f"it gains a mod and keeps its stars and level, so it can climb again. 4) A legendary 5-star relic can take the soul of a legendary 5-star slime and becomes an EGO relic "
                 f"(the slime is gone); a legendary slime wearing an ego relic in all three slots grows to level {c.EGO_LEVEL_CAP}. Plain armory GEAR has no rarity: "
                 f"it climbs by merging {c.GEAR_MERGE_COUNT} identical pieces into the next tier, up to tier 5. The Armory sells tier 1 at level 1, tier 2 at 3, tier 3 at 5, tier 4 at 7 and tier 5 at 9 (buildings climb to "
                 "level 10); the Deep Hollow drops tier 4 on floors 51-75 and tier 5 below."),
            dict(name="Relic mods", text="Rarer relics carry more mods (one per rarity step, one more each time the rarity is raised): crit rate, crit damage, "
                 "elemental damage, lifesteal, evasion, guard, regeneration, magic resistance and spell power. Every class has a weapon, an armor and a charm "
                 "made for it (✓ in the equip list): a good fit raises the relic's stats."),
            dict(name="Sell back and break down", text=f"Spare GEAR can be sold back for {c.GEAR_SCRAP_REFUND:.0%} of its price (same currency) or merged "
                                                       f"{c.GEAR_MERGE_COUNT} into one of the next tier. A RELIC can be merged into another of the same slot (the target gains levels and may inherit a mod) or "
                                                       f"broken down into crafting materials (Scrap, Alloy and up): better and higher-level relics give more, a Keeper's appraiser adds to it, and it cannot be undone. "
                                                       f"Materials level your other relics. Gear is handled in Town > Armory (gear); every relic, worn or in the vault, is one tap away in Town > Relics.")]),
        dict(title="Time", icon="⏳", blurb="Two ways time can pass.", items=[
            dict(name="Turn-based", text="Time passes when you act or press the wait buttons. Every activity costs game hours."),
            dict(name="Live (wall clock)", text=f"Time passes by itself. The lobby clock runs at {c.LIVE_LOBBY_RATE:g} game hour per real hour "
                                                f"(study, hunts and brewing take real time) and never speeds up, whoever is away; the speed presets "
                                                f"multiply it. Offline progress is capped at {c.LIVE_CATCHUP_MAX_HOURS} game hours."),
            dict(name="Dungeon time", text="Time INSIDE a dungeon runs faster than in the lobby, place by place: the Hollow Descent, the Gloop Pit, "
                                           "the Wayfarer's Rift, the Starfall Quarry, Mossy Burrows, rescue missions and wave simulations "
                                           "are all x3 for now (each place has its own number, so they can be tuned one by one). Scouting budgets, "
                                           "hunting, foraging, drills, spars and posts stay on lobby time, and so do stranded scouts waiting for rescue. Anything "
                                           "measured in hours inside costs the lobby clock a third of them, rounded up and at least 1: a 3-hour "
                                           "floor takes one +1h, a 24-hour Pit session 8. The party inside lives at the dungeon's pace: per lobby "
                                           "hour it eats, tires and mends three times as much, and its members grow closer as they travel and camp "
                                           "together. The colony at home does not speed up, and the 24-hour rescue deadline counts lobby hours."),
            dict(name="Clearing a floor", text="Takes longer deeper down, shorter if the party is stronger than the floor and if it has been "
                                               f"scouted (up to {c.CLEAR_KNOWLEDGE_CUT:.0%} faster). Bigger parties are a little slower.")]),
        dict(title="Autonomy", icon="🤖", blurb="What slimes do without asking.", items=[
            dict(name="The 66% rule", text="With autonomy on, slimes may use up to 66% of a stock (potions, relics, gear, scrap) by themselves: "
                                           "tired slimes drink stamina potions, hurt ones vigor, they mend and equip gear, prepare for trips "
                                           "and brew potions the colony is short of. The rest is yours."),
            dict(name="Gear and relic upkeep", text="With autonomy on, slimes also take clearly better spare gear (15% better) for their own slots, "
                                           "level the relics they wear (one level an hour, paid with materials), and once a day merge three spare "
                                           "gear pieces of one kind into the next tier when those three are within 66% of the spares (gear in use is "
                                           "never touched). They never spend a stock below 34% of the most you have ever held of it."),
            dict(name="Training on their own", text=f"With autonomy on, an idle slime at home whose goal is to get stronger, to master its "
                 "fighting style or to learn an element goes and does it when a place is free: a drill in its own yard (the best tier the "
                 "Training Grounds allow and it can afford) or a study session in the Library. It must be rested, fed, well and not "
                 "needed by its party. Gel for this comes only from a small allowance: "
                 f"{c.AUTO_GEL_PER_HOUR} white gel per real hour by default, never more than one hour's worth saved up, so a long "
                 "absence cannot turn into a spree; other materials follow the 66% rule. A big colony can raise it (or set it to 0) "
                 "in the menu under Helpers; Town > Alchemy Lab shows what is left this hour."),
            dict(name="Asking for things", text="Slimes ask for what they want (Colony requests, or the slime's card): a rest day, a "
                 "party, to be moved away from a grudge, a post they are made for (their class, a natural knack, or a trade they have "
                 "learned: chef, trainer, blacksmith ...), and a rival may ask for a sparring match to settle things. Granting builds "
                 "trust (a granted rival spar also cools the rivalry); turning it down is remembered."),
            dict(name="Hunting together to make a friend", text=f"A slime that wants to make friends with another first asks it to go "
                 "hunting together. Whether it says yes depends on how it feels about the asker (bond, compatibility, thanks or "
                 "grudges), its nature (kind and chatty slimes say yes more, timid and grumpy ones less) and its mood. A yes becomes a "
                 "request to you: grant it and both set out at once for the richest zone they can both clear, even from different "
                 f"parties; they grow closer now (+{c.INVITE_GRANTED_BOND} bond) and again when they come home. A no hurts: the asker "
                 f"is sad and lonely for a while and the pair drifts apart (-{c.INVITE_REFUSED_BOND} bond); it waits "
                 f"{c.INVITE_AGAIN_DAYS} days before asking again."),
            dict(name="A bed before a nap", text="With auto-care on, a tired slime takes a free bed in the Rest Area before it naps where "
                 "it stands (the Rest Area restores energy much faster), and slimes already asleep at home move into a bed when one "
                 "frees up. Feeling low and sleeping it off works the same way.")]),
    ]
    return sections
