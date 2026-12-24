/* The only way tests here open a browser on the graphics card. Takes the studio's shared lock (%LOCALAPPDATA%/Temp/snakey-gpu.lock, a folder), reads the heat
   every second, and stops at 85 C, 6.5 GB or the time limit by closing this test's own browser. Processor-only runs (SOFT=1) skip all of it.
   START (70 C) hottest start, WAIT (540 s) longest wait, LIMIT (600 s, never more) longest run. A lock is never taken over by age: it is given back only by its owner. */
import { chromium as real } from '../node_modules/playwright-core/index.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const TMP = path.join(process.env.LOCALAPPDATA, 'Temp'), LOCK = path.join(TMP, 'snakey-gpu.lock'), NOTE = path.join(TMP, 'bunker-zero-gpu.pid'), env = (k, d) => +(process.env[k] || d), zz = ms => new Promise(r => setTimeout(r, ms));
const run = (f, a) => new Promise(d => execFile(f, a, { windowsHide: true, timeout: 8000 }, (e, o) => d(e ? null : o)));
const smi = async watching => { if (watching && process.env.FAKE_HOT) return [+process.env.FAKE_HOT, 0, 0]; const o = await run('nvidia-smi', ['--query-gpu=temperature.gpu,utilization.gpu,memory.used', '--format=csv,noheader,nounits']), v = o && o.split(',').map(Number); return v && v.every(isFinite) ? v : null };
/* port 8790 listening means Jacob is playing on this card */
const playing = async () => /:8790 .*LISTENING/.test(await run('netstat', ['-ano', '-p', 'tcp']) || '');
let mine = false, users = 0, watch = null, brs = new Set(), top = 0;
const free = () => { if (!mine) return; mine = false; try { fs.rmdirSync(LOCK) } catch {} try { fs.unlinkSync(NOTE) } catch {} };
process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => process.exit(1));
/* a test of ours that was killed outright leaves its lock behind: the note says which process and when, so only our own dead lock is cleared */
const sweep = () => { try { const [pid, at] = fs.readFileSync(NOTE, 'utf8').split(' ').map(Number); let alive = true; try { process.kill(pid, 0) } catch (e) { alive = e.code !== 'ESRCH' } if (!alive) { if (Math.abs(fs.statSync(LOCK).birthtimeMs - at) < 5) fs.rmdirSync(LOCK); fs.unlinkSync(NOTE) } } catch {} };
const others = () => fs.readdirSync(TMP).some(f => f.endsWith('-gpu.lock'));
const take = () => { sweep(); if (others()) return false; try { fs.mkdirSync(LOCK) } catch { return false } mine = true; fs.writeFileSync(NOTE, process.pid + ' ' + fs.statSync(LOCK).birthtimeMs); return true };
async function stop(why) { console.log('STOPPED: ' + why); clearInterval(watch); setTimeout(() => process.exit(4), 6000); /* leaving also ends the browser */ await Promise.allSettled([...brs].map(b => b.close())); process.exit(4) }
async function hold() {
  if (users++) return; const T0 = Date.now(); let why = '';
  for (;;) { if (await playing()) why = 'Jacob is playing'; else if (!take()) why = 'another test holds the card'; else { const a = await smi(); await zz(700); const b = await smi(); if (a && b && b[0] <= env('START', 70) && Math.min(a[1], b[1]) < 40 && b[2] < 5000) break; why = `card is busy or warm (${b})`; free() }
    if (Date.now() - T0 > env('WAIT', 540) * 1000) { console.log('NOT RUN: ' + why); process.exit(3) } await zz(4000 + Math.random() * 2000) }
  const T1 = Date.now(), lim = Math.min(600, env('LIMIT', 600)); let blind = 0, busy = false, n = 0; top = 0; console.log(`card taken after ${Math.round((T1 - T0) / 1000)} s`);
  watch = setInterval(async () => { if (busy) return; busy = true; const v = await smi(1); if (!v) { if (++blind > 4) return stop('the heat reading failed') } else { blind = 0; top = Math.max(top, v[0]); if (v[0] >= 85) return stop(v[0] + ' C'); if (v[2] > 6500) return stop(v[2] + ' MB') }
    if (Date.now() - T1 > lim * 1000) return stop('time limit'); if (++n % 5 === 0 && await playing()) return stop('Jacob started playing'); busy = false }, 1000);
}
const drop = async () => { if (--users) return; clearInterval(watch); await zz(500); free(); console.log(`card given back, peak ${top} C`) };
export const chromium = { async launch(o) { if ((o.args || []).some(a => /swiftshader/.test(a))) return real.launch(o); await hold(); let b; try { b = await real.launch(o) } catch (e) { await drop(); throw e }
  brs.add(b); const close = b.close.bind(b); let shut = false; b.close = async () => { if (shut) return; shut = true; try { await close() } finally { brs.delete(b); await drop() } }; return b } };
