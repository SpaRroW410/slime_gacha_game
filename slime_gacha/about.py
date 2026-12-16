"""The About page: version, a summary of the game and its mechanics, and the remaining roadmap.

The roadmap list mirrors the open tasks in docs/ROADMAP.md § 2 (a test keeps the two in step)."""
from typing import Dict, List

from . import config

SUMMARY = ("Slime Gacha is an offline slime-raising game. You are the Keeper of the Last Gacha Well: pull slimes, look after "
           "their needs and feelings, grow them through levels, stars and rarities, build a colony, and send parties into "
           "dangerous dungeons - the permadeath Hollow Descent among them. It plays in a browser (on a computer "
           "or a phone) or in a terminal, with no network and no accounts; everything is saved on your own device.")

SECTIONS: List[Dict[str, object]] = [
    dict(title="The core loop", icon="🔁", items=[
        "Pull slimes at the Gacha Well (a free pull every day, or white / purple gel; ten at once is 10% cheaper).",
        "Look after them: feed, pet, let them sleep, settle quarrels. Needs, feelings and morale change how strong they are.",
        "Grow them: XP and levels, evolution stages, stars (ascension stones) and rarity (white gel, at level 100 and 5 stars).",
        "Form parties, train in the Academy, build the town, and push deeper into the dungeons for loot and permanent progress.",
    ]),
    dict(title="Slimes", icon="🫧", items=[
        "Ten classes - barbarian, mage, medic, rogue, ranger, necromancer, bard, paladin, alchemist, druid - each with its own skills, discipline and stats. "
        "Rarity (common to legendary) shows as the slime's shape and ring; its body colour is yours to choose.",
        "Needs: energy, food, safety, belonging, esteem. Neglect is lethal; contentment gives more power.",
        "Skills: class skills by level, 40 rarity skills, 10 evolution skills, 20 pure and 20 hybrid capstones, star attributes, "
        "elemental spells (fusable, and they change form as mastery grows).",
        "Total power (001-999 tag in the Colony) sums stats, skills, attributes, mastery, styles and proficiency, times mood and morale.",
        "Slimes have personalities, friendships, couples, mentors and rivals; they quarrel when they share a place, and brawls leave "
        "them grounded until mediated; most spats mend on their own. Legendary 5-star slimes come to realise they are code, and "
        "take it as their life so far allows: settled, at peace, a cog in the machine, or in despair.",
    ]),
    dict(title="Parties and battles", icon="⚔", items=[
        "Parties of up to five (you choose the size). Synergy comes from how well the members get on.",
        "Battles are turn-based with real status effects (bleed, stun, shields, marks, buffs, revive and more). Fight automatically "
        "or take command and choose every slime's action; switch between the two at any time.",
        "Elements matter: water > fire > wind > earth > water, plus family weaknesses and resistances, terrain and elemental floors.",
        "Sparring (duels, and two parties fighting as teams) builds fighting styles, class proficiency and bonds, without risk.",
    ]),
    dict(title="Dungeons", icon="🕳", items=[
        "Hollow Descent: 100 floors in order (the Hollow to floor 50, then the far harder Deep Hollow), permadeath, leave for free only after a boss floor. Scout floors for intel (and be "
        "rescued if you overrun), camp (limited by floor and scouting), meet floor modifiers and wayside stops, call reinforcements, "
        "or pay for an emergency retreat. Every slime must have cleared the floor above to enter a floor.",
        "Gloop Pit: the XP farm (a new theme every day; knock-outs cost morale, never XP).",
        "Wayfarer's Rift: relics. Starfall Quarry: ascension stones. Nobody dies in the farming dungeons, and they drop a little extra now and then.",
        "Hunts and foraging: free resource trips of one to eight hours; they also sharpen proficiency, and a party that hunts together bonds.",
    ]),
    dict(title="Academy and Town", icon="🏠", items=[
        "Academy: drills and sparring (with three trainers), the Library (study elements, learn spells, fuse them) and specializations.",
        "Buildings: Rest Area (energy), Hospital (health), Training Grounds, Library, Barracks, Armory, Alchemy Lab, Kitchen, "
        "Destruction Chamber. Their levels set how many slimes can be appointed and how well.",
        "Appointments: trainers, librarian, blacksmith (forges), brewer, chef (recipes, pantry) and doctor work three-hour shifts "
        "for a small bonus; idle ones forage and can be called back.",
        "Merge and destroy slimes (only at home), sell back and merge spare gear, merge and break down relics, fuse 100 white gel into 1 purple gel.",
    ]),
    dict(title="You, the Keeper", icon="🧑‍🌾", items=[
        "Keeper XP from tending, pulling, winning, scouting and more gives skill points for passive bonuses and active powers.",
        "A Vice Keeper can stand in for you inside groups, lead hunts and settle quarrels; party leaders give small bonuses.",
        "Commander's gifts (purple gel) are the one way to reach a party deep in the Descent.",
    ]),
    dict(title="Time and saving", icon="⏱", items=[
        "Turn mode: time passes when you say so (+1h, +4h, +1 day). Live mode: the real clock moves the colony (time inside a dungeon runs faster, place by place), "
        "with a capped catch-up for when you were away.",
        "The away bar counts down every hunt, study, drill, shift and delve. Saves live in your browser or a save file you can export; "
        "the in-game Guide has the numbers behind every mechanic.",
    ]),
]

# id, group, title, what it will do - keep in step with the open tasks in docs/ROADMAP.md § 2
ROADMAP: List[Dict[str, object]] = [
    dict(id=1, group="Milestone", title="Playtest and balance to floor 100", status="in progress",
         text="A real play-through of the whole Descent (the Hollow to 50, the Deep Hollow to 100), then fix what it finds. The harness and report exist."),
    dict(id=112, group="Web portals", title="Gentle ads: reward ads and small banners only", status="planned",
         text="Opt-in reward ads (an extra free pull, a little gel, a faster upgrade; about 5 a day) and, where a portal allows, a thin bottom banner "
              "and a top-right banner on wide screens. Never an ad that interrupts: none after a dungeon, a fight or a pull."),
    dict(id=119, group="Web portals", title="Portal builds and a fast start", status="planned",
         text="One build per portal, a loading screen with progress, the game shown before Python is ready, saves that survive, under 5 MB."),
    dict(id=120, group="Web portals", title="CrazyGames launch", status="planned",
         text="Reward ads and the two small banners through CrazyGames' own SDK; listing, age rating and their review."),
    dict(id=121, group="Web portals", title="Poki launch", status="planned",
         text="Reward ads only (Poki allows no other ads in a game); ask Poki first whether a game without ad breaks is accepted."),
    dict(id=122, group="Web portals", title="MSN Games and other portals", status="planned",
         text="Through a distributor such as Playgama (MSN and many other sites), with the same gentle-ad rules."),
    dict(id=113, group="Avatars and checks", title="SVG avatar everywhere it fits", status="planned",
         text="The layered SVG slime on the pull reveal, the Memorial and party faces, with a light version for lists."),
    dict(id=114, group="Avatars and checks", title="SVG avatar polish", status="planned",
         text="Hybrid hat features, more faces, optional motion, and a check of every hybrid and mastery mark on a real card."),
    dict(id=115, group="Avatars and checks", title="Verify the leave-party request", status="planned",
         text="A granted request to leave a party once seemed to make the slime vanish from the colony; re-check it on the current code."),
    dict(id=116, group="Avatars and checks", title="Phone checks", status="planned",
         text="Typing, scrolling, the time bar and the slime card on a real iPhone and Android phone."),
    dict(id=117, group="Avatars and checks", title="Store checklist document", status="planned",
         text="Age ratings, privacy labels, listing text, the odds screen and the TestFlight and Play test steps in one page."),
    dict(id=118, group="Avatars and checks", title="Keep the Pit relevant late", status="planned",
         text="Strong late parties clear Pit waves in about a round: scale the Pit with depth or record that it is an XP farm by design."),
    dict(id=48, group="Later: mobile apps", title="Mobile performance", status="later",
         text="Slim replies and a lazy roster are done; in-place updates and startup timed on low-end phones remain."),
    dict(id=49, group="Later: mobile apps", title="Capacitor shell", status="later",
         text="Native saves with backups, app lifecycle, store builds."),
    dict(id=50, group="Later: mobile apps", title="Store prep and compliance", status="later",
         text="Odds screen, age ratings, privacy labels, listings."),
    dict(id=51, group="Later: mobile apps", title="Monetization decision (optional)", status="later",
         text="Whether real money buys gacha currency decides how much moves to a server."),
    dict(id=52, group="Later: mobile apps", title="Beta and launch", status="later",
         text="Device testing, long sessions, crash reporting, release."),
]


# The one-line note shown once after an update (the page remembers the id it has shown). Change id and text with each release.
WHATS_NEW = dict(id="2026-12-16-cozy-look",
                 text="A new look: slimes sit in compact rows with a rarity stripe, and each screen has its own drawing behind it (the colony, the Gacha Well, the party camp, the scouts' lookout, the wave arena, and the Descent, which grows darker as your deepest floor sinks through its seven layers). Fights stay plain. Prefer the old look? Add ?look=off to the address (?look=on brings this one back). Also: troublemakers now go by the colony's 30-day average size, and a slime's card says why it is in trouble.")


def build() -> Dict[str, object]:
    return dict(version=config.VERSION, name="Slime Gacha - Pick Me Up, Little Goo!", summary=SUMMARY,
                sections=SECTIONS, roadmap=ROADMAP, save_version=config.SAVE_VERSION, whats_new=WHATS_NEW)
