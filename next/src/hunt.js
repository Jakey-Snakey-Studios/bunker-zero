// Titan Run (the code and the saved keys call it a hunt): the three bosses of a stage back to back. One hull for all of them, the shield refills only between fights,
// and the clock runs only while a boss is alive. Three medals a stage. Kept apart from the normal run: its own times, never the high scores.
import { STAGE } from './stage.js';
export const H = { t: 0, stops: 0, hurt: false };
/* seconds with a boss alive to earn Fast, and attacks to stop for Silencer. From simulated runs: about what the strong player manages */
export const PAR = { coast: 128, ufo: 120, arctic: 130, city: 135, grave: 130 }, STOPS = { coast: 15, ufo: 18, arctic: 18, city: 17, grave: 15 }[STAGE.id] || 15;
export const MEDALS = ['Fast', 'Unbroken', 'Silencer'];
export const clock = s => { const t = Math.floor(s * 10 + 1e-6); return Math.floor(t / 600) + ':' + String(Math.floor(t / 10) % 60).padStart(2, '0') + '.' + t % 10 };
export const par = (id = STAGE.id) => PAR[id] || 125;
export function resetHunt() { H.t = 0; H.stops = 0; H.hurt = false }
export const earned = () => [H.t <= par(), !H.hurt, H.stops >= STOPS];
/* { m: medals ever earned (bits), top: the five fastest [{ t, d }] } */
export function hunts(id = STAGE.id) { let a = null; try { a = JSON.parse(localStorage['bzHunt_' + id] || 'null') } catch (e) { } a = a && typeof a === 'object' ? a : {}; return { m: a.m & 7, top: (Array.isArray(a.top) ? a.top : []).filter(r => r && r.t > 0 && isFinite(r.t)).slice(0, 5) } }
/* only a finished hunt counts */
export function saveHunt() {
  const a = hunts(), old = a.top[0]?.t ?? Infinity, me = { t: H.t, d: Date.now() }; earned().forEach((g, i) => { if (g) a.m |= 1 << i });
  a.top = [...a.top, me].sort((x, y) => x.t - y.t).slice(0, 5); try { localStorage['bzHunt_' + STAGE.id] = JSON.stringify(a) } catch (e) { } return { ...a, me, best: H.t < old };
}
export const pips = m => MEDALS.map((n, i) => `<i class="${m >> i & 1 ? 'got' : ''}" title="${n}"></i>`).join('');
