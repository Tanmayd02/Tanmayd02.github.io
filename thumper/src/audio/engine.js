/* Engine sound, synthesised. Each combustion is placed at its real crank angle, so a 270-degree twin,
   a 45-degree V-twin and an inline four sound different for the right reason. Nothing here is a recording. */
export const MAIN_SOUND = {
  cb350rs: { fire: [0], cc: 348, idle: 1100, red: 6200, tone: 50, rasp: 0.16 },
  meteor350: { fire: [0], cc: 349, idle: 1050, red: 6700, tone: 60, rasp: 0.27 },
  scrambler400x: { fire: [0], cc: 349, idle: 1400, red: 9500, tone: 80, rasp: 0.6 },
  hness: { fire: [0], cc: 348, idle: 1100, red: 6200, tone: 47, rasp: 0.15 },
  classic350: { fire: [0], cc: 349, idle: 1050, red: 6700, tone: 56, rasp: 0.24 },
  bullet350: { fire: [0], cc: 349, idle: 1050, red: 6700, tone: 54, rasp: 0.22 },
  hunter350: { fire: [0], cc: 349, idle: 1050, red: 6700, tone: 64, rasp: 0.33 },
  speed400: { fire: [0], cc: 349, idle: 1400, red: 9500, tone: 84, rasp: 0.64 },
};
let ctx, out, ana;
export const audio = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -16;
    c.ratio.value = 5;
    out = ctx.createGain();
    out.gain.value = 0.85;
    ana = ctx.createAnalyser();
    ana.fftSize = 2048;
    const sh = ctx.createBiquadFilter();
    sh.type = 'highshelf';
    sh.frequency.value = 320;
    sh.gain.value = matchMedia('(pointer:coarse)').matches ? 7 : 1;
    out.connect(sh);
    sh.connect(c);
    c.connect(ana);
    ana.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
export const analyser = () => ana;
export const volume = v => {
  audio();
  out.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
};
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* Each cylinder lets go one sharp pressure pulse. The pulse runs down the pipe, bounces back inverted from the open end
   and rings there; the silencer rounds it off. Harmonics up to a few kHz matter: a phone speaker plays nothing under ~200 Hz,
   and the ear rebuilds the missing thump from them. Run twice round the loop, keep the second lap, so the seam is silent. */
function render(p, rpm) {
  const SR = 32000,
    cyc = 120 / rpm,
    N = Math.max(4, Math.round(0.9 / cyc)),
    L = Math.round(cyc * N * SR),
    x = new Float32Array(L),
    R = rnd(Math.round(p.cc * 7 + rpm) + 11),
    n = p.fire.length,
    hi = Math.min(1, rpm / p.red),
    vol = p.cc / n;
  const wide = SR * (p.two ? 0.0016 : 0.0026 + 0.0016 * Math.min(1.6, vol / 350)) * (1 - 0.35 * hi);
  for (let k = 0; k < N; k++)
    p.fire.forEach((deg, ci) => {
      const t0 = Math.round((k + deg / 720) * cyc * SR),
        amp = (0.86 + R() * 0.28) * (1 - ci * 0.06),
        M = Math.min(L - 1, Math.round(wide * 7));
      let lp = 0;
      for (let i = 0; i < M; i++) {
        const u = i / wide,
          body = u < 1 ? Math.sin((u * Math.PI) / 2) ** 2 : Math.exp(-(u - 1) * 1.35) * Math.cos((u - 1) * 0.9),
          no = R() * 2 - 1;
        lp += (no - lp) * (0.22 + 0.5 * p.rasp);
        x[(t0 + i) % L] += amp * (body + lp * Math.exp(-u * 0.75) * (0.35 + 1.1 * p.rasp));
      }
      const t1 = t0 + Math.round(0.5 * SR * cyc);
      for (let i = 0; i < 70; i++) x[(t1 + i) % L] += (R() - 0.5) * 0.16 * Math.exp(-i / 16);
    }); // valve train
  const D = Math.max(20, Math.round(SR / (p.tone * 2.15) / 2)),
    D2 = Math.round(D * 0.31),
    dl = new Float32Array(D + 1),
    d2 = new Float32Array(D2 + 1),
    b = new Float32Array(L),
    damp = 0.3 + 0.28 * p.rasp,
    fb = 0.66 - 0.12 * hi,
    cut = 0.16 + 0.42 * p.rasp + 0.1 * hi;
  let w = 0,
    w2 = 0,
    l1 = 0,
    l2 = 0,
    dc = 0;
  for (let lap = 0; lap < 2; lap++)
    for (let i = 0; i < L; i++) {
      const r = dl[w];
      l1 += (r - l1) * damp;
      const y = x[i] - l1 * fb;
      dl[w] = y;
      w = (w + 1) % D;
      const q = d2[w2],
        z = y + q * 0.38;
      d2[w2] = z;
      w2 = (w2 + 1) % D2;
      l2 += (z - l2) * cut;
      dc += (l2 - dc) * 0.006;
      b[i] = l2 * 0.75 + (z - l2) * (0.18 + 0.5 * p.rasp) - dc;
    }
  /* metal around the noise: three ringing resonances of pipe, silencer and cases, struck by the same pulses */
  const ringAt = (f, q, g) => {
    const w0 = (6.28318 * f) / SR,
      al = Math.sin(w0) / (2 * q),
      a0 = 1 + al,
      k1 = (2 * Math.cos(w0)) / a0,
      k2 = (1 - al) / a0,
      k0 = al / a0;
    let y1 = 0,
      y2 = 0,
      x1 = 0,
      x2 = 0;
    for (let lap = 0; lap < 2; lap++)
      for (let i = 0; i < L; i++) {
        const v = x[i],
          y = k0 * (v - x2) + k1 * y1 - k2 * y2;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        if (lap) b[i] += y * g;
      }
  };
  const lo = Math.max(170, p.tone * 4.2);
  ringAt(lo, 3.2, 1.5 + p.rasp);
  ringAt(lo * 2.3, 4, 1.0 + 1.3 * p.rasp);
  ringAt(Math.min(4200, lo * 5.6), 5, 0.35 + 1.5 * p.rasp);
  const hp = f => {
    const c = Math.exp((-6.28318 * f) / SR);
    let xp = b[L - 1],
      y = 0;
    for (let lap = 0; lap < 2; lap++) {
      const o = lap ? new Float32Array(L) : null;
      for (let i = 0; i < L; i++) {
        y = c * (y + b[i] - xp);
        xp = b[i];
        if (o) o[i] = y;
      }
      if (o) b.set(o);
    }
  };
  hp(55);
  hp(55);
  let e = 0;
  for (const v of b) e += v * v;
  e = Math.sqrt(e / L);
  const dry = b.slice();
  for (let i = 0; i < L; i++) b[i] = Math.tanh((b[i] / e) * 1.9);
  hp(210);
  for (let i = 0; i < L; i++) b[i] = Math.tanh((dry[i] / e) * 0.5 + b[i] * 0.34);
  let m = 0;
  for (const v of b) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < L; i++) b[i] *= 0.86 / m;
  const B = ctx.createBuffer(1, L, SR);
  B.copyToChannel(b, 0);
  return B;
}
const cache = new Map();
export function engine(p) {
  audio();
  const key = JSON.stringify(p),
    bases = [];
  for (let r = p.idle; r < p.red * 1.02; r *= 1.55) bases.push(Math.round(r));
  bases.push(p.red);
  if (!cache.has(key))
    cache.set(
      key,
      bases.map(r => render(p, r)),
    );
  const bufs = cache.get(key);
  const g = ctx.createGain(),
    lp = ctx.createBiquadFilter(),
    hs = ctx.createBiquadFilter();
  g.gain.value = 0;
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  lp.Q.value = 0.3;
  hs.type = 'lowshelf';
  hs.frequency.value = 110;
  hs.gain.value = 4;
  lp.connect(hs);
  hs.connect(g);
  g.connect(out);
  const ly = bufs.map((b, i) => {
    const s = ctx.createBufferSource(),
      v = ctx.createGain();
    s.buffer = b;
    s.loop = true;
    v.gain.value = 0;
    s.connect(v);
    v.connect(lp);
    s.start();
    return { s, v, r: bases[i] };
  });
  let dead = false;
  const T = () => ctx.currentTime;
  const o = {
    p,
    rpm: p.idle,
    set(rpm, load = 0, vol = 1) {
      if (dead) return;
      o.rpm = rpm;
      const t = T();
      let k = 0;
      while (k < ly.length - 2 && rpm > ly[k + 1].r) k++;
      const u = Math.max(0, Math.min(1, (rpm - ly[k].r) / (ly[k + 1].r - ly[k].r)));
      ly.forEach((l, i) => {
        l.v.gain.setTargetAtTime(i === k ? Math.cos(u * 1.5708) : i === k + 1 ? Math.sin(u * 1.5708) : 0, t, 0.03);
        l.s.playbackRate.setTargetAtTime(Math.max(0.4, Math.min(2, rpm / l.r)), t, 0.025);
      });
      lp.frequency.setTargetAtTime(1300 + load * (3000 + 5000 * p.rasp) + rpm * 0.3, t, 0.05);
      g.gain.setTargetAtTime(vol * (0.34 + 0.5 * load + 0.16 * Math.min(1, rpm / p.red)), t, 0.05);
    },
    stop(q = 0.18) {
      if (dead) return;
      dead = true;
      g.gain.setTargetAtTime(0, T(), q);
      setTimeout(() => {
        ly.forEach(l => {
          try {
            l.s.stop();
          } catch {}
        });
        g.disconnect();
      }, q * 6000);
    },
  };
  return o;
}
const noise = () => {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  return s;
};
export function air() {
  // wind past the helmet, and tyres on the surface
  audio();
  const w = noise(),
    wf = ctx.createBiquadFilter(),
    wg = ctx.createGain(),
    r = noise(),
    rf = ctx.createBiquadFilter(),
    rg = ctx.createGain();
  wf.type = 'bandpass';
  wf.Q.value = 0.5;
  rf.type = 'lowpass';
  wg.gain.value = rg.gain.value = 0;
  w.connect(wf);
  wf.connect(wg);
  wg.connect(out);
  r.connect(rf);
  rf.connect(rg);
  rg.connect(out);
  w.start();
  r.start();
  return {
    set(v, rough) {
      const t = ctx.currentTime,
        k = v / 30;
      wf.frequency.setTargetAtTime(220 + 620 * k, t, 0.1);
      wg.gain.setTargetAtTime(Math.min(0.5, 0.16 * k * k), t, 0.1);
      rf.frequency.setTargetAtTime(150 + 500 * rough, t, 0.1);
      rg.gain.setTargetAtTime(Math.min(0.4, (0.03 + 0.25 * rough) * Math.min(1, k * 1.5)), t, 0.06);
    },
    stop() {
      wg.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      rg.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      setTimeout(() => {
        w.stop();
        r.stop();
      }, 700);
    },
  };
}
export function hit(kind) {
  audio();
  const t = ctx.currentTime,
    g = ctx.createGain();
  g.connect(out);
  if (kind === 'horn') {
    for (const f of [415, 520]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const l = ctx.createBiquadFilter();
      l.type = 'lowpass';
      l.frequency.value = 2200;
      o.connect(l);
      l.connect(g);
      o.start(t);
      o.stop(t + 0.38);
    }
    g.gain.setValueAtTime(0.16, t);
    g.gain.setTargetAtTime(0, t + 0.3, 0.03);
    return;
  }
  if (kind === 'crank') {
    const n = noise(),
      f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 2;
    n.connect(f);
    f.connect(g);
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < 5; i++) {
      g.gain.linearRampToValueAtTime(0.3, t + i * 0.11 + 0.03);
      g.gain.linearRampToValueAtTime(0.08, t + i * 0.11 + 0.1);
    }
    g.gain.linearRampToValueAtTime(0, t + 0.6);
    n.start(t);
    n.stop(t + 0.65);
    return;
  }
  const n = noise(),
    f = ctx.createBiquadFilter(),
    o = ctx.createOscillator();
  f.type = 'bandpass';
  const [fr, a, d] = kind === 'gear' ? [1400, 0.22, 0.035] : [180, 0.7, 0.12];
  f.frequency.value = fr;
  n.connect(f);
  f.connect(g);
  o.frequency.setValueAtTime(kind === 'gear' ? 170 : 70, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
  o.connect(g);
  g.gain.setValueAtTime(a, t);
  g.gain.setTargetAtTime(0, t + 0.01, d);
  n.start(t);
  o.start(t);
  n.stop(t + 0.5);
  o.stop(t + 0.5);
}

/* metal, glass and plastic meeting something hard. v is how hard, in metres a second */
export function smash(v = 8) {
  audio();
  const t = ctx.currentTime,
    k = Math.min(1, 0.25 + v / 16),
    g = ctx.createGain();
  g.gain.value = 0.9 * k;
  g.connect(out);
  /* the thump */
  const o = ctx.createOscillator(),
    og = ctx.createGain();
  o.frequency.setValueAtTime(95, t);
  o.frequency.exponentialRampToValueAtTime(34, t + 0.22);
  og.gain.setValueAtTime(0.9, t);
  og.gain.setTargetAtTime(0, t + 0.03, 0.09);
  o.connect(og).connect(g);
  o.start(t);
  o.stop(t + 0.7);
  /* the crunch: noise that closes down in uneven steps */
  const n = noise(),
    f = ctx.createBiquadFilter(),
    ng = ctx.createGain();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(5200, t);
  f.frequency.exponentialRampToValueAtTime(320, t + 0.5);
  ng.gain.setValueAtTime(0, t);
  for (let i = 0; i < 7; i++) {
    const a = t + i * i * 0.011;
    ng.gain.setValueAtTime((0.75 * k) / (1 + i * 0.55), a);
    ng.gain.setTargetAtTime(0.02, a + 0.006, 0.02);
  }
  ng.gain.setTargetAtTime(0, t + 0.6, 0.08);
  n.connect(f).connect(ng).connect(g);
  n.start(t);
  n.stop(t + 1.1);
  /* sheet metal rings, glass a moment later */
  const ring = (hz, a, at, d) => {
    const q = ctx.createOscillator(),
      qg = ctx.createGain();
    q.type = 'triangle';
    q.frequency.value = hz;
    qg.gain.setValueAtTime(0, at);
    qg.gain.linearRampToValueAtTime(a * k, at + 0.002);
    qg.gain.setTargetAtTime(0, at + 0.004, d);
    q.connect(qg).connect(g);
    q.start(at);
    q.stop(at + d * 7);
  };
  [212, 347, 531, 818, 1290].forEach((hz, i) => ring(hz * (0.94 + Math.random() * 0.12), 0.1 / (1 + i * 0.4), t, 0.11 - i * 0.014));
  if (v > 5)
    for (let i = 0; i < 9; i++) ring(2600 + Math.random() * 4200, 0.045, t + 0.06 + Math.random() * 0.5, 0.03 + Math.random() * 0.03);
}
/* metal dragged along tarmac, for as long as it slides */
export function grind() {
  audio();
  const n = noise(),
    a = ctx.createBiquadFilter(),
    b = ctx.createBiquadFilter(),
    g = ctx.createGain();
  a.type = 'bandpass';
  a.frequency.value = 1500;
  a.Q.value = 1.4;
  b.type = 'peaking';
  b.frequency.value = 3100;
  b.Q.value = 6;
  b.gain.value = 14;
  g.gain.value = 0;
  n.connect(a).connect(b).connect(g).connect(out);
  n.start();
  return {
    set(speed) {
      const t = ctx.currentTime;
      g.gain.setTargetAtTime(Math.min(0.34, speed * 0.03), t, 0.03);
      a.frequency.setTargetAtTime(700 + Math.min(16, speed) * 90, t, 0.05);
    },
    stop() {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => n.stop(), 500);
    },
  };
}

export function rain() {
  audio();
  const n = noise(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  f.type = 'highpass';
  f.frequency.value = 1900;
  g.gain.value = 0;
  n.connect(f);
  f.connect(g);
  g.connect(out);
  g.gain.setTargetAtTime(0.05, ctx.currentTime, 0.6);
  n.start();
  return {
    stop() {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      setTimeout(() => n.stop(), 900);
    },
  };
}
