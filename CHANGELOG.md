# Bunker Zero Changelog

## 0.2.0 One Trigger (21 Dec 2026)
- One trigger, nothing else: a single pulse laser. No laser modes, no wheel, no number keys, no right click and no charging.
- Specials fire themselves, in order: Sky Sweep (twin roof emitters rake every flier on screen), Lance Volley (six piercing lances at the heaviest machines) and Beach Strike (a line of orbital strikes up the beach). Each charges in about 15 seconds, faster with kills, and gives a one-second "Incoming" warning. The HUD shows which special is next and its charge. Overdrive stays automatic.
- Closer, bigger enemies, like an arcade light-gun game. Troopers hop up onto the ledge right in front of the bunker and take up about half the screen height. Walkers wade in close and stand about 40% of the screen height. Drone flocks and gunships come in nearer. The view is narrowed to 50 degrees.
- Close enemies blink a red eye before they shoot.
- Runs much faster:
  - Drones draw as one instanced batch, and draw calls fell from about 1,640 to about 170.
  - The planar-reflection sea is replaced with a cheap sky-reflecting sea.
  - Shadows update every other frame, and the far cliffs no longer cast them.
  - A fixed 60 fps clock.
  - Textures are uploaded during loading.
  - Measured on the RTX laptop at 1080p: about 6 ms a frame with 45 enemies.
- A Lite tier for integrated GPUs, picked automatically (pixel ratio 1, smaller shadows and effects, no MSAA). Force it with `?tier=full` or `?tier=lite`.

## 0.1.0 Coastline Fort (Style Frame, 20 Dec 2026)
- First look: a concrete bunker on a sea cliff at sunset. You look out over a beach lined with steel hedgehogs, with scanned headlands on both sides.
- A single-barrel laser turret aimed like a light gun: the crosshair goes where you point, the barrel swings to follow, and the view slides when you push to the screen edge (180 degrees).
- Three lasers: Pulse (rapid bolts), Sweep (a beam you drag) and Lance (hold to charge, then a shot that goes through everything in its path). Switch with right click, the wheel or 1 2 3.
- Overdrive: firing fills the meter, then a white-hot laser for 7 seconds. There's no overheating.
- The machine army: drone flocks, gunships that hover and strafe, dropships that land troopers on the sand, and walkers that wade out of the surf.
- Nonstop waves that thicken over time. Chain reactions spread between machines. Combo multiplier up to x10, slow motion on triple kills, and callouts.
- You lose only when the bunker's health runs out. It repairs slowly when you're not taking hits.
