// The title with an old save, then straight into Graveyard Hill from its tile: SOFT=1 node tools/qa/title.mjs   Writes tools/shots/film/title.jpg
import { open } from './lib.mjs'; const o = await open('?tier=lite'), { pg } = o;
try {
  await pg.evaluate(() => { localStorage.bzBest = 123456; localStorage.bzBest_grave = 98760 }); await pg.reload(); await pg.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await pg.waitForTimeout(500);
  console.log('scores', await pg.evaluate(() => [...document.querySelectorAll('.card span')].map(e => e.textContent))); await pg.screenshot({ path: 'tools/shots/film/title.jpg', type: 'jpeg', quality: 85, timeout: 60000 });
  await pg.evaluate(() => document.querySelector('.card[data-stage=grave]').click()); await pg.waitForURL(/stage=grave/, { timeout: 60000 }); await pg.waitForFunction(() => window.__ready && __bz.G.mode === 'play', null, { timeout: 90000 });
  console.log('tile starts', await pg.evaluate(() => { __bz.step(300); return location.search + ' ' + __bz.G.mode + ', zombies ' + __bz.E.list.filter(e => e.kind === 'raider').length + ', files ' + __bz.LOADED.found + ' of ' + __bz.LOADED.of })); console.log('errs', o.errs.slice(0, 4)); if (o.errs.length) process.exitCode = 1;
} catch (e) { console.log('FAIL', e.message.slice(0, 400), o.errs.slice(0, 4)); process.exitCode = 1 } finally { await o.close() }
