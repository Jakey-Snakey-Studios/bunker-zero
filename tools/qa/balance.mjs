// Whole runs, simulated fast with no drawing: node tools/qa/balance.mjs [human|idle|bot] [runs]
// Prints when each sector/boss started, the lowest shield and hull in each, and how the run ended.
import { open } from './lib.mjs';
const [who = 'human', runs = '2'] = process.argv.slice(2); const o = await open(who === 'human' ? '?autoplay=human' : who === 'bot' ? '?autoplay' : '', { w: 640, h: 360 });
try { await o.pg.evaluate(() => { window.requestAnimationFrame = () => 0 }); await o.pg.waitForTimeout(300);
  for (let r = 0; r < +runs; r++) console.log(await o.pg.evaluate(async () => { const B = __bz; B.startGame(); let ph = '', out = [], cur, n = 0;
    const T0 = performance.now(); while (B.G.mode === 'play' && n < 60 * 900 && performance.now() - T0 < 45000) { B.step(1); n++; if (n % 600 === 0) await new Promise(q => setTimeout(q, 0)); const p = (B.G.sector + 1) + B.G.phase; if (p !== ph) { ph = p; cur = { p, at: Math.round(n / 60), sh: 999, hp: 999 }; out.push(cur) } cur.sh = Math.min(cur.sh, Math.round(B.G.sh)); cur.hp = Math.min(cur.hp, Math.round(B.G.hp)) }
    return out.map(c => `${c.p}@${c.at}s sh${c.sh} hp${c.hp}`).join(' | ') + ` | END ${B.G.mode} ${Math.round(n / 60)}s score ${B.G.score}` }));
  console.log('errs', o.errs.slice(0, 5)) } finally { await o.close() }
