# Bunker Zero Backlog

Stage: Alpha   Public version: 0.23.0   Test page: 0.22.0   Plan to finish: claude/plan-1.0.md
PC first (RTX laptop, desktop browser, mouse or light gun, no fps lock, aim 100+).

## 0.23.0 Clear View (2 Jan 2027, card 0102-4391)
- [x] Boss names and orders stay long enough to read (Jacob)
- [x] Desert Mantis windup reads: blade flat to the player, bigger, lit along the edge (Jacob)
- [x] No white screen when the tank is lost (Jacob)
- [x] Giants' heads clear of the score and the boss bar; messages low, under the fight (Jacob)
- [x] Specials no longer take a giant's arms or face off (Jacob)
- [ ] A giant that stands very close can still touch the top edge with its head for a moment
- [ ] With the real light gun: are the low messages in the way of the aim?

## 0.22.0 Broken Hands (1 Jan 2027)
- [x] Overdrive removed, its speed is the gun's own (Jacob)
- [x] Hand shots break the giants' attacks (Jacob)
- [x] Desert Mantis motion rebuilt (Jacob)
- [ ] Jacob's feel check: is breaking an attack now too easy? Limits are in `hitBoss`, src/boss.js

## Light Gun Standard (0.21.0, 1 Jan 2027)
- [x] Shared Light Gun Mode, calibration, impact, pace and near misses (Jacob, card 0101-1725)
- [ ] Try it with the real X-Gunner: calibration, kick, and how the pace feels

## 0.20.0 Fresh Graves
- [x] (LIVE 27 Dec) Rocketbox dead in Graveyard Hill, and the title tiles refitted for five stages. Seen in stills and in one full simulated run (won, three bosses, no errors). — 2026-12-27
- [ ] Frame time with a crowd of zombies on the RTX was never measured (the speed test's "crowd" part on the grave stage) — 2026-12-27
- [ ] Graveyard Hill in phone mode uses about 560 MB of graphics memory (target 160), in the live 0.19.0 too (the mem test, lite tier) — 2026-12-27

## P1 (Fix Now)
- [x] (LIVE 25 Dec) 0.19.0 Graveyard Hill, with 0.18.0 Big Entrances — 2026-12-25
- [ ] Name of the last graveyard boss (working name Bone Colossus): waits on Jacob — 2026-12-25
- [x] (LIVE in 0.15.5) 0.13.0 Giants Come Alive on the test page: waits on Jacob's sign-off — 2026-12-23
- [ ] 0.15.0 Power Crates LIVE in 0.15.5: waits on Jacob's sign-off, names included (Shield Refill, Missile Storm, Overdrive, Shockwave) — 2026-12-24
- [ ] 0.15.2 Fair Fights LIVE in 0.15.5: waits on Jacob's feel for the difficulty. Final settings, 8 simulated full runs (weak and average on all four stages): all won, shields dropped in most boss fights, hull as low as 55 — 2026-12-24
- [x] jss-fx 0.4.1 drawing budget timed at the smoke peak, 1080p: arctic 9.4 ms typical / 12.2 worst 5%, desert 7.2 / 8.0; the budget saves 0.1 to 0.2 ms — 2026-12-24
- [x] 0.16: phone memory at or under 160 MB: coast 155, city 150 (measured on 0.15.3); desert 134, arctic 147 (measured on 0.15.2) — 2026-12-24
- [x] 0.16: busiest moment (a boss just down), slowest 5% of frames under 10 ms at 1080p. 0.15.4, 100 draws, card awake and to itself: coast 6.4, city 6.3, arctic 6.2, desert 8.2. Earlier, higher numbers (10 to 39 ms) came from the card slowing itself down between spaced-out test draws, and from other tests on the card — 2026-12-24
- [ ] 0.16: 75 s of real-time play on each stage: no gap over 50 ms on coast, arctic or desert; one of 65 ms in the city 1.4 s after Play. Find it, then the 5 minute run — 2026-12-24
- [x] 0.12 to 0.15.5 are LIVE on the public page (Jacob: "push it live") — 24 Dec 2026. Still open for Jacob: power crate names, difficulty feel, giant sounds
- [x] 0.16: every model file matched to CREDITS.md; every CC BY one is credited — 24 Dec 2026. The eight that were never loaded are removed (Jacob, 24 Dec 2026; still in git history): boss_ash, boss_capital, boss_cruiser, boss_requiem, boss_resolute, fuel_drum, ufo_mothership, ufo_ring
- [x] 0.16: menus by controller and by touch at iPad mini and iPhone size, 45 checks (the pads script) — 24 Dec 2026
- [ ] Lighting upgrade: Jacob gave it to another session. Findings: claude/lighting-audit.md — 2026-12-24
- [x] (LIVE in 0.16.2, Jacob: "Make it live") menus and messages review, 24 Dec 2026. Fonts settled: Russo One and Exo 2 stay (Jacob, 24 Dec 2026)
- [x] (LIVE in 0.16.2) 0.16.1 racks at the sides and the reworked Leviathan, 24 Dec 2026
- [x] (LIVE in 0.16.2) 0.16.0 The Flak Cannon (Jacob, 24 Dec 2026: Demo Blaster's blast with more flak, no road choice, short camera zooms): waits on Jacob's feel for the gun, the difficulty and how often the camera moves
- [ ] 0.16: busiest moment at 1080p with the flak: desert 5.7 ms typical, 6.5 slowest 5%; city 6.2, 7.4. Coast, arctic and the 5-minute run stopped at the 85 C limit on a busy laptop: still to do, with loading time on the card
- [ ] 0.16.5 Steady View on the test page (camera fixes from the review notes): waits on Jacob — 2026-12-24
- [x] (LIVE, Jacob: "Push live") 0.16.4 Fight Back (exposed cores, stomps and leaps can be stopped by shooting). Still open: Jacob's feel for the last boss phase — 2026-12-24
- [x] (LIVE with 0.16.4) 0.16.3 New Lighting (shared look 0.8.0, light pools, soft beams; replaces the note about 0.7.0): waits on Jacob. The round white glows by the tank and bunkers are fixed — 2026-12-24
- [ ] Next: 0.16 Release Candidate (claude/plan-1.0.md) — 2026-12-24
- [x] (LIVE in 0.15.5) 0.14.1 Fire And Smoke on the test page: waits on Jacob's sign-off — 2026-12-23
- [ ] Unexplained: the city page crashed ("Target crashed") about 8 times in processor-only tests on 23 and 24 Dec, old and new effects alike. Not seen on the RTX. Later: 12 clean loads split evenly between the public and test versions, and 14 clean runs of the script that had crashed. Not the browser's 10 s graphics timer (tested). Watch for it — 2026-12-24
- [x] 0.14.2 City Under Siege under 10 ms typical: 9.0 ms, worst 5% 10.4 (was 9.8 / 12.8 in the same run, reflection not included). Compare only inside one run: this laptop's speed drifts by up to 40% between runs — 2026-12-24
- [x] 0.17.1 Giant Hunt, city, one busy moment at 1080p: 6.3 ms typical, 8.1 slowest 5% (limit 10), peak 76 C. 2026-12-25
- [ ] 5 minutes of city play (0.17.1, capped at 60): no errors, one 90 ms gap at 212 s. No long script task and nothing new loaded at that moment, so the cause is unknown; the plan allows no stall over 50 ms. Repeat, and record whether the player is still alive. 2026-12-25
- [ ] One 304 ms stall seen once in a city run, cause unknown — 2026-12-24
- [ ] 0.13.1 Giant Voices on the test page: seven new giant sounds; Jacob picks on tools/audition/ — 2026-12-23
- [x] 0.11.0 Giants On Foot (with 0.10 The Giant Tank) signed off by Jacob and live — 2026-12-23
- [ ] Light-gun playtest, sound check by ear and a real iPad check on 0.11.0 — 2026-12-23
- [ ] Jacob names the roads (placeholders: Supply Road, War Road), the five upgrades and the tank itself — 2026-12-23
- [x] 0.8.0 Giants And Unexploded Bombs: live with 0.9.0 — Dec 23, 2026
- [ ] Names for the eight giants: the current ones are placeholders, Jacob to pick — 2026-12-22
- [x] 0.7.0 City Under Siege: live with 0.9.0 — Dec 23, 2026
- [ ] Jacob names the city mega ships (placeholders: Night Raider, Long Lance, City Breaker) — 2026-12-22
- [x] 0.6.0 signed off by Jacob and live: Arctic Radar Station, drums, shore guns, lighting and set pass on all stages. — 2026-12-22
- [ ] Jacob names the Arctic mega ships (placeholders: Ice Raider, Night Cruiser, Black Citadel) — 2026-12-22
- [ ] Next stages may be anywhere: deserts, cities, zombie or monster night; not only shorelines (Jacob, 22 Dec 2026). Options and a full plan: claude/plan-next-stage.md, waits on Jacob's pick (24 Dec 2026)
- [x] 0.5.3 cannon ignores the mouse in menus; stutter on big saucer explosions fixed — 2026-12-22
- [x] 0.5.2 phone and iPad memory fix: works on Jacob's phone, live. Still to check on a real iPad — Dec 22, 2026
- [x] 0.4.1 signed off by Jacob and live: mega ship bosses, ending, pause menu, real debris, stutter fixes — 2026-12-21
- [x] 0.5.0 on the test page: heavier laser, rebuilt specials, sharper picture, saucer stage, stage select — 2026-12-21
- [x] 0.5.1: 60 fps lock removed, play identical at any frame rate — 2026-12-21
- [x] Jacob signed off (as 0.5.2) and it is live — 2026-12-21
- [ ] Jacob names the stages (placeholders: Coastline Fort, Desert Base) and the saucer mega ships (Dome Ship, Ring Station, Mothership) — 2026-12-21
- [x] Showcase clip re-recorded with both stages and a mega ship in each — 2026-12-22
- [ ] Jacob names the three mega ships (placeholders: Mega Carrier, Dreadnought, Mothership) — 2026-12-21
- [ ] Jacob's verdict on 0.3.0: shields, blaster and flak, big booms, pacing, sounds — 2026-12-21, QA
- [ ] Jacob auditions the sound picks at tools/audition/ (25 slots, 3 candidates each) — 2026-12-21
- [x] 0.3.0: Void Ace shields, blaster and flak, studio-strength booms, hit flash and jolt, lock-on rings, attack tokens, sound pass — 2026-12-21
- [x] One trigger only, laser modes removed, timed auto specials (0.2.0) — 2026-12-21
- [x] Enemies closer and bigger on screen, like arcade light-gun games (0.2.0) — 2026-12-21
- [x] Speed pass from the shooter optimisation sessions (0.2.0) — 2026-12-21
- [x] GitHub repo and Pages live (0.1.0) — 2026-12-20

## P2 (Jacob Asked)
- [x] 0.9.0 UI and menu design pass on the test page — Dec 23, 2026
- [x] Jacob signed off 0.9.0 and it went live — Dec 23, 2026
- [ ] Stages stand alone (Jacob, 21 Dec): zombie and monster night (Major Invasion and Mixamo zombies are in the library) is the suggested next one; Arctic Radar Station after it — 2026-12-21
- [ ] Levels around the world, not only shorelines: Desert Refinery, Arctic Radar Station, Megacity Rooftop, Jungle Dam, Mountain Pass, Machine Core — 2026-12-20
- [ ] More bosses after the mega ships (0.4.0): Leviathan carrier (sea) and Titan walker, with weak points you shoot off — 2026-12-20
- [ ] Power-ups you shoot out of the sky that apply on their own, never through a button: Prism (split shot), Overcharge, Ricochet, Supernova — 2026-12-20

## P3 (Polish And Ideas)
- [ ] Drones: darker gunmetal machine-army finish (they read white against the sunset)
- [ ] Machine troopers: a dedicated rigged infantry model (Raider is shared with Mech Storm)
- [ ] Missile skiffs and fuel barges on the water (chain-reaction bombs)
- [ ] Burning oil on the sea after crashes
- [ ] Turret model: re-texture the railgun in the Bunker Zero palette and remove its side decal text
- [x] Showcase gallery entry: card, art, preview clip, offline save (21 Dec 2026)
- [ ] Controller: on-screen hint and rumble
- [ ] Announcer voice for callouts: the library has no matching lines (Sci-Fi Voices packs hold only generic phrases); find or record real voice lines
- [ ] Difficulty check with a real light gun: the demo pilot never lets anything wind up, while an idle player lasts about 100 s
- [ ] Dark smoke still reads olive against the yellow sky in places; warm it further
- [ ] Drones: p50 screen share is still small (they spend most of their flight far out); consider fewer, closer dive waves
