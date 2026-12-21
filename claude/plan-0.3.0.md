# Bunker Zero 0.3.0 Plan: Shields, Blasters, Big Booms, Pacing, Sound

Jacob, 21 Dec 2026, after playing 0.2.0:
- "shields from void ace, our bunker is nigh invincible"
- "the lasers were bouncing off of things? ... it didn't look right. Lasers should be more flak like, blaster like"
- "larger booms"
- "enemies should be entering range at a good pace; large enough to shoot, but with enough time to kill before they attack you"
- "I didn't get a special attack off before I died"
- "sounds need upgrades"

## What we measured first (0.2.0, nobody firing, headless)

| Time | Bunker health | What was happening |
|---|---|---|
| 6 s | 99 | Drones are already in range and shooting. They start 200 m out and fly at 36 m/s. |
| 18 s | 68 | |
| 30 s | 0 | Dead. On screen: 25 drones, 8 troopers, 2 dropships, 1 gunship and 1 walker. |

- Damage arrives from about 6 s, while the first special needs about 10 s to charge.
- A player who is still learning can die before ever seeing one.
- So 0.2.0 is far too lethal: enemies close in faster than they can be read and killed, and the bunker has a single health pool.

## 1. Shields, Taken From Void Ace (The Bunker Is Nigh Invincible)

Void Ace's system (`void-ace/src/c_ships.js:405`, `g_play.js:11-13`, `d_fx.js:184-230`):
- Two layers: the shield soaks every hit first, then the hull takes damage.
- Shield hits show a blue hex-cell barrier that ripples out from the impact point and play the shield sound.
- Hull hits get the armour clang (Jacob's 13 Dec pick) and a red flash.
- The shield starts refilling 2.4 s after the last hit, at 29% of its maximum per second.
- The hull repairs slowly, at 11% per second, after 6 s without a hit.

For Bunker Zero:
- **Shield** across the firing slit, using the hex-barrier shader from Void Ace's `d_fx.js`, sized as a curved panel in front of the bunker.
  - Every enemy bolt hits it visibly, so you see your defence working.
  - When it's down, the cells flicker amber and broken, with a "Shields Down" callout and an alarm.
- **Hull**: hits only land once the shield is down. The bunker is lost only when the hull is gone.
- **Tuning target: nigh invincible.**
  - A player who fires steadily should essentially never lose the shield in the first 2 minutes.
  - An idle player should last about 90 s.
  - Deaths should only come late, when you get overwhelmed. That keeps the action nonstop, per your "easy in the heat" ruling.
- **HUD**: a cyan Shield bar over the existing Hull cells, matching Void Ace.

## 2. Blaster And Flak Shots (Fixes The "Bouncing")

Why it looked like bouncing:
- Every shot drew a solid line from the muzzle to the hit point.
- On impact it threw sparks that flew off at random angles.
- Together that read as ricochets.

The new shot:
- **Blaster bolts:** short, bright, thick streaks with a hot head that you can see travel down range. They're fast: a bolt reaches 200 m in about 0.15 s.
- **Hits are decided the moment you pull the trigger**, so a light gun stays fair and never needs leading. The bolt is only the visual, and the hit plays when it arrives.
- **Flak burst on impact:** a small orange-cyan burst with a ring.
  - It has a 3 m splash, so each shot thins drone swarms.
  - No sparks fly off at angles.
  - A miss into the sand kicks up a dirt burst. A miss into the sea throws a water spout.
- **Overdrive:** a twin-bolt spread with bigger flak.
- Still one trigger. Keep the studio's no-slow-glowing-projectiles rule: the bolts are fast streaks, not floating orbs.

## 3. Larger Booms

- **Kill explosions** get about 1.6–2× larger. Each adds a fireball, a shockwave ring, a flash light, debris chunks with smoke trails, and a delayed secondary blast.
- **Drones** burst in a puff of fire and parts instead of a small pop.
- **Gunships, dropships and walkers** get:
  - a three-stage death with staggered blasts;
  - a big final fireball and a screen-wide light flash;
  - a short hit-stop and a camera kick;
  - a crash explosion where they hit the beach or the sea.
- **Chain reactions** visibly jump between machines.
- **Budget:** explosions come from fixed-size pools, with smaller pools on Lite. Re-bench and hold about 6 ms on the RTX.

## 4. Pacing: Readable Approach, Time To Kill, Then The Attack

Rules for every enemy kind:
- **Enter at a size you can shoot.** Enemies spawn where they already fill about 6–10% of the screen height, not as specks.
  - Drones: about 110 m out.
  - Gunships and dropships come in from their flanks at a similar range.
- **A grace window before attacking.** No enemy fires until it has been on screen for a set time.
  - Drones: at least 3 s. Troopers: 3 s. Walkers: 4 s.
  - Every attack is telegraphed: the red-eye blink, now on every enemy kind.
- **Attack tokens, as in arcade light-gun games.** Only a few enemies may shoot at once.
  - The cap starts at 2 and grows to about 6 by minute three.
  - The screen can stay full of targets without the damage piling up unfairly.
- **Waves in beats:** groups of 4–8 arrive together, with a short lull after each group is cleared. This replaces a constant drip.
- **Specials:** the first one is guaranteed by about 8 s ("Sky Sweep Incoming"), so new players see one early.

**Pass check**, by a new bench measure:
- the time from an enemy reaching 5% of screen height to its first shot is at least 3 s for every kind;
- the scripted bot, firing with human-like reaction time and accuracy, survives 3 minutes;
- an idle run lasts about 90 s.

## 5. Sound Upgrade (Audio Department)

Sources:
- the Game Assets library: Sci-Fi (Rescopic Sci-Fi Energy Weapons, BluezoneCorp Sci Fi Weapon, Unreal SFX Battle Droid, DavidDumais Robotic Creatures);
- Impacts and Destruction (DavidDumais Explosion Pack, Pole Position Warfare 2, Modern Cinematic Impact, Bass Drops);
- Void Ace's picks: the shield sound, and the v126 armour clang for hull hits.

All recorded, nothing synthesised.

| Slot | Today | Upgrade |
|---|---|---|
| Blaster shot | one thin laser zap | a punchy blaster with a low-end thump, 3–4 variants plus pitch spread so rapid fire doesn't machine-gun one sample |
| Flak burst on hit | none | a short crackling burst, its volume set by distance |
| Kill explosions | boom1–3 and bigboom | layered close, mid and far booms (distance delay already in), plus debris rattle and a sub-bass drop on big kills |
| Shield hit and shield down | none | the Void Ace shield sound; a shield-down alarm and power-down; a recharge hum |
| Hull hit | metal hits | the Void Ace armour clang plus concrete debris |
| Specials | reused sounds | each special gets its own signature: Sky Sweep is a rising beam hum and crackle; Lance Volley is a heavy rail crack; Beach Strike is an incoming whistle, then an orbital slam |
| Enemies | droid gun and flyby | drone whine and flybys, gunship rotor and engine drone, walker servo footsteps, trooper landing thuds, dropship thrusters |
| Callouts | text only | a voiced announcer from the Sci-Fi Voices packs ("Shields Down", "Sky Sweep Incoming", "Walker Down") |

Process, following the studio manual:
1. I shortlist 2–3 candidates per slot.
2. I build a small static audition page you can play in the Browser pane or on your phone.
3. You pick.
4. I wire in your picks.

The rest of the build doesn't wait on the audition: I'll use my best pick in each slot and swap in your choices after.

## 6. Align With Our Light-Gun Games (Dead Aim, Steel Badge, Dead Man's Hand, Gun Range, Erebus)

Jacob, 21 Dec: "how about explosions and graphics? Do they need adjustments to align with the rest of our lightgun games?"

Bunker Zero's effects engine is already the studio's shared one (the same flipbooks and particle pools as Dead Aim and Steel Badge). The gaps are in how hard it hits:

- **Boom strength.** Today: shake 0.22×size, and hit-stop only on very big blasts. The studio standard is shake about 0.55×size with a 0.07 s hit-stop (Dead Aim `explosion()`, Dead Man's Hand dynamite). Port Dead Aim 0.5.0 "Big Booms" (`dead-aim-pc/src/fx.js:237-251`):
  - a white-hot core flash;
  - a ground shockwave ring and a dust ring;
  - falling embers;
  - a second pop 0.42 s later;
  - a warm screen flash.

  This merges with section 3.
- **Every hit must register on the enemy.** Studio standard (Dead Aim 0.8.0, Steel Badge 0.3.0, Dead Man's Hand's Virtua Cop timings):
  - the enemy flashes white for 2–3 frames;
  - its body jolts or staggers;
  - a hot starburst and spray fan pop at the impact point;
  - a 0.035 s hit-stop on kills.

  Today Bunker Zero only glows at the hit point. Its kills have no hit-stop except walkers.
- **Attack telegraphs.** The studio uses a closing lock-on ring (0.7–1.6 s) around any enemy about to shoot. Only enemies that are on screen with a clear line can shoot, and at most 2 wind up at once early in a run. Add the ring on top of the red-eye blink. This merges with the attack tokens and grace window in section 4.
- **Look stack.**
  - Add the studio's soft CSS vignette.
  - Raise the bloom threshold to about 1.0 so only lasers, fire and the sun glow. Dead Man's Hand found that low-threshold bloom greys the whole frame, which also explains the milky haze we saw in the 0.2.0 shots.
  - **Keep Neutral tone mapping.** The studio uses AgX (Dead Aim, Steel Badge) or ACES (Dead Man's Hand), but on this sunset sky both turned it green in 0.1.0. Bunker Zero keeps its exception (an existing ruling in the notes).
- **Player shot.** The studio pattern is hitscan with a short tracer and a small muzzle flash (about 1 m). The blaster bolts in section 2 follow that. Shrink our oversized muzzle flash: Dead Aim's "doesn't look right" lesson came from a flash that covered a quarter of the screen.
- **Crosshair.** Steel Badge made its crosshair 25% bigger at 1080p. Match that.

## Order Of Work

1. **Shields and pacing** (sections 1 and 4). These fix "I died before seeing a special", so they come first.
2. **Blaster and flak shots** (section 2).
3. **Bigger booms, hit reactions and the look-stack alignment** (sections 3 and 6), then a re-bench of speed.
4. **Sound** (section 5): send the audition page, then wire in the picks.
5. Bench, survival and pacing checks, a visual review, then ship 0.3.0 and send the live link.

## Still To Decide (Jacob)

- **Shield feel:** a visible hex barrier across the slit (Void Ace style, my recommendation), or just a HUD bar with a screen-edge glow.
- **Announcer voice** on the callouts: yes or no.
