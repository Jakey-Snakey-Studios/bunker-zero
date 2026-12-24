// Every graphics test goes through here, so two sessions never share the card:  node tools/qa/gate.mjs "EP=2 tools/qa/fullrun.mjs" "tools/qa/touch.mjs" ...
// Takes the studio's shared lock (%LOCALAPPDATA%/Temp/snakey-gpu.lock, a folder) for one job at a time and always gives back only its own. Starts below 74 C,
// stops the job at 85 C or 6.5 GB.  A job is KEY=value settings, then a script and its arguments; "> file" at the end keeps its output there.
import { execFileSync, spawn } from 'node:child_process'; import fs from 'node:fs';
const LOCK = process.env.LOCALAPPDATA + '/Temp/snakey-gpu.lock', zz = ms => new Promise(r => setTimeout(r, ms)), T0 = Date.now(); let mine = false, kid = null, bad = 0;
const take = () => { try { fs.mkdirSync(LOCK); return mine = true } catch { return false } }, free = () => { if (mine) { mine = false; try { fs.rmdirSync(LOCK) } catch {} } };
const kill = () => { if (kid && kid.exitCode === null) try { execFileSync('taskkill', ['/PID', String(kid.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }) } catch {} };
process.on('exit', () => { kill(); free() }); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
const smi = () => execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu,utilization.gpu,memory.used', '--format=csv,noheader,nounits'], { windowsHide: true }).toString().split(',').map(Number);
for (const job of process.argv.slice(2)) { let [cmd, file] = job.split(' > '), w = cmd.split(' '), env = { ...process.env }; while (/^[A-Z]+=/.test(w[0])) { const [k, ...v] = w.shift().split('='); env[k] = v.join('=') }
  for (;;) { if (take()) { const [t, u, m] = smi(); if (t < 74 && u < 40 && m < 5000) break; free() } if (Date.now() - T0 > 3000e3) { console.log('the card never came free'); process.exit(1) } await zz(4000 + Math.random() * 2000) }
  const t1 = Date.now(), out = file ? fs.openSync(file, 'w') : 'inherit'; let hot = 0, top = 0, why = ''; kid = spawn(process.execPath, w, { env, stdio: ['ignore', out, out], windowsHide: true }); const end = new Promise(r => kid.on('exit', r)); let done = false; end.then(() => done = true);
  while (!done) { await Promise.race([end, zz(3000)]); if (done) break; const [t, , m] = smi(); hot = Math.max(hot, t); top = Math.max(top, m); if (t >= 85 || m > 6500) { why = `STOPPED at ${t} C, ${m} MB`; kill(); await end } }
  await zz(1000); free(); if (why || kid.exitCode) bad++; console.log(why || (kid.exitCode ? 'FAILED' : 'done'), cmd, ((Date.now() - t1) / 1000).toFixed(0) + 's', 'peak', hot + ' C', top + ' MB') }
process.exit(bad ? 1 : 0);
