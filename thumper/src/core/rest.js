/* Takes a view's things off the graphics card while another view is on screen. Nothing is lost: shapes and pictures are
   still in ordinary memory, and three.js sends them again the first time they are drawn. Compiled materials stay,
   because making those again is what costs time.
   Light maps made on the card itself (reflections of the studio or the sky) cannot be sent again, so they are left alone. */
export function rest(root) {
  const seen = new Set(),
    once = x => x?.dispose && !seen.has(x) && (seen.add(x), x.dispose());
  root.traverse(o => {
    once(o.geometry);
    if (o.isInstancedMesh) once(o);
    if (o.isLight && o.shadow?.map) {
      o.shadow.map.dispose();
      o.shadow.map = null;
    }
    if (o.getRenderTarget) once(o.getRenderTarget()); // the floor mirror
    for (const m of [].concat(o.material || []))
      for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)])
        if (v?.isTexture && !v.isRenderTargetTexture) once(v);
  });
  return seen.size;
}
