// JSS Gun Link v1.2: the game drives an X-Gunner light gun's kick over USB serial, so each weapon feels like itself. It knows nothing about any one game and has no
// imports, so it can be copied as it is. How it works and how to add it to another game: docs/gun-link.md.
//   const link = createGunLink({ on, changed })      on: kicks wanted (a saved setting). changed(): redraw the settings row
//   link.play(true | false)   every frame: true while a game is being played. The gun is handed back as it was when it turns false
//   link.shot('magnum', player, strict)   once for every shot the GAME fires. Nothing is sent for an empty gun, so it goes dead in the hand
//   link.connect()   from a click: a gun the browser already knows is opened at once, otherwise it asks which one, and remembers it
//   link.problem   why the last try failed: 'refused' (the browser blocked the press), 'none' (nothing picked), 'busy' (another page or program has the gun), 'error', or ''
//   link.opening   a port is being opened now. A port that is briefly busy (the page before this one is still letting go) is tried again for about 3 seconds
//   Several games open at once: only one page can hold the gun. The page in front asks for it, a page that is not in use lets it go, and takes it back when you return to it
//   link.ask()     now and then while a menu shows the gun: g.alive goes false when it stops answering (switched off) and true when it answers
// What is sent (read from firmware V261214, standard and Pro): S6 = the game owns the kick and the trigger alone does nothing, F0 = one solenoid kick,
// F1 = the rumble motor, E = the gun is its own again, XLQ / XL = the gun's own rapid fire. All of it is forgotten when the gun is switched off. XS (saved settings) is never sent.
export const USB = { vendor: 0x1209, products: [1, 2, 3, 4] };   /* X-Gunner players 1 to 4 */
/* one line per weapon: [milliseconds after the shot, command]. The kick itself has one strength, so weight comes from the motor and a second kick. The gun needs 70 ms between kicks */
export const KICKS = {
  light: [[0, 'F0']], pistol: [[0, 'F0']], auto: [[0, 'F0']],
  magnum: [[0, 'F0'], [0, 'F1']],
  rifle: [[0, 'F0'], [0, 'F1']],
  shotgun: [[0, 'F0'], [0, 'F1'], [85, 'F0']] };
const GAP = 50, KEEP = 5000, AGAIN = [250, 400, 600, 800, 1000], wait = ms => new Promise(r => setTimeout(r, ms));

export function createGunLink({ serial = globalThis.navigator && navigator.serial, on = true, changed = () => {}, doc = globalThis.document, win = globalThis, chan = doc && globalThis.BroadcastChannel ? new BroadcastChannel('jss-gun') : null } = {}) {
  const guns = [], tries = new Map(), enc = new TextEncoder(); let playing = false, problem = '';
  const L = { ok: !!serial, on, guns, get busy() { return problem === 'busy' }, get problem() { return problem }, get opening() { return tries.size > 0 }, get alive() { return guns.some(g => g.alive) } };
  /* one writer for each gun, lines in order. A gun that has stopped listening must not pile up old kicks */
  const send = (g, t) => { if (!g.w || g.wait > 12) return Promise.resolve(); g.wait++; return g.tail = g.tail.then(() => g.w && g.w.write(enc.encode(t + '\n'))).catch(() => drop(g)).finally(() => { g.wait-- }) };
  /* the gun is on a radio link that can lose a line: settings go three times, as the gun's own program does. n: a newer order cancels the repeats of an older one */
  async function thrice(g, lines) { const n = ++g.n; for (let i = 0; i < 3; i++) { if (i) await wait(40); if (g.n !== n || !g.w) return; for (const t of lines) send(g, t) } }
  function heard(g, line) { const m = /XLV:([\d,]+)/.exec(line); if (!m) return; g.miss = 0; if (!g.alive) { g.alive = true; changed() } if (g.asked) { g.asked = false; const v = m[1].split(',').map(Number); g.rapid = v[0] === 1 && v.length >= 8 ? v.slice(0, 8) : null; if (g.own) thrice(g, ['XL:0;', 'S6']) } }
  async function listen(g) { const dec = new TextDecoder(); let buf = ''; try { while (g.r) { const { value, done } = await g.r.read(); if (done) break; buf = (buf + dec.decode(value, { stream: true })).slice(-400); const a = buf.split(/[\r\n]+/); buf = a.pop(); for (const s of a) heard(g, s) } } catch { /* unplugged */ } drop(g) }
  function drop(g) { const i = guns.indexOf(g); if (i < 0) return; guns.splice(i, 1); const { w, r, port } = g; g.w = g.r = null; (async () => { try { await r.cancel() } catch {} try { r.releaseLock() } catch {} try { w.releaseLock() } catch {} try { await port.close() } catch {} })(); changed() }
  /* another game page wants the gun: hand it back as it was, then close the port. Never from under somebody's hands: the page in use keeps it */
  const shown = () => !doc || doc.visibilityState !== 'hidden', want = () => { if (chan && shown()) chan.postMessage('want') };
  async function lend(g) { if (g.lent) return; g.lent = true; give(g); g.own = false; await wait(100); await Promise.race([g.tail, wait(100)]); drop(g) }
  if (chan) chan.onmessage = e => { if (e.data === 'want' && !doc.hasFocus()) for (const g of [...guns]) lend(g) };
  const known = async () => { try { return (await serial.getPorts()).filter(p => ours(p) && !guns.some(g => g.port === p)) } catch { return [] } };
  const back = () => { if (shown() && !guns.length) known().then(a => a.forEach(open)) };
  /* rapid fire off, so one pull is one press; then the kick is ours. The gun's own rapid fire is read first and put back at the end */
  function take(g) { if (g.own || g.lent) return; g.own = true; g.beat = performance.now(); if (g.rapid === undefined) { g.asked = true; const n = ++g.n; (async () => { for (let i = 0; i < 2 && g.asked; i++) { send(g, 'XLQ;'); await wait(150) } /* no answer: a gun that is asleep, or an old one. Carry on without */ if (g.asked && g.n === n && g.own) { g.asked = false; thrice(g, ['XL:0;', 'S6']) } })(); send(g, 'S6') } else thrice(g, ['XL:0;', 'S6']) }
  function give(g) { if (!g.own) return; g.own = false; g.asked = false; clearTimeout(g.t2); thrice(g, ['E', ...(g.rapid ? ['XL:' + g.rapid.join(',') + ';'] : [])]) }
  function kick(g, kind) { const now = performance.now(); if (now - g.last < GAP) return; g.last = now; clearTimeout(g.t2); for (const [ms, c] of KICKS[kind] || KICKS.pistol) ms ? g.t2 = setTimeout(() => { if (g.own || g.trying) send(g, c) }, ms) : send(g, c) }
  const ours = port => { const id = port.getInfo ? port.getInfo() : {}; return id.usbVendorId === USB.vendor && USB.products.includes(id.usbProductId) };
  /* one try at a time for each port: a second call waits for the one that is running. True when the gun is ours */
  function open(port) { if (guns.some(g => g.port === port)) return Promise.resolve(true); if (!ours(port)) return Promise.resolve(false);
    let t = tries.get(port); if (!t) { t = { gone: false }; tries.set(port, t); t.done = opened(port, t).catch(() => { problem = 'error'; return false }).finally(() => { tries.delete(port); changed() }); changed() } return t.done }
  async function opened(port, t) {
    for (let i = 0; ; i++) { want(); try { await port.open({ baudRate: 115200 }); break } catch (e) { if (t.gone) return false; problem = e && (e.name === 'NetworkError' || e.name === 'InvalidStateError') ? 'busy' : 'error'; if (i >= AGAIN.length) return false; await wait(AGAIN[i]); if (t.gone) return false } }
    problem = ''; const g = { port, id: port.getInfo().usbProductId, n: 0, last: -1e9, wait: 0, tail: Promise.resolve(), own: false, alive: false, miss: 0, rapid: undefined, asked: false };
    try { await port.setSignals({ dataTerminalReady: true, requestToSend: true }) } catch {} /* the receiver stays silent without it */
    g.w = port.writable.getWriter(); g.r = port.readable.getReader(); guns.push(g); guns.sort((a, b) => a.id - b.id); listen(g); g.asked = true; send(g, 'XLQ;'); if (playing && L.on) take(g); return true }
  L.play = v => { v = !!v; if (v !== playing) { playing = v; for (const g of [...guns]) v && L.on ? take(g) : give(g) }
    /* a gun switched off and on again has forgotten whose kick it is: say it again in a quiet moment */
    if (playing && L.on) { const now = performance.now(); for (const g of guns) if (g.own && !g.asked && now - g.beat > KEEP && now - g.last > 1000) { g.beat = now; send(g, 'XL:0;'); send(g, 'S6') } } };
  /* strict: two people at once, so a player without a gun of their own must not kick somebody else's */
  L.shot = (kind, player = 0, strict = false) => { if (!playing || !L.on) return; const g = guns.length === 1 && !(strict && player) ? guns[0] : guns[player]; if (g && g.w) kick(g, kind) };
  L.set = v => { L.on = !!v; for (const g of [...guns]) L.on && playing ? take(g) : give(g); changed() };
  L.connect = async () => { if (!serial) return false; problem = '';
    /* a gun this browser was allowed before needs no list */
    const old = await known(); if (old.length) return (await Promise.all(old.map(open))).some(Boolean);
    let port; try { port = await serial.requestPort({ filters: USB.products.map(p => ({ usbVendorId: USB.vendor, usbProductId: p })) }) } catch (e) { problem = e && e.name === 'NotFoundError' ? 'none' : e && e.name === 'SecurityError' ? 'refused' : 'error'; changed(); return false }
    return open(port) };
  L.ask = () => { if (!playing) for (const g of guns) { if (++g.miss > 3 && g.alive) { g.alive = false; changed() } send(g, 'XLQ;') } };
  /* feel one weapon from a menu */
  L.try = async kind => { for (const g of [...guns]) { if (g.own) { kick(g, kind); continue } const k = g.trying = {}; clearTimeout(g.back); g.n++; send(g, 'S6'); await wait(60); kick(g, kind); g.back = setTimeout(() => { if (g.trying !== k) return; g.trying = null; if (!g.own) { send(g, 'E'); setTimeout(() => { if (!g.own && !g.trying) send(g, 'E') }, 40) } }, 700) } };
  if (serial) { back(); if (doc) { doc.addEventListener('visibilitychange', back); win.addEventListener('focus', back) } serial.addEventListener('connect', e => open(e.target)); serial.addEventListener('disconnect', e => { const t = tries.get(e.target); if (t) t.gone = true; const g = guns.find(x => x.port === e.target); if (g) drop(g) });
    addEventListener('pagehide', () => { playing = false; guns.forEach(give) }) }
  return L }
