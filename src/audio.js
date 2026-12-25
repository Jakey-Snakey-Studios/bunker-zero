// Bunker Zero audio: recorded samples only (Sonniss bundles via the studio library), Web Audio, distance-aware.
// Sound travels at 343 m/s, so far blasts land a beat after the flash.
import { STAGE } from './stage.js';
const AC = new (window.AudioContext || window.webkitAudioContext)();
const master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
const sfxBus = AC.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
const musBus = AC.createGain(); musBus.gain.value = 0.42; musBus.connect(master);
// a gentle compressor keeps stacked explosions from clipping
const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
sfxBus.disconnect(); sfxBus.connect(comp); comp.connect(master);

let musOn = true;
const B = {};
const NAMES = ['laser', 'elaser', 'plasma', 'beam', 'beamfire', 'bcharge', 'charge', 'mega', 'boom', 'boom1', 'boom2', 'boom3', 'bigboom', 'capboom', 'farboom', 'carboom',
  'droidgun', 'plasmaby', 'flyby', 'jet', 'servo', 'whoosh', 'hitmetal1', 'hitmetal2', 'hitmetal3', 'impact', 'debris', 'hull', 'alarm', 'ambwind', 'ambfire',
  /* 0.3.0 audio pass (Sonniss library + Void Ace's shield and hull picks); Jacob auditions at tools/audition/ */
  'blast1', 'blast2', 'blast3', 'blast4', 'flak1', 'flak2', 'flak3', 'boomclose1', 'boomclose2', 'boomclose3', 'debris2', 'subdrop',
  'shieldhit', 'shielddown', 'shieldup', 'hullclang', 'sweep', 'lance', 'strikewhistle', 'strikeslam', 'dronewhine', 'rotor', 'walkerstep', 'trooperland', 'thrust', 'beamloop', 'zap', 'collapse', 'groar', 'groar2', 'ghorn',
  /* 0.10.0 the tank */ 'tankloop', 'howitzer', 'mlaunch', 'crush', 'hatch', 'clunk',
  /* 0.13.1 the giants */ 'mroar', 'mpain', 'mdeath', 'mstep', 'mservo', 'mdown', 'mfall',
  /* the graveyard's dead */ ...(STAGE.id === 'grave' ? ['zatk1', 'zatk2', 'zatk3', 'zdie1', 'zdie2', 'zdie3', 'zmoan1', 'zmoan2', 'zmoan3', 'zhorde'] : [])];
/* sounds Jacob picked on tools/audition/ (same browser) override the shipped ones until they are made permanent */
let PICK = {}; try { PICK = JSON.parse(localStorage.bzSounds || '{}') || {} } catch (e) { }
const srcOf = n => { const slot = n === 'debris2' ? 'debris' : n === 'debris' ? '' : n, k = PICK[slot]; return /^[abc]$/.test(k) ? 'sfx/audition/' + slot + '_' + k + '.mp3' : 'sfx/' + n + '.mp3' };
/* each sound counts on the loading bar as it is ready to play */
export async function loadAudio(got = () => { }) {
  await Promise.all(NAMES.map(n => fetch(srcOf(n)).then(r => r.ok ? r : fetch('sfx/' + n + '.mp3')).then(r => r.arrayBuffer()).then(a => AC.decodeAudioData(a)).then(b => { B[n] = b }).catch(() => { }).then(got)));
}
export function unlock() { if (AC.state !== 'running') AC.resume() }
export const actx = AC;

// play a sample: vol, rate, pan (-1..1), delay (s)
export function snd(n, { vol = 1, rate = 1, pan = 0, delay = 0, bus = sfxBus } = {}) {
  const b = B[n]; if (!b || !isFinite(vol + rate + pan + delay)) return null; /* a sound is never worth stopping the game for */
  const s = AC.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
  const g = AC.createGain(); g.gain.value = vol; let tail = g;
  if (pan) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); tail = p }
  s.connect(g); tail.connect(bus); s.start(AC.currentTime + delay); return { s, g };
}
// world-positioned one-shot: the listener is the bunker at the origin, facing -Z (yaw passed in)
let LYAW = 0; export function setListener(yaw) { LYAW = yaw }
export function snd3(n, x, y, z, { vol = 1, rate = 1, ref = 40 } = {}) {
  const d = Math.hypot(x, y - 23, z), att = Math.min(1, ref / Math.max(ref, d));
  const ang = Math.atan2(x, -z) + LYAW; // positive = to the right of where we face
  return snd(n, { vol: vol * att, rate, pan: Math.sin(ang) * 0.75, delay: d / 343 });
}
export function blastSound(x, z, k = 1, y = 2) {
  const d = Math.hypot(x, y - 23, z);
  const n = k > 1.1 ? (Math.random() < 0.5 ? 'bigboom' : 'capboom') : ['boom1', 'boom2', 'boom3', 'boom'][(Math.random() * 4) | 0];
  snd3(n, x, y, z, { vol: 0.75 * k, rate: 0.9 + Math.random() * 0.2, ref: 70 });
  /* 0.3.0: a weighty close layer for anything within 120 m */
  if (d < 120) snd3('boomclose' + (1 + (Math.random() * 3 | 0)), x, y, z, { vol: 0.55 * k, rate: 0.92 + Math.random() * 0.16, ref: 60 });
  if (d > 140) snd3('farboom', x, y, z, { vol: 0.5 * k, ref: 200 });
}
// looping sources (beam, ambience, music)
export function loop(n, vol = 1, bus = sfxBus) {
  const b = B[n]; if (!b) return { set() { }, stop() { } };
  const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(bus); s.start();
  return { s, g, set(v, k = 0.05) { g.gain.setTargetAtTime(v, AC.currentTime, k) }, rate(r) { s.playbackRate.setTargetAtTime(r, AC.currentTime, 0.05) }, stop() { try { s.stop() } catch (e) { } } };
}
let music = null;
export async function startMusic() {
  if (music) return; music = new Audio('music/' + STAGE.music + '.mp3'); music.loop = true; music.volume = 1;
  const src = AC.createMediaElementSource(music); src.connect(musBus); try { await music.play() } catch (e) { }
}
export function musicDuck(k) { musBus.gain.setTargetAtTime(musOn ? 0.42 * k : 0, AC.currentTime, 0.15) }

/* pause-menu switches */
export function setMix(music, sfx) { sfxBus.gain.value = sfx ? 1 : 0; const m = music ? 0.42 : 0; musOn = music; musBus.gain.cancelScheduledValues(0); musBus.gain.value = m }
