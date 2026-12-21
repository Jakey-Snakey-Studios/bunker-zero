/* test helper (evaluated in the page): aim at the first enemy of a kind and set the trigger */
window.__aimAt = (kind, fire, mode) => { const e = __bz.E.list.find(e => e.kind === kind && !e.dying); if (!e) return 'none'; const p = e.pos.clone(); p.y += kind === 'striker' ? 5.5 : kind === 'raider' ? 3 : 0; const v = p.project(__bz.cam);
  __bz.setAim((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight); if (mode !== undefined) __bz.setMode(mode); __bz.G.firing = fire; return [Math.round(e.hp), e.state] };
