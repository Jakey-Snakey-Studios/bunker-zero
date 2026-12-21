# Bunker Zero 0.2.0 Plan: Faster, Simpler Weapon

Written 21 Dec 2026. Nothing in it has been built yet: Jacob reviews the plan first.

## What Jacob Asked
- The laser types were confusing. Drop the switching and turn them into timed special attacks that thin the screen.
- It runs poorly. Bring in the speed-ups from the other shooter sessions.

## Measured Today (Headless Edge, RTX 4060, 1920x1080)
- 1,642 draw calls and 1.5 million triangles per frame, with only 14 enemies on screen. That is about 6.2 ms of GPU time.
- **Drones are the biggest cost.** Each drone is 32 separate meshes, so a full flock of 55 adds about 1,760 draws. Every one of them is drawn three times: in the main view, the sea reflection and the shadow map.
- **The sea reflection draws the whole scene a second time.** It costs about 27% of the frame.
- The scanned cliffs carry 406,000 triangles, also drawn three times.
- The game logic is cheap: 0.4 ms per frame.

## Part A: Speed (Techniques Proven In Hollis Street, Steel Badge, Major Invasion And Mech Storm)
1. **Drones as one instanced batch.** Merge each drone's 32 parts into a single mesh (or one per material), then draw the whole flock in one call. That's the same trick as the Major Invasion horde. Off-screen drones are skipped, and falling drones stay in the batch.
2. **Gunship and dropship merged.** Cut them from 9 or 10 parts down to 2 or 3 each.
3. **Cheaper sea.** Replace the mirror reflection with one that samples the sunset sky, plus a sun glitter. It should look the same from the bunker and stop the scene being drawn twice.
4. **Shadows.** Redraw the shadow map every other frame (Hollis Street). Far headlands and rocks stop casting, and the shadow box tightens to the beach.
5. **Lighter cliffs.** The far headlands come down to about 8,000 triangles each. Haze takes over at the far plane, so nothing past it is drawn.
6. **Graphics tiers** (Mech Storm). Full on NVIDIA and AMD. Lite on Intel: no sea reflection, 1024 shadows, about 40% fewer particles and a lower resolution. `?tier=full|lite` forces one.
7. **Even 60 fps clock** (Steel Badge). Use fixed 60 fps time slots, so 144 and 165 Hz screens still pace evenly and slow motion stays smooth.
8. **No mid-fight hitches.** Upload every texture and shader behind the loading screen, and spawn one of each enemy and effect first. Keep allocations out of the frame loop.
9. **Benchmark.** Add a `tools/qa/bench.mjs`, modelled on Hollis Street's pcbench. It runs a packed wave (60 drones, 3 gunships, 2 dropships, 2 walkers) and reports fps, p50/p95, draw calls and triangles.
   - **Pass on the RTX:** p95 under 16.7 ms and fewer than 250 draw calls.
   - **Lite tier:** a check on the Intel chip.

## Part B: One Laser And Timed Specials
- **One trigger.** Hold left click (or the light-gun trigger) for rapid laser fire. The mode buttons, mouse wheel and 1 2 3 keys are removed.
- **Specials charge on a timer.** About every 15 seconds, sped up by kills. A ring beside the score shows the charge and names the next special.
- **They come in a fixed order,** so you always know what's next. The HUD names the next one:
  1. **Sky Sweep.** A beam sweeps across the whole sky from left to right and wipes out the drone flocks.
  2. **Lance Volley.** Five piercing lances lock on to the biggest threats (walkers, gunships, dropships) and fire one after another.
  3. **Beach Strike.** An orbital beam walks down the beach from one end to the other and clears the troopers.
- **Each one hits big:** a slow-motion beat, screen shake, chain explosions and a callout. They help you thin a packed screen fast.
- **Overdrive stays as it is.** Firing fills it, and it kicks in on its own, with no button.
- **One trigger only (Jacob, 21 Dec 2026).** Like every studio light-gun game, the trigger is the only control. A special fires by itself the moment it charges, aimed at where it helps most. You can't trigger one by hand, so there's no button to learn. A short "Sky Sweep Incoming" style callout comes 1 second before it lands.

## Part D: Targets Closer, Like Arcade Light-Gun Games
Source: the gun-range session's comparison (21 Dec 2026). Enemies take up 20-45% of the screen height in Time Crisis, House of the Dead and Virtua Cop, and up to 50-80% when they rush you. **Bunker Zero is at 11-15% and never comes closer**, because every enemy stops at about the same range.
- **Targets:** typical enemies 25-35% of screen height, and each wave gets moments at 50% or more.
- **Troopers.** They land closer, at 18-22 m (about 25%), and charge to the cliff foot. Some **climb the cliff and pop up at the parapet** right in front of the slit (50% or more, a must-shoot moment like House of the Dead).
- **Walkers.** They wade in to 25-30 m (about 30%) and fill the beach centre.
- **Gunships.** They hover at 45-70 m instead of 115-170 m (about 25-35%), and make strafing runs past the bunker.
- **Drones.** Flocks still arrive from far off for the spectacle, but they **dive at the slit** to 8-12 m (about 40%) before pulling away. Those are the close kills.
- **Dropships** land on the beach about 30 m out (about 30%).
- **Camera:** field of view 58 to about 50 degrees, which makes everything about 1.2x larger. The edge slide keeps the full 180-degree arc.
- **Checking it:** a bench mode prints each enemy's screen share. Pass is a typical of 20-35%, a closest of 50% or more, and every type checked.
- **Fairness (Dead Man's Hand rule):** close enemies flash or blink before they shoot, so there are no cheap hits up close.

## Part C: Check And Ship As 0.2.0
- Bench pass on the RTX (the targets above) and a Lite check.
- Headless play-through: specials fire, charges refill, no console errors.
- Before-and-after screenshots so you can see the sea looks the same.
- Update CHANGELOG and BACKLOG, then push and send the live link.

## Order
Part A first (speed), with the bench, then Part B (one trigger and specials), then Part D (closer targets), then Part C. One session, one push.
