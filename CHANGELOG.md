# Bunker Zero Changelog

## 0.23.0 Clear View (live 2 Jan 2027; Jacob passed on the review of the 0.22.1 frames, card 0102-4391)
- **Giants are framed.** Their heads stood at the very top of the screen behind the score and the health bar. While a giant is up the view tips back and opens from 50 to 56 degrees (`frameBoss` in `src/main.js`); it follows only when the head has really moved. The boss bar sits at the top edge with the score beside it, and the finisher camera aims by where the head is (`SHOTS.guns`, `src/tank.js`).
- **Messages stay below the fight.** With a boss on screen they all show low, "Main Gun Ready" too, which stays until you shoot and goes the moment you do.
- **A boss's name can be read.** It holds the screen for 2.3 seconds. "Chain Reaction" used to replace it within one. What comes meanwhile waits its turn, warnings first, and is dropped when it is old.
- **The Desert Mantis shows its scythe** (`src/mantis.js`). The blade pointed at the tank, so its edge was all you saw. Now it stands flat against the sky: up, a slow sway, a hard cock back, then the whip. It is a little larger and lights up from root to tip. It lands flat to the eye as well, and the folded scythes hang open.
- **The tank's specials leave hands and faces to you** (`hitBoss`, `src/boss.js`). They still hurt them, down to a quarter, but never take one off or stop a blow. In 0.22.1, with nobody shooting, they took off both arms and the face in 4 fights of 4; now none.
- **No white screen when the tank is lost.** That was a full fireball a few metres from the lens. The last blow bursts where it landed, small, and the picture goes dark.
- `src/mantis.js` was missing from the import map, so a returning player could have been given the old one. Added.
- **Checked:** 213 of 213 hand attacks break with a 0.7 s reaction, all five stages; the Mantis at 10 to 360 fps; whole simulated runs; all ten giants in pictures, and the Mantis in real time; a phone both ways up and an iPad. **Not checked:** the real light gun, sound by ear, frame rate.

## 0.22.1 Every Edge (live 1 Jan 2027, small fix)
Jacob, 1 Jan 2027: yes to the Gun Range 0.12.4 edge fix in every light gun game.
- **The crosshair reaches every edge of the screen** with a calibrated gun, for the gun and the mouse. The saved calibration used to keep both off the strip at the edge (`lib/jss-lightgun.js`, from the Showcase repo's `studio/`).
- Nothing else changed. **Checked** with a simulated gun on every menu button. **Not checked:** on the real light gun.

## 0.22.0 Broken Hands (live 1 Jan 2027; Jacob: "get rid of overdrive and make the guns default speed the overdrive speed, adjust damage slightly to compensate. I couldnt disrupt any of the humaoid attacked by shooting the hand, it was always blocked. The animations for the giant insect guy are not good and need a look")
- **No more Overdrive.** The cannon always fires at its speed, ten shells a second. A shell does 2.2 where it did 3, so a minute of fire is worth what it was with Overdrive counted in. The meter, the screen tint and the yellow power crate are gone; the other crates stay. Shake and view kick per shell are lower, because there are twice as many.
- **Shooting the hand stops the attack.** Two faults. The giant's own arm and body took more than half the shells aimed at a swinging hand: a part that is attacking now takes the hit through its own body, over a wider mark (1.8 times). And the break needed about 1.5 s of hits, longer than was left after a human reaction: a hand now takes about 0.6 s of fire, and it counts until the blow lands and while a hand is still reaching for you. Before a leap both hands glow, and both count. The stomp and the tail sweep break sooner too.
- **The Desert Mantis moves like a mantis** (`src/mantis.js`, new). Before, only its spine, arms and legs moved, from one twisted frame of the model's crawl. Now every part does: it rocks to judge the distance, its head snaps and tilts, its scythes wait folded, its wings flick and spread, its jaws and small arms fidget and its abdomen trails. A blow is a slow coil, then a whip, and the blade sticks in the ground. In the grab its face stays in view. New recoil, kneel and death.
- A Silencer medal for stopping attacks is easier to reach now; its targets were not changed.
- **Checked:** every hand attack of every giant on all five stages, with a shaky simulated aim and a 0.7 s reaction: 214 of 214 broken (before, almost none outside the grabs). In the real page on Desert Base: 6 of 6 on the Mantis, 6 of 6 on the Titan, no errors. The Mantis at 10 to 360 fps: feet stay planted. Two full simulated runs on Desert Base finished, bosses lasting 30 to 64 s. New tools in `tools/qa/node/` need no browser.
- **Not checked:** the real light gun, the sound of the faster gun by ear, and frame rate on the graphics card.

## 0.21.6 Several Games Open (live 1 Jan 2027, small fix)
- **With several games open, the gun's kick works in the one you are playing** (`lib/gunlink.js` 1.2, from the Showcase repo's `studio/`). Only one page can hold the gun's port, and the first one opened kept it until its tab was closed. Now the page in front asks for it, a page not in use lets it go, and it comes back when you return.
- On Jacob's word, 1 Jan 2027: "Publish it". A tab that still runs an older version keeps the gun until it is reloaded.
- **Checked** with a simulated gun: `studio/qa/guntabs.mjs` there, and two tabs of Dead Man's Hand in Edge. **Not checked:** the real gun.

## 0.21.5 Bottom Buttons (live 1 Jan 2027, small fix; Jacob: "the bottom buttons on all the games are unselectable by the gun")
- **The bottom buttons can be shot in Light Gun Mode.** A gun that reads a little low, or whose reading stops at the screen's edge, lands below the last row, and that shot was thrown away. In menus it now presses the nearest button above it (`lib/jss-lightgun.js`).
- While playing, a shot off the screen counts as before.
- **Checked** with a simulated gun that reads 8% low. **Not checked:** on a real light gun. An uncalibrated gun can still press a button one row down, so calibrate in Light Gun Set-Up.

## 0.21.4 Button Corners (live 1 Jan 2027, small fix; Jacob: "just go live so I can test live")
- **Shots at the corners of the slanted buttons count.** With the mode on, a pull just beside the slant pressed nothing.
- Simulated gun on every Settings button, corners and middle, at 1280x600: 23 of 35 pulls did nothing in 0.21.3, none in 0.21.4.
- **Phones:** Back stands beside the Settings heading, and the line under the title is no longer covered.
- 0.21.3, tested after its release: 330 pulls with a simulated gun, and no neighbour lit up (8 in 78 before). **Not tested yet:** the other menus and window sizes on 0.21.4, and a real light gun.

## 0.21.3 Menu Fit (live 1 Jan 2027, small fix; Jacob: "push all live for testing")
- **The lit button is the one the shot presses.** With a saved calibration the browser's own hover lit a neighbour of the button under the crosshair.
- **Low windows:** the line under the title no longer hides behind the stage cards, and Settings uses two columns, so Back stays on the screen.
- Nothing else changed. Checked at 1280x600: the page loads, Settings opens, and the aimed button lights with a simulated, calibrated gun. **Not tested yet:** every button and window size, plain mouse hover against the old build, and a real light gun.

## 0.21.2 Gun Kick (live 1 Jan 2027, Jacob: Claude Desk card 0101-0a2b)
- **Gun Kick row in Settings** (Connect, On or Off, and Try It for the cannon and Overdrive). It was only inside Light Gun Set-Up before. Shared code: `lib/jss-lightgun.js` v1.1.
- Kicks, as in 0.21.0: one thump a shell, in Overdrive too.
- Tested with a simulated X-Gunner. **Not checked:** the real gun.

## 0.21.1 Gun Connection (live 1 Jan 2027, small fix)
- **Connecting an X-Gunner works** (`lib/jss-lightgun.js` 1.0.1 and `lib/gunlink.js` 1.1, from the Showcase repo's `studio/`). A press on Gun Kick also asked for full screen, which used up the browser's permission, so its list of ports was refused and nothing was said. Now it connects, and the set-up panel says what is wrong when it can't.
- Nothing else changed. **Not checked:** on the real gun.

## 0.21.0 Light Gun Standard (live 1 Jan 2027, Jacob: Claude Desk card 0101-1725)
- **One Light Gun Mode**, the same in all seven shooters (`lib/jss-lightgun.js`, rules in the Showcase repo's `studio/LIGHTGUN.md`): no pointer, one crosshair from the title screen on, full screen with Esc kept for the game, a thin white border, no gun in hand, big buttons that forgive a near miss.
- **Calibration:** five marks in Settings, Light Gun Set-Up. One correction for every shooter on the site.
- **Pace:** five shells a second (was 3.3), ten in Overdrive (was 5.3). Each shell carries less, so the strength per second is about the same; a small raider still drops with one shell. Kick, shake and bursts are smaller to match.
- **Near misses** go to the nearest enemy that the ground does not hide.
- **Impact:** Dead Man's Hand's star where a shell hits something.
- A pull after a pause used to fire two shells at once. Fixed.
- **X-Gunner kick** (`lib/gunlink.js`, from Gun Range 0.11.0): connect once in Light Gun Set-Up.
- **Not checked:** on a real light gun, and no sound was listened to.

## 0.20.1 (29 Dec 2026, live) Steady Turret
- **Much less screen shake** (Jacob, on his phone, 29 Dec: "a little too much screenshake"). Hits move the view about a third as far, and stacked blasts stop at a ceiling a quarter of the old one. Controller rumble is unchanged.
- Jacob, same day: the game "worked flawlessly" on his phone. It is in the iOS Games group of the Showcase. Live on his word the same day ("Go live on all").

## 0.20.0 (27 Dec 2026, live) Fresh Graves
- **The dead of Graveyard Hill** are the Microsoft Rocketbox people made for Hollis Street (Jacob, 27 Dec: use them in the other games that have people): guard, chef, local, nurse, builder, trucker, paramedic, and a firefighter who is also the giant stone thrower. They replace three Meshy bodies.
- **Moves:** each has their own idle, walk, run, attack and fall (`tools/dead_clips.mjs` cuts them from Hollis Street's pack). The run now plays at each body's own stride, so feet keep up with the ground.
- **Grave soil** in patches over dulled clothes, thickest at the feet (drawn by the shader, no extra pictures).
- **Hit areas** are measured from the bodies running and clawing, not from their rest pose.
- **Phones and Low Graphics** get three lighter bodies.
- **Title screen:** the five stage tiles share one row (two over three on an upright screen), and any stage added later fits by itself. Checked at ten screen sizes by `tools/qa/tiles.mjs`.
- **Graveyard Hill tile** has a new picture with the new dead (`tools/qa/gravepic.mjs`).
- Live on Jacob's word, 27 Dec 2026 ("looks great, adjust the menu tiles now that there are 5 zones and go live").

## 0.19.0 (25 Dec 2026, live) Graveyard Hill
- **New stage: Graveyard Hill**, under a full moon. Three hills, each darker than the last, with tombstones, a ruined cottage, bare trees and recorded voices for the dead. The music is shared with the city for now.
- **The dead** climb out of their graves, run at the tank and jump onto the bow, at most two at a time. On the last hill they come from both sides.
- **Giant spiders** go for the lanterns. **The big ones** pull up tombstones and throw them; shoot the stone out of the air.
- **Lanterns** flare when shot and burn everything close by. The dead put them out; shoot a dark one to light it again. Every lantern still lit at the end is worth points, and winning lights the road up the hill.
- **Bosses:** an Ice Raider ship, the Horned Demon at a run, and a skeleton giant that climbs out of the hill (working name: Bone Colossus). What is left of the horde is thrown aside when a giant arrives.
- **Every stage:** a giant that climbs out of the ground always gets its opening shot. Before, a crowd or another camera shot just before it could take that away.
- **Twin cannons** sit on the main gun's mount, one either side, and always point where it points (Jacob). They used to turn on their own mount in front of it, and one barrel could swing across the middle of the view.
- **Twin Lasers** go where you aim and cut everything on that line, on the ground as well as in the air. Held on a boss they bite twice. They used to sweep the sky by themselves.
- **Boarders** are thrown off the bow when the cannons rise, and nobody jumps up while they are out. The dead lean into their leap: upright, they seemed to float.

## 0.18.0 (25 Dec 2026, live) Big Entrances
- **Twin main cannons** are shorter and fatter, sit lower and rise from under the view. Barrels and beams now line up in the finisher: the guns used to point at where the target had been.
- **Monsters** climb out of the ground (Mutant Colossus, Horned Demon) or the sea (Leviathan): a fist breaks through and slams down on the edge, then the other, they haul the head and shoulders out, drag the body clear, push up onto their feet and roar. Real crawl and stand-up clips, with the hands held to where they land, and a longer camera shot. The Four-Armed Titan runs in from far out.
- **Robots** fall from the sky on rocket fire and land with a shockwave that rolls over the field and rocks the tank. The shockwave does no damage.
- **Ships** carry up to ten small turrets that spray wild, weak fire, faster as the ship is hurt. Shoot them off for points. Their hits never hold the shield down.
- **Open cores and hearts** no longer fire a beam from nowhere. A ship's hull is torn open and burns, and missiles leave through the hole and the wrecked cannon mounts; robots empty their shoulder missiles; monsters rip up the ground and throw it. All of it can be shot down, and hurting the core as it glows up still stops the attack.
- **Titan Run:** time medal targets moved to fit the longer entrances (coast 2:08, desert 2:00, arctic 2:10, city 2:15). A charged special waits until a monster or robot has finished arriving.

## 0.17.3 (25 Dec 2026, live) Clearer Message
- **Dropship message:** shooting down a dropship, carrier or lander before its troops get off now says "No Survivors". It used to say "All Aboard", which made no sense (Jacob). Also on the 0.18.0 test page.

## 0.17.2 (25 Dec 2026, live) Titan Run
- **Titan Run** is the name of the three-boss mode (Jacob). It was Giant Hunt while it was being built. Times and medals carry over.

## 0.17.1 (25 Dec 2026, live) Signals
- **Radar dishes** in the desert and the arctic swing round to face a giant as it walks in, and go back to their sweep when it falls.
- **Coastline Fort:** a shore gun you save keeps a lamp lit. When you win, every gun still standing flashes its lamp and fires one over the water, left to right.
- **Dust and spray** are thin smoke that fades out at the ground. They used to draw as flat pale patches with hard edges.
- **Gravity Mortar:** losing while its black star is open no longer leaves a black ball in the sky.
- **Dropped:** the far lamp and red lights on the horizon. Tried larger, closer and off center on every stage: they look like the warning lights already on bombs and masts, and vanish in the city.
- **Desert Mantis:** the sand beats red over the spot where it is about to break out.
- **Giant Hunt:** breaking a part while it winds up now counts as an attack stopped, and the message in the fight says the target is met. The medal itself still needs the win.

## 0.17.0 (25 Dec 2026, live with 0.17.1) Giant Hunt (Working Name)
- **Giant Hunt (working name):** a second button under each stage. Its three bosses back to back on one hull. The shield refills only between fights.
- **Choose your upgrade:** after a boss, two crates come down with their names on them. Shoot one and the other flies off.
- **Three medals a stage:** Fast (beat the time), Unbroken (hull never touched), Silencer (stop 15 to 18 boss attacks by shooting, by stage). Best times are kept apart from the high scores.

## 0.16.6 (24 Dec 2026, live with 0.17.1) Softer Crate Glow
- **Supply crates** glow softly in their color. On a dark sky the glow used to show as a flat disc with a hard edge.

## 0.16.5 (24 Dec 2026, live with 0.17.1) Steady View
- **Your gun stays yours in a fight:** when a walker arrives, the lens leans in for a second with the gun live. Before, the camera took over and the gun went quiet.
- **Giants are caught as they arrive:** the shot follows the mantis bursting out of the ground, or a giant's last steps, from the ground up to the face. Before, it started after they were already standing.
- **The view comes back where you left it** after every camera moment, and nothing new is aimed at you until a second later.
- **When a giant grabs the tank,** the view leans about half as much, so its hand is easier to hit.
- **Troopers clawing at the hull out of your sight** do a quarter of the harm, and after six seconds the tank shocks them off. In a boss fight you look up, and they could wear the hull down below your view for ten seconds.
- **Winning a stage** ends on a slow look back over the tank and the ground you held. Pull the trigger to go straight to the score.

## 0.16.4 (24 Dec 2026) Fight Back
- **Every boss attack can be stopped by shooting:** keep hitting an exposed core or heart and its beam breaks, as an arm or cannon already did. Before, nothing interrupted it on any of the 12 bosses.
- **Stomps** break after four straight hits. Before, it took more than the gun can do in time. **Leaps** need four hits, not five.
- **City:** the blocks behind the tank and the rubble heaps are prepared while loading, not during play.

## 0.16.3 (24 Dec 2026, live with 0.16.4) New Lighting
- **Light on the ground:** lamps now light the sand, snow or road under them. Before, a bright disc was laid on top.
- **Beams and glare:** lamp cones and searchlights have soft sides and drifting dust, and lamps have a star-shaped glare.
- **A new glow** from the shared look engine (0.8.0). `?light=0` shows the old lamps.
- **Tank and bunker lamps** glow with a small bright middle and a soft fade. Before, they were flat round discs.
- Made by the lighting session (its own page: /bunker-zero/light/).

## Controller Feel — 2026-12-24 (test page only, /next/)
Jacob, 24 Dec: "Remap the controls and optimise. Trigger shoot, bumpers do whatever." The right trigger already shoots here, so this is feel only.
- The crosshair moves evenly in every direction, with finer control on small stick moves.

## 0.16.2 (24 Dec 2026) Menus And Messages
- **Loading screens:** each stage shows its last giant over its own battlefield, the stage name, a tip and a bar. The bar counts files and sounds that have really arrived, then graphics programs the card has finished, then the first draws. It never runs backwards or waits at 100%.
- **Warnings look like warnings:** a dark strip with hazard stripes, a red Warning tag, two blinks and an alarm. Orders such as Mark Targets get a cyan frame. A warning holds the screen for almost a second before praise can replace it. New: Hull Critical, under a quarter hull.
- **Menus:** screens fade and slide. The D-pad moves between buttons and A presses the lit one, B also closes the pause menu, and going back returns to the button you came from.
- **Wording:** monsters say Heart in every message where machines say Core, the results button says which stage is next, supply crates have their own icon, and American spelling and full stops throughout.
- Tools: `tools/qa/screens.mjs` (a picture of every screen, and text that is cut off), `loadbar.mjs` (is the bar true), `loadart.mjs` (loading pictures), `fonts.mjs` (font choices side by side).

## 0.16.1 (24 Dec 2026) The Leviathan Reworked
- **Missile racks out at the sides:** they now rise further back, at the edges of the picture on any screen shape. The middle of the view stays clear.
- **Leviathan's feet:** it was standing on its heels with its toes in the air. Its soles now lie flat, a foot that is down stays put, and it picks up its feet to shift, turn or step sideways.
- **New attacks:** an overhead smash that takes turns with the claw slash, and a tail sweep. The tail lights up, the giant spins and flings four boulders (six when furious). Every boulder can be shot, and enough damage while it coils breaks the sweep.
- **Fire breath:** light climbs from its tail to its neck while it rears up, then it lunges and its head follows the beam.
- **The tail** trails behind every turn of the body.
- Its death and the tank's finisher keep the same motion and timing.

## 0.16.0 (24 Dec 2026) The Flak Cannon
- **New main gun:** the laser is now a flak cannon, from Demo Blaster's blast. Hold the trigger for a heavy shell about three times a second. It goes off as a fireball with smaller charges popping round it, black smoke and hot splinters, and a column of earth on the ground. A shell that just misses a flyer still goes off beside it.
- **Every road is War Road:** no more signs or choice. All stages use its rules from the first second: more machines, harder hits, double score. Pressure and damage are set above the old War Road, because the flak clears crowds faster. The Supply Road's extra supply drop is gone.
- **Camera moments:** zooms of 1.5 to 1.9 seconds from your own seat at the start of a run, on each boss, on the first walker of a sector and on a landmark in each new area. At least 14 seconds apart, nothing can hurt you during one, and a fresh trigger pull skips it. Settings has a switch.
- Simulated full runs: average and weak players win on every stage tried; the weak one drops to 15 hull on the desert.
- Tool: `tools/qa/gunlook.mjs` (pictures of the gun and every camera moment).

## 0.15.6 (24 Dec 2026) Loading Fix
- **Fixed: the public page could not load 0.15.5** ("Couldn't Load"). Publishing kept the test page's folder paths for the shared look and effects files. The publish step now corrects them and refuses to publish a broken import, and tests serve the game from its own folder, as the live site does.

## 0.15.5 (24 Dec 2026) Faster Loading
- Loading takes less than half as long: coast 17 to 8 s, desert 18 to 8, arctic 20 to 9, city 25 to 11 (measured on the RTX laptop, files already downloaded). The game used to prepare every shader one after another with the page frozen; now the browser builds them side by side. `?slowload` brings the old way back for comparison.
- Tools: `tools/qa/loadprof.mjs` and `tools/qa/startup.mjs`.

## 0.15.4 (24 Dec 2026, test page) Lighter Still
- The city and the arctic are drawn at exactly 1080p instead of 8% larger and shrunk to fit.
- The 105 small rocks round the unexploded bombs use a quarter of the triangles, on every stage (`tools/rock_far.mjs`). No visible change in before and after pictures. Slowest 5% of frames just after a boss goes down: coast 6.4 ms, city 6.3, arctic 6.2, desert 8.2 (target 10).
- Shared effects 0.4.2: small blasts no longer throw off loose balls of fire.
- **Tests:** the shared graphics card lock, the 85 C stop and the time limit now live inside the browser launch (`tools/qa/card.mjs`), so no test can run without them. Before this, a stopped test could leave its browser running unwatched, and other games' tests could not see our lock.

## 0.15.3 (24 Dec 2026, test page) Lighter Everywhere
- For the busiest moments: the glow starts from a half-size picture, and every stage is drawn slightly smaller before it is fitted to the screen. Same look in before and after pictures of the arctic and city.
- Phones: city peak graphics memory 163 to 150 MB, coast 160 to 155 (limit 160).
- Shared look 0.6.3: no more long sideways dashes on flat painted panels.

## 0.15.2 (24 Dec 2026, test page) Fair Fights
- **Fixed: one boss attack could end a run from full health.** An unbroken grab cost 254 to 323 points of about 317. A burst of hits now does less the longer it goes on: the same grab costs 117, a little under a full shield.
- The shield waits 4 s and refills more slowly, so repeated mistakes add up.
- Shared effects 0.4.1. Tools: `tools/qa/bosshits.mjs` (what each boss attack costs), `tools/qa/fxpeak.mjs`.

## 0.15.1 (24 Dec 2026, test page) A Real Fight
- **Harder:** the shield waits 3.2 s before it refills and fills about half as fast; hits are stronger, set per stage (`hard` in `stage.js`), and rise more from area to area. Beating a boss repairs 30 hull, not 45.
- **Drone dives matter:** one drone dives at a time, straight at you with a light growing on it. Shoot it or it rams the tank. Before, dives did no damage.
- **Best Scores:** the results screen lists your five best runs on the stage.
- **Controller rumble** follows blasts and hits, only on a controller you have used in the last 20 s.
- Shared effects 0.4.0: in a pile-up the faintest smoke fades first, so the heaviest frames have less to draw.
- Tool: `tools/qa/fullrun.mjs` plays whole runs as a weak, average or strong player.

## 0.15.0 (24 Dec 2026, test page) Power Crates
- **Power-ups you shoot out of the sky.** Four a sector on coloured parachutes. They work the moment they are hit: Shield Refill (blue), Missile Storm (orange), Overdrive (yellow) and Shockwave (purple, clears drones, troopers and rockets).
- A low shield brings the blue one first, and a boss fight sends one blue crate if your shield runs out.
- Lasting tank upgrades now come on a green parachute.
- Tool: `tools/qa/power.mjs` checks every power on a stage.

## 0.14.2 (24 Dec 2026, test page) Lighter City
- City Under Siege: the wet street's reflection is retaken 25 times a second instead of every second frame, a full retake is spread over six steps, and the picture is drawn slightly smaller before it is fitted to the screen. Picture size alone, old against new in one run: 9.8 to 9.0 ms typical, 12.8 to 10.4 ms worst 5%. The reflection costs 3.1 ms a retake and now happens about half as often at 50 fps, a quarter at 100.
- Shared effects 0.2.0: the same pictures drawn with less empty area, and smoke right in front of the view thins out.
- Tools: `tools/qa/parts.mjs` (what each part of a stage costs), `tools/qa/fxcost.mjs`, `tools/qa/abcity.mjs`.

## 0.14.1 (23 Dec 2026, test page) Cleaner Ground
- Fixed a red glow that stayed on the ground after a big blast: the last shockwave rings were never wiped.
- Daytime smoke is a more neutral grey. Phones get the burning oil flames too (jss-fx 0.1.2).

## 0.14.0 (23 Dec 2026, test page) Fire And Smoke
- **New explosions:** fireballs that roll, break up and turn into dark, warm smoke, with dust along the ground. They use the shared studio effects (`lib/jss-fx.js`, pictures in `assets/fxs/`). Smoke clears quickly so the next target is never hidden.
- **Burning oil:** wrecks that go into the sea keep burning on the water.
- **Real gun flame** from the giants' cannons and rockets and the robot tanks.
- **Darker drones on the coast**, so they stand out against the sunset.
- `?fx=0` shows the old effects for comparing.

## 0.13.1 (23 Dec 2026, test page) Giant Voices
- **Monsters have their own voice:** a roar, a cry when hurt and a long dying cry, from recorded animals and voices.
- **Machines sound like machines:** heavy metal footsteps, joint motors and a power-down as they die.
- **A new ground impact** when a beaten giant lands.
- Three choices for each of the seven sounds are at the top of the audition page, `tools/audition/`. Cut by `tools/cut_giant_sounds.py`.

## 0.13.0 (23 Dec 2026, test page) Giants Come Alive
From Jacob: the boss animations didn't make sense.
- **Monsters play real creature animation** (Mixamo Creature pack): walk, run, roar, claw smash, leap, two hit reactions and a death fall. Their steps carry the body, so feet don't slide. Used by the Mutant Colossus (was Flesh Giant), Horned Demon, Leviathan and Four-Armed Titan.
- **Machines move like machines:** joints run at one motor speed and stop hard, the waist turns as a turret, feet lift, travel and stamp as separate moves, legs sit on springs. Used by the Mega Mech Destroyer (was War Colossus), Frost Android and Iron Colossus.
- **New machine attacks:** arm cannons with recoil, a shoulder missile salvo you can shoot down, and a stomp you can break. The Destroyer's arms are cannons, so it fires point-blank instead of grabbing.
- **Grabs:** giants hunch right down over the tank with the face in view.
- **Beaten giants melt into the ground** instead of vanishing in a blast.
- Tools: `tools/bake_clips.mjs` bakes the clips into `assets/anim/creature.json` (108 KB).

## 0.12.1 (23 Dec 2026, test page) Cleaner Sand
- Shared look engine 0.6.2: sand, soil, cloth and rubber no longer pick up chips of bare metal.

## 0.12.0 (23 Dec 2026, test page) New Look
First game on the shared studio look engine (`lib/jss-look.js`, master copy in the Showcase repo's `studio/` folder).
- Contact shadows where things touch, worn metal with dust and chipped paint, uneven shine, light sharpening and film grain.
- The fill light is 40% weaker, so the sun shapes things. Each stage keeps its own colors.
- Add `?look=0` to the test page address for the old look.
- Cost in heavy fights on the RTX 4060: about 0.3 to 0.8 ms a frame, with 14% fewer pixels drawn.

## 0.11.1 (23 Dec 2026, live 23 Dec 2026) Loading Fix
- **Fixed:** one file that failed to download left the game on "Loading" for good. It now asks for the file again up to three times, then starts over once by itself, then says what went wrong with a Try Again button.
- A browser with 3D graphics turned off says so.

## 0.11.0 (23 Dec 2026, live 23 Dec 2026) Giants On Foot
From Jacob's notes on Review 1.
- **Giants walk.** All seven giants stand on the ground with their whole body in view. They walk in from the distance, shift about between attacks, crouch to slam a fist and stride up to grab the tank. Each foot stays planted until it steps. Beaten, they drop to their knees and fall on their face.
- **The Desert Mantis burrows.** A ridge of broken ground races in, then it bursts out and stands up.
- **Missile racks rebuilt.** Open steel racks with 12 real rockets a side (18 with the upgrade). The rocket that leaves is the one you saw, and the loader pushes in the next.
- **Twin Lasers** fire from the two great barrels, which sweep across the sky side by side.
- **Weapons stay hidden** inside the hull until they fire, one kind at a time. Side Guns come up for a burst, then go back down.
- **Wrecks break up in the air** before they could fall through the player's view.
- **Finisher camera** follows the shot to the giant, and the barrels slide back inside so nothing covers its fall.
- **Fixed:** slabs of a fallen mega ship lay on the road and filled the screen with bare polygons as the tank drove up. They now settle into the ground as it moves off, and big pieces burst before they get close.
- **Fixed:** soldiers could stand under the bow, out of sight, and keep firing. The tracks crush them. Only one can board at a time in a boss fight, and a giant's grab clears the deck.
- Giants stand out from the haze and skyline.

## 0.10.1 (23 Dec 2026, live 23 Dec 2026) Fixes From The First Review
- **Fixed:** a machine that climbed aboard after a sidestep could turn invisible, take no damage and tear at the hull until the run was lost.
- **Fixed:** soldiers beside the road slid out of view as the tank rolled and kept shooting. They now keep pace in view, and walk back in before firing.
- **Full barrage lands on an army.** A new wave is waiting at the next area and the missiles come down on it.
- **Finisher.** The camera goes over the missile racks instead of through them, the blast clears the deck, and no special fires over the shot.
- Bombs under the bow make a smaller, quicker fireball, so they no longer cover the screen.
- `tools/qa/bursts.mjs` records Visual Editor clips from real simulated runs.

## 0.10.0 (23 Dec 2026, live 23 Dec 2026) The Giant Tank
The bunker is gone. You ride a giant tank, and the world rolls past it on all four stages. The live game is unchanged.
- **Rolling world.** The tank pushes forward during each wave, then drives to the next area after each boss. It crushes wrecks, barriers and bombs in its way.
- **Pick your road.** After a boss, shoot one of two signs: the safe one or the one with twice the score and twice the fight. Placeholder names: Supply Road, War Road.
- **Weapons rise out of the hull.** Twin laser turrets, side railguns, a gravity mortar and missile racks unfold, aim, fire and fold away. They still fire themselves: one trigger.
- **Full-stage missile barrage.** On every drive the camera turns back to the racks as 60 missiles go up, then watches them land across the whole field.
- **Main Gun finisher.** A boss at its last health is marked. The camera moves to the great barrel for the last shot.
- **New threats.** Machines drop onto the deck and tear at the hull. Giants grab the tank: shoot the glowing hand. Roadblocks and supply drops along the road.
- **Upgrades you can see:** Side Guns and Missile Racks are bolted onto the hull; Split Shot, Overcharge and Reinforced Armor.
- **Sound.** Tank engine and tracks, howitzer, missile launch, crushing metal, hatches.
- **Fixed:** an orange ring left over from loading no longer flashes at the start of a run.
- New checks: `tools/qa/roll.mjs` (stills of every tank moment), `tools/qa/speed.mjs` (frame cost of the heaviest moments).

## 0.9.0 (23 Dec 2026) New Menus And HUD
Design pass on every screen. 0.7.0, 0.8.0 and 0.9.0 went live together on 23 Dec 2026. Every file now carries its version (four were missing), so a returning player never mixes old code with a new page.
- **Title.** The four stages sit across the foot of the screen with new pictures, each with your best score. The lit one starts at once.
- **HUD.** Shield, Hull, Next Special and Overdrive are labelled, and everything scales with the screen.
- **No red vignette** when the bunker is hit: dark smoke at the edge of the screen instead.
- **Results.** Score first, then a short ledger, then Play Again, the next stage and Main Menu.
- Music, Sound and Light Gun Border moved into Settings. The credits wall moved off the title.
- How To Play, Settings, What's New and Credits each have their own screen, over the title and over the pause screen.
- Arrow keys, Enter and Esc work in every menu (`jss-menu.js`).
- A controller presses menu buttons with A or RT under the crosshair; B goes back.
- `tools/qa/menu.mjs` follows the new title.

## 0.8.0 (22 Dec 2026) Giants And Unexploded Bombs
- **Eight giants.** On every stage the second and third bosses are now monsters or androids that climb up behind the horizon and fill it: Iron Colossus and Leviathan (coast), Desert Mantis and Four-Armed Titan (desert), Horned Demon and Frost Android (arctic), Flesh Giant and War Colossus (city). All names are placeholders. The first boss on each stage is still a mega ship.
- **How they fight.** A glowing hand lifts and slams, and the shock runs up the field at your shield. The face charges a heavy beam. Shoot what glows to break the attack, then destroy both hands and the face to expose the heart. At half health they get faster.
- **Posed live, no clips.** Hands stay planted while the body leans over them and the head follows the bunker.
- **Giant unexploded bombs** replace the red barrels: nose down in the ground, a red blink on the tail, a much bigger blast. New ones whistle down and fail to go off.
- Tests wait while Jacob is playing on the same graphics card (`tools/qa/cool.sh`).

## 0.7.0 (22 Dec 2026) City Under Siege
- **New stage: City Under Siege.** A burning downtown at night in the rain. The bunker is built into a wall across a wide avenue: lit skyline, brick blocks, shops, wrecked cars, fires and tall smoke. No shoreline.
- **A robot army.** Walking robot troops, giant war robots that drop from orbit, tanks that roll up the avenue, stealth gunships, red attack craft and three new mega ships (placeholder names Night Raider, Long Lance, City Breaker).
- **Four towers to defend.** Landers burn them from the roof down. Shoot the lander to save the tower. A lost tower comes down in its own dust and crushes the machines around it.
- **Wet streets that mirror the city.** The camera never leaves the bunker, so one mirrored picture taken at load is an exact reflection and costs almost nothing per frame. It is taken again when a tower falls.
- **Wreckage on every stage.** Smooth hulls (worst on the flying saucers) used to break into big plain polygons. Plates now have thickness, tear along ragged edges, crumple, and carry soot, rust and bare metal. Ice, road and dome rubble is scanned rock and broken concrete.
- **Less graphics memory.** Concrete pictures are loaded once and shared instead of once per wall block.
- New checks: `tools/qa/cool.sh` (one graphics test at a time, on a cool card), `tools/qa/tower.mjs`, `tools/qa/debris.mjs`.

## 0.6.0 (22 Dec 2026) Arctic Radar Station, And A Pass On Every Stage
- **New stage: Arctic Radar Station.** Snowfield, mountains, aurora, falling snow with gusts, four radar domes. Its own army: sentinel drones, fan-rotor gunships, landers, two new mechs that break up through the snow, three new mega ships (placeholder names Ice Raider, Night Cruiser, Black Citadel) and its own music.
- **Radar domes.** Landers burn them after dropping troops. Shoot the lander to save the dome. Standing radars charge your specials faster, lost ones slow them.
- **Coastline Fort: shore guns.** Four guns fire at fliers beside you and soften them up. Landers try to burn those too.
- **Fuel drums on every stage.** A short burst sets off a stack, hurts everything near it and can set off the next stack. New drums drop in after 26 s.
- **Lighting.** Floodlight masts with pools of light, searchlights that follow fliers, darker bunker walls with a warm lamp, contact shadows under buildings.
- **Land under every building.** Desert Base no longer fades into a teal sheet that read as water: red plain, rocks, mesas and stars. The slope and the plain now match.
- Sharper rock on the ledge in front of the cannon; radar dishes turn.
- New check: `tools/qa/mech.mjs` (drums, side goals, shore guns).

## 0.5.3 (22 Dec 2026) Menu And Big Blasts
- **Menu.** The cannon no longer follows the mouse on the title, pause and results screens. The crosshair is only a pointer there; the title demo keeps aiming the cannon by itself.
- **Smoother big blasts.** The ground shockwave is now prepared during loading (the first big crash stalled on it). Freeze frames are gone, and so is the short slow motion on saucers, dropships and walkers: both looked like stutter. Mega ships keep their slow-motion ending, which now eases back to full speed.
- New checks: `tools/qa/boom.mjs` times every frame around the big deaths; `tools/qa/menu.mjs` checks the cannon ignores the mouse in menus.

## 0.5.2 (22 Dec 2026) Phone And iPad
- **Why.** Dead Man's Hand ran on the phone and the other shooters closed. It was the only one that shrank its pictures for phones; iOS closes a page that uses too much graphics memory.
- **How.** `next/src/lowmem.js` shrinks each picture as it is decoded, on phones and tablets only: models 256 px on phones and 384 px on iPads, the held gun and tiles 512, signs and sprite sheets 1024, skies 2048. `?tier=phone` or `?tier=touch` tests it on a PC.
- **Measured** (simulated iPhone 844x390 and iPad mini 1133x744, headless Chrome), peak graphics memory: phone 556 to 182 MB, iPad 231 MB; Desert Base 173 and 261 MB.
- **PC unchanged.** Same picture sizes and graphics memory as before at 1920x1080. Windows is always treated as a PC, touchscreen or not.
- Live from 0.4.1: brings 0.5.0 (Desert Base, stage select, new laser and specials) and 0.5.1 with it. Every module now carries the version, so a cached old file never mixes with a new one.
- Played on Jacob's phone and promoted live, Dec 22, 2026. Not yet checked on a real iPad.

## 0.5.1 (21 Dec 2026, test page)
- **No more 60 fps lock.** The game runs at the screen's own refresh rate. Speed, fire rate and damage are the same at 60, 144 and 240 fps.
- Shake, smoke, fire and glows no longer depend on the frame rate.
- Automatic resolution now aims for 100 fps (or the screen's rate if lower), and undoes a drop that brings no extra speed.

## 0.5.0 (21 Dec 2026, test page)
- **New stage: Desert Base** (placeholder name). Night in the desert, flying saucers with neon beams, grey aliens, a giant grey, and three saucer mega ships. Carriers beam up cows: shoot the carrier down to save them; each cow left at the end pays a bonus.
- **Stage select** on the title screen, a Next Stage button on the results, and a best score per stage.
- **The laser is a real beam:** thick white core, coiling energy, swells as you hold, bends behind a fast sweep, burns a molten line and throws lightning to nearby targets.
- **Specials rebuilt:** Sky Sweep hunts with two crossing beams, Lance Volley fires six lances with lightning, the strike walks a pillar of light across the field and rakes a mega ship, and the new Gravity Well drags enemies together and crushes them. The game picks the one that suits the screen.
- **Sharper picture:** resolution drops no longer stick, never go below 80%, the sea no longer sparkles into grain, and the sunset sky is a cleaner image.
- **No more freeze on the first hit of a run** (150-200 ms) or at the start (100 ms): the on-screen bars are now painted once, during loading.
- Mega ship beams use the same heavy beam. Tiny glints no longer bloom into square blocks.

## 0.4.1 (21 Dec 2026)
- Loads in about half the time (6 s instead of 12 s): the loading screen always sat through an 8-second safety wait.
- The on-screen displays are prepared during loading, so the start of a run no longer hitches repeatedly.

## 0.4.0 (21 Dec 2026)
- **Mega ships close every sector.** Three sectors, three giant ships. Each has four big cannons that charge, then fire a heavy red beam across the beach or up onto the shield. Shoot a charging cannon to break its beam; shoot all four off to expose the core. A dead ship burns, drops and breaks into real pieces of its hull.
- **The run has an end.** About 7 minutes: beat the third ship and the coast is secured, with score, kills, accuracy and time.
- **Pause menu.** Esc, P, Start or the corner button: Resume, Restart, Music, Sound, Main Menu. Also pauses when the window loses focus.
- **Mechs up close now fight.** They never fired because the game checked whether their feet were in view. They now sidestep and fire bursts about a second after landing.
- **Carriers take every hit.** Only 45% of the dropship's visible body used to count; now all of it does (gunship and walker too).
- **Giant walker toned down:** less health and damage, slower fire.
- **Impacts instead of white flashes:** sparks, scorch marks that glow and cool, then smoke and fire on badly hurt machines.
- **Real debris:** wrecks break into charred pieces of the actual machine, not red cubes.
- **Stutter fixed:** effects were being prepared the first time they appeared (up to 1.3 s of freeze); now that happens during loading. Slow motion is rare instead of three quarters of the fight.
- Gold sky without the lemon-green streaks, surf along the waterline, rock detail on the near cliff.

## 0.3.3 (21 Dec 2026)
- Gunships, dropships and walkers no longer turn into a solid white blob under steady fire: the hit flash is a quick glint, so you can still see the machine.

## 0.3.2 (21 Dec 2026)
- Credits for the turret, drone, gunship and dropship model makers now show on the title screen, as their CC BY licence requires.
- Sound audition page: you can now actually pick sounds. Picks save by themselves, the game plays them in the same browser, and Copy My Picks sends them to the studio.

## 0.3.1 (21 Dec 2026)
- Pointer stays visible on menus; hides only in play once a controller or light gun is used (Jacob, 21 Dec).

## 0.3.0 Shields Up (21 Dec 2026)
- **Shields, taken from Void Ace.** An energy barrier covers the firing slit and takes every hit first. Each hit lights up a ripple of hex cells.
  - The shield refills quickly once the hits stop. When it's down, it flickers amber and you hear "Shields Down".
  - Only then does the armoured hull take damage, and the hull repairs slowly.
  - The bunker is now very hard to lose early: someone who never fires lasts about 100 seconds.
- **Blaster and flak instead of beams.** Each shot is a short, bright bolt that you can see fly down range and burst into flak when it lands. The flak splash thins out swarms. The hit still counts the moment you pull the trigger, so you never have to lead a target.
  - No more sparks flying off at angles, which looked like the lasers were bouncing.
  - Overdrive fires twin bolts with bigger flak.
- **Bigger explosions, at our light-gun games' strength:**
  - harder screen shake and a short freeze on every kill;
  - big kills add a white-hot core, a shockwave ring, embers, a dust ring along the ground, a second blast just after, a sub-bass hit and a warm screen flash (Dead Aim's "Big Booms").
- **Every hit registers:** machines flash white and jolt, with a hot starburst where you hit them.
- **Fair pacing:**
  - Drones come in 100–125 m out and hover in front of the bunker, big enough to shoot, before they dive.
  - Nothing fires until it has been on screen for 3–4 seconds.
  - Every shot is warned with a closing red lock-on ring and a blinking red eye.
  - Only a few machines can wind up at once (2 at the start, rising to 6).
  - Drone flocks arrive in groups.
  - The first special fires at about 10 seconds.
- **Sound upgrade:**
  - new blaster shots, flak bursts, layered close explosions, debris and sub-bass hits;
  - shield hit, shield down and shield recharge, and the armour clang for hull hits;
  - a signature sound for each special;
  - drone whines, gunship engine drone, walker footsteps, trooper landings and dropship thrusters.
  - Audition page: tools/audition/.
- **Look:** bloom now lights only lasers, fire and the sun, so the milky haze is gone. Added a soft vignette, a 25% bigger crosshair and a smaller muzzle flash.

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
