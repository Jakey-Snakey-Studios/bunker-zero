/* in-page profiler: ms per render (GPU-synced) with each feature switched off in turn */
window.__prof = async () => {
  const { R, S, cam } = __bz; const gl = R.getContext(); const px = new Uint8Array(4);
  const time = (n = 40) => { __bz.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t = performance.now(); for (let i = 0; i < n; i++) { __bz.step(1, 1 / 60); __bz.render() } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - t) / n).toFixed(2) };
  const W = []; S.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.mirrorSampler) W.push(o) });
  const out = { enemies: __bz.E.list.length, base: time() };
  // scene-pass stats
  R.info.autoReset = false; R.info.reset(); __bz.render(); out.calls = R.info.render.calls; out.tris = R.info.render.triangles; R.info.autoReset = true;
  W.forEach(w => w.visible = false); out.noWater = time(); W.forEach(w => w.visible = true);
  R.shadowMap.enabled = false; S.traverse(o => { if (o.material) o.material.needsUpdate = true }); out.noShadow = time(); R.shadowMap.enabled = true; S.traverse(o => { if (o.material) o.material.needsUpdate = true }); time(5);
  const t0 = performance.now(); for (let i = 0; i < 60; i++) __bz.step(1, 1 / 60); out.stepOnly = +((performance.now() - t0) / 60).toFixed(2);
  out.pr = R.getPixelRatio(); out.size = [R.domElement.width, R.domElement.height];
  return out;
};
