// One quick look: node tools/qa/run.mjs <name> <query> '<steps json>'  steps: {js}|{sim:seconds}|{shot:name}|{wait:ms}. sim drives the game faster than real time.
import { open, ROOT } from './lib.mjs'; import path from 'node:path';
const [q = '', steps = '[]'] = process.argv.slice(2); const o = await open(q, { w: +(process.env.W || 1920), h: +(process.env.H || 1080) });
try { await o.pg.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0 }); await o.pg.waitForTimeout(700);
  for (const s of JSON.parse(steps)) { if (s.js) console.log(JSON.stringify(await o.pg.evaluate(s.js))); if (s.sim) await o.pg.evaluate(n => { for (let i = 0; i < n * 60; i++) __bz.step(1) ; __bz.render() }, s.sim); if (s.wait) await o.pg.waitForTimeout(s.wait); if (s.shot) { await o.pg.evaluate(() => __bz.render()); await o.pg.screenshot({ path: path.join(ROOT, 'tools/shots', s.shot + '.png') }) } }
  console.log('errs', o.errs.slice(0, 6)) } finally { await o.close() }
