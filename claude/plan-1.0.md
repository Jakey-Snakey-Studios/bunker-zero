# Bunker Zero: Plan To 1.0

Written 23 Dec 2026. Public 0.11.1, test page 0.12.0 (New Look), 0.13.0 (Giants Come Alive) in testing.

**1.0 is:** the four stages that exist (Coast, Desert, Arctic, City), each with three bosses and an ending, at a steady 100+ fps on the RTX laptop, playable start to finish with a mouse or a light gun and one trigger, with final names, final sounds and no known bugs. New stages come after 1.0.

Every step goes to `/next/` first. The public page changes only when Jacob signs off.

## Steps

| Version | What gets done | Done when |
|---|---|---|
| **0.13 Giants Come Alive** | Creature and mech motion, new attacks, giants melt when beaten | Every boss fight won by the simulated player, clips reviewed, Jacob approves |
| **0.14 Fire And Smoke** | Swap in the best of the new explosion, muzzle and smoke assets; warmer dark smoke; darker drones that read against the sky; burning oil on the sea; sound swaps | Side-by-side clips beat 0.13 on every stage with no added frame cost |
| **0.15 The Full Run** | Power-ups you shoot out of the sky (work on their own); difficulty tuned per stage; mid-stage pacing; fewer, closer drone dives; best scores on the results screen; controller rumble | Simulated weak, average and strong players finish as intended on all four stages |
| **0.16 Release Candidate** | No new features. Smoothness on a quiet laptop, load time, phone memory, touch check, credits, offline save, final names in every menu and callout | The checks below all pass |
| **1.0** | Jacob signs off, public page, new Showcase clip and art | Public page serves 1.0 |

## Checks Before 1.0
- [ ] 12 full runs (3 a stage) with no page errors, no broken positions, no stuck fights
- [ ] Frame time 10 ms or less in the heaviest fight of each stage at 1080p, and no stall over 50 ms in a 5 minute run on a quiet laptop
- [ ] Every boss attack can be read, and answered by shooting
- [ ] Menus, pause, results and stage select with mouse and controller; touch still works
- [ ] Phone memory at or under 160 MB peak
- [ ] Every borrowed asset is credited in the game
- [ ] Light-gun check once the X-Gunner arrives (does not hold up 1.0 if it is late)

## Needs Jacob
1. Yes or notes on 0.12 New Look and 0.13 bosses (one visit to the test page)
2. Names: stages, two roads, five upgrades, the tank, remaining bosses. Set: Mutant Colossus, Mega Mech Destroyer
3. Sounds: pick at `tools/audition/`
4. One play through each stage before 1.0

## Assets Wanted
- Explosion flipbooks: large, fiery, dark smoke, 8x8 or 6x6, 1K to 2K, alpha or black background
- Muzzle flashes (side and front), shockwave ring, ground dust burst, rolling smoke, water plume, embers
- Sounds: giant monster roars, pain and death; heavy mech servo, footstep, power-down; big cannon; missile salvo

## After 1.0
Zombie and monster night, Jungle Dam, Mountain Pass, Machine Core; announcer voice once real lines are found.
