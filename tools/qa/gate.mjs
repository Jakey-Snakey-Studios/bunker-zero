/* Several tests in a row:  node tools/qa/gate.mjs "PAGE=next/index.html tools/qa/look.mjs" "tools/qa/touch.mjs" ...
   A job is KEY=value settings, then a script and its arguments; "> file" at the end keeps its output there. Lock and heat stop: tools/qa/card.mjs. */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; let bad = 0;
for (const job of process.argv.slice(2)) { const [cmd, file] = job.split(' > '), w = cmd.split(' '), env = { WAIT: '3000', ...process.env }; while (/^[A-Z]+=/.test(w[0])) { const [k, ...v] = w.shift().split('='); env[k] = v.join('=') }
  const t = Date.now(), out = file ? fs.openSync(file, 'w') : 'inherit', code = await new Promise(d => spawn(process.execPath, w, { env, stdio: ['ignore', out, out], windowsHide: true }).on('exit', d)); if (code) bad++; console.log(code ? 'FAILED ' + code : 'done', cmd, Math.round((Date.now() - t) / 1000) + 's'); await new Promise(r => setTimeout(r, 3000)) }
process.exit(bad ? 1 : 0);
