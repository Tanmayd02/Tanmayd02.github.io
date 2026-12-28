/* Counts what the graphics card is asked to hold and to draw. Install it before the renderer is made.
   Used by scripts/measure.js, the memory test and the device check. Visitors never load it otherwise. */
const SIZE = {
  0x8229: 1, // R8
  0x822b: 2, // RG8
  0x8058: 4, // RGBA8
  0x8c43: 4, // SRGB8_ALPHA8
  0x8d62: 2, // RGB565
  0x8c3a: 4, // R11F_G11F_B10F
  0x822d: 2, // R16F
  0x822f: 4, // RG16F
  0x881a: 8, // RGBA16F
  0x8814: 16, // RGBA32F
  0x822e: 4, // R32F
  0x81a5: 2, // DEPTH_COMPONENT16
  0x81a6: 4, // DEPTH_COMPONENT24
  0x8cac: 4, // DEPTH_COMPONENT32F
  0x88f0: 4, // DEPTH24_STENCIL8
  0x8cad: 8, // DEPTH32F_STENCIL8
};
const FACES = t => (t === 0x8513 ? 6 : 1);

export function meter(proto = globalThis.WebGL2RenderingContext?.prototype) {
  if (!proto) return null;
  if (proto.__meter) return proto.__meter;
  const tex = new Map(),
    rb = new Map(),
    buf = new Map(),
    now = { unit: 0, tex: {}, rb: null, buf: {}, vao: null, idx: new Map() },
    m = { calls: 0, tri: 0, made: 0 };
  const wrap = (name, before) => {
    const f = proto[name];
    if (!f) return;
    proto[name] = function (...a) {
      before(a, this);
      return f.apply(this, a);
    };
  };
  const cube = t => (t >= 0x8515 && t <= 0x851a ? 0x8513 : t);
  const bound = t => now.tex[now.unit + ':' + cube(t)];
  wrap('activeTexture', ([u]) => (now.unit = u));
  wrap('bindTexture', ([t, x]) => (now.tex[now.unit + ':' + t] = x));
  wrap('texStorage2D', ([t, levels, f, w, h]) => {
    let n = 0;
    for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i);
    tex.set(bound(t), { bytes: n * (SIZE[f] || 4) * FACES(t), w, h, levels, f });
  });
  wrap('texStorage3D', ([t, levels, f, w, h, d]) => {
    let n = 0;
    for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i) * d;
    tex.set(bound(t), { bytes: n * (SIZE[f] || 4), w, h, levels, f });
  });
  wrap('texImage2D', a => {
    const [t, level, f] = a,
      w = a.length > 6 ? a[3] : a[5]?.width || a[5]?.videoWidth,
      h = a.length > 6 ? a[4] : a[5]?.height || a[5]?.videoHeight,
      x = bound(t);
    if (!x || level || !w) return;
    tex.set(x, { bytes: w * h * (SIZE[f] || 4) * FACES(cube(t)), w, h, levels: 1, f });
  });
  wrap('compressedTexSubImage2D', a => {
    const x = tex.get(bound(a[0]));
    if (!x) return;
    if (!x.packed) ((x.packed = true), (x.bytes = 0));
    x.bytes += a[7]?.byteLength || 0;
  });
  wrap('generateMipmap', ([t]) => {
    const x = tex.get(bound(t));
    if (x && x.levels === 1 && !x.mip) ((x.mip = true), (x.bytes *= 4 / 3));
  });
  wrap('deleteTexture', ([x]) => tex.delete(x));
  wrap('bindRenderbuffer', ([, x]) => (now.rb = x));
  wrap('renderbufferStorage', ([, f, w, h]) => rb.set(now.rb, { bytes: w * h * (SIZE[f] || 4), w, h, f }));
  wrap('renderbufferStorageMultisample', ([, s, f, w, h]) =>
    rb.set(now.rb, { bytes: Math.max(1, s) * w * h * (SIZE[f] || 4), w, h, f, s }),
  );
  wrap('deleteRenderbuffer', ([x]) => rb.delete(x));
  wrap('bindBuffer', ([t, x]) => (now.buf[t] = x));
  wrap('bufferData', ([t, d]) => buf.set(now.buf[t], { bytes: typeof d === 'number' ? d : d?.byteLength || 0 }));
  wrap('deleteBuffer', ([x]) => buf.delete(x));
  const drawn = (mode, n, k = 1) => {
    m.calls++;
    if (mode === 4) m.tri += (n / 3) * k;
  };
  wrap('drawElements', ([mode, n]) => drawn(mode, n));
  wrap('drawArrays', ([mode, , n]) => drawn(mode, n));
  wrap('drawElementsInstanced', ([mode, n, , , k]) => drawn(mode, n, k));
  wrap('drawArraysInstanced', ([mode, , n, k]) => drawn(mode, n, k));
  const sum = map => [...map.values()].reduce((s, x) => s + x.bytes, 0),
    MB = n => Math.round((n / 1048576) * 10) / 10;
  Object.assign(m, {
    /* megabytes held now: pictures, things drawn into (mirror, shadows, light), shapes, and the screen itself */
    held(gl) {
      const c = gl?.canvas,
        aa = gl?.getContextAttributes?.()?.antialias ? 4 : 1,
        screen = c ? c.width * c.height * (4 + 8 * (aa > 1 ? aa : 0.5)) : 0,
        o = { textures: MB(sum(tex)), buffers: MB(sum(rb)), shapes: MB(sum(buf)), screen: MB(screen) };
      o.total = MB(sum(tex) + sum(rb) + sum(buf) + screen);
      o.count = [tex.size, rb.size, buf.size];
      return o;
    },
    frame(draw) {
      m.calls = m.tri = 0;
      draw();
      return { calls: m.calls, triangles: Math.round(m.tri) };
    },
    /* the biggest first, to see where it goes */
    list: () =>
      [...tex.values(), ...rb.values()]
        .sort((a, b) => b.bytes - a.bytes)
        .map(x => `${MB(x.bytes)} MB ${x.w}x${x.h} f${x.f.toString(16)}${x.s ? ' x' + x.s : ''}${x.levels > 1 ? ' mips' : ''}`),
  });
  Object.defineProperty(proto, '__meter', { value: m });
  return m;
}
