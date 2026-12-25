# App store checklist (iOS App Store and Google Play)

One page to work through before the first TestFlight and Play internal-test builds (roadmap task 50). It describes the game as it is today (version 1.001): no account, no real-money purchases, no ads in the app builds, saves kept on the device. **If any of that changes, redo the marked answers.** Store rules change often: check each item against the store's current help pages when you do it.

Legend: ☐ to do · ⚠ needs a decision by Mukul first

## 1. Decisions that change the answers below

- ⚠ **Real money (task 51).** Today gel is earned in play only. If gel or pulls are ever sold, the paid pulls become *loot boxes*: odds must be shown before purchase (Apple 3.1.1, Google Play payments policy), paid loot boxes are banned in Belgium, and the age rating questions change.
- ⚠ **Ads in the app builds.** The web portals get opt-in reward ads (task 112). If the store builds use an ad SDK, the privacy answers in section 3 change: the SDK collects device identifiers, and iOS needs the App Tracking Transparency prompt if it tracks.
- ⚠ **Target age.** Recommended: **not aimed at children** (13+ on Google's Target audience page). The themes in section 2, and any future ads or purchases, make the Families / Kids rules a poor fit.

## 2. Age rating questionnaires

Apple asks its own questions in App Store Connect; Google uses the IARC questionnaire in Play Console. Suggested answers from what the game shows:

| Topic | What is in the game | Suggested answer |
|---|---|---|
| Violence | turn-based fights between cartoon slimes and monsters; no blood or gore | cartoon / fantasy violence, infrequent/mild |
| Death | slimes can die for good (Memorial Pond, graveyard); "Merge & destroy" consumes a slime | covered by the cartoon-violence answer; say "characters can die" where a free-text field allows |
| Mature or upsetting themes | slimes can fall into despair: withdrawal, grief, self-neglect (stops eating), asking to leave the colony | mature/suggestive themes, infrequent/mild (Apple); answer "yes" to upsetting themes where IARC asks |
| Gambling | gacha pulls paid with in-game gel only; no real money; odds are shown | simulated gambling: **none** while no money is involved ⚠ (if task 51 says yes, answer again) |
| User interaction | none: no chat, no accounts, no sharing between players | no |
| Location, contacts, camera | not used | no |
| Purchases | none | no in-app purchases |

## 3. Privacy (Apple privacy labels, Google Data safety form)

- **Data collected:** none. There is no account, no analytics and no crash reporting. The colony is saved only on the device (browser storage today, native storage after task 49), and Export / Import makes a file only when the player asks.
- **Network:** the web build downloads the Python runtime (Pyodide) from cdn.jsdelivr.net, which sees the player's IP address like any web request. ☐ Bundle the runtime inside the app builds (task 49) so the apps make no network requests; otherwise mention the CDN in the privacy policy.
- **Apple label:** "Data Not Collected" (holds only while there is no ad, analytics or crash SDK).
- **Google Data safety:** no data collected or shared; players delete their data by deleting the app (or start over with Retire colony).
- ☐ **Privacy policy URL** (both stores require one even when nothing is collected): a short page saying the above. It can live on GitHub Pages next to the game.
- ☐ **Export compliance (Apple):** the app uses no encryption of its own → `ITSAppUsesNonExemptEncryption = NO` in Info.plist.

## 4. The odds screen

- ✅ The Gacha tab shows the exact odds per rarity for white / free pulls and purple pulls, and the star chances within each rarity, using the same numbers the roll uses (`GachaSystem.odds()`; Lucky Charm and Fortune's Favor included).
- ☐ Before submitting, take one screenshot of the open odds table to keep with the submission notes (reviewers sometimes ask).
- ⚠ With real money (task 51), the odds must also be reachable from the purchase screen itself.

## 5. Listing text and art

- ☐ **Name:** "Slime Gacha" (App Store limit 30 characters; Play 30). Subtitle (Apple, 30) or short description (Play, 80), for example: *Pull slimes, raise a colony, dare the Descent.*
- ☐ **Description:** start from the About page summary; say plainly that slimes can die and that there are no purchases or ads (if still true).
- ☐ **Category:** Games › Simulation (or Role Playing). **Keywords** (Apple, 100 characters): slime, gacha, colony, idle, dungeon, cozy, roguelike, pets.
- ☐ **Icon:** 1024×1024 for Apple (no transparency), 512×512 for Play. `tools/build_web.py` already draws the 192 and 512 px web icons; make a 1024 px version from the same drawing.
- ☐ **Screenshots** (in the Cozy look, light mode, a colony with some history): Apple needs the 6.9-inch iPhone size (1320×2868) and, if the app runs on iPad, the 13-inch iPad size; Play needs at least 2 phone screenshots and a 1024×500 feature graphic. Good scenes: the colony rows, a pull reveal, a manual fight, the Descent layers, the Town.
- ☐ **Support URL / contact email** for both stores.

## 6. TestFlight (iOS)

1. ☐ Apple Developer Program membership (paid yearly).
2. ☐ In App Store Connect, create the app record with its bundle ID (the one set in the Capacitor project, task 49).
3. ☐ Archive the build in Xcode and upload it (Organizer › Distribute App › App Store Connect).
4. ☐ Answer export compliance (section 3), then add **internal testers** (people on the developer team, up to 100); internal builds need no review.
5. ☐ For outside testers: an external group, test notes, and a short Beta App Review.

## 7. Google Play internal testing

1. ☐ Google Play developer account (one-time fee). A new *personal* account must run a closed test with at least 12 testers for 14 days before it can publish to production; check the current numbers.
2. ☐ Create the app in Play Console; turn on Play App Signing.
3. ☐ Build a signed Android App Bundle (`.aab`) from the Capacitor project and upload it to the **Internal testing** track (up to 100 testers by email list).
4. ☐ Fill in the App content pages before the first release: privacy policy, ads ("no ads"), content rating (section 2), target audience (section 1), Data safety (section 3).
5. ☐ Share the opt-in link with the testers.

## 8. Before each store submission

- ☐ The full test suite passes (`python3 -m pytest -q`).
- ☐ A new game, a pull, a fight and a save / reload work on one real iPhone and one real Android phone (task 116).
- ☐ The version shown on the About page matches the store build number.
