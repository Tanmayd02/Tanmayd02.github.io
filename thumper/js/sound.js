/* Engine sound, synthesised. Each combustion is placed at its real crank angle, so a 270-degree twin,
   a 45-degree V-twin and an inline four sound different for the right reason. Nothing here is a recording. */
export const MAIN_SOUND = {
  cb350rs: { fire: [0], cc: 348, idle: 1100, red: 6200, tone: 52, rasp: .17 },
  meteor350: { fire: [0], cc: 349, idle: 1050, red: 6700, tone: 60, rasp: .27 },
  scrambler400x: { fire: [0], cc: 398, idle: 1400, red: 9000, tone: 80, rasp: .6 }
};
let ctx, out, ana;
export const audio = () => {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; out = ctx.createGain(); out.gain.value = .85; ana = ctx.createAnalyser(); ana.fftSize = 2048; out.connect(c); c.connect(ana); ana.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume(); return ctx;
};
export const analyser = () => ana; export const volume = v => { audio(); out.gain.setTargetAtTime(v, ctx.currentTime, .05); };
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function render(p, rpm) {                                       // a seamless loop of whole engine cycles at one speed
  const SR = 32000, cyc = 120 / rpm, N = Math.max(4, Math.round(.9 / cyc)), L = Math.round(cyc * N * SR), b = new Float32Array(L), R = rnd(Math.round(p.cc * 7 + rpm) + 11);
  const n = p.fire.length, big = Math.min(1.5, Math.pow(p.cc / n / 350, .33)), f1 = p.tone, f2 = p.tone * 2.75, f3 = p.tone * 6.1, hi = Math.min(1, rpm / p.red);
  for (let k = 0; k < N; k++) p.fire.forEach((deg, ci) => {
    const t0 = (k + deg / 720) * cyc * SR, amp = (.82 + R() * .3) * (1 - ci * .05), j = 1 + (R() - .5) * .03, dur = Math.min(L - 1, Math.round(SR * (p.two ? .035 : .16 * big))), nd = SR * (.006 + .012 * p.rasp); let lp = 0, l2 = 0;
    for (let i = 0; i < dur; i++) {
      const t = i / SR, at = 1 - Math.exp(-i / (SR * .0009)), no = R() * 2 - 1; lp += (no - lp) * (.10 + .55 * p.rasp); l2 += (lp - l2) * .4;
      const v = at * (Math.sin(6.2832 * f1 * j * t * (1 + .5 * Math.exp(-t * 60))) * Math.exp(-t * (20 / big + 16 * hi)) * (1.05 - .35 * hi) + Math.sin(6.2832 * f2 * j * t + .6) * Math.exp(-t * 48) * (.42 + .25 * p.rasp) + Math.sin(6.2832 * f3 * t + 1.1) * Math.exp(-t * 95) * (.10 + .34 * p.rasp) + l2 * Math.exp(-i / nd) * (.35 + 1.15 * p.rasp));
      b[(Math.round(t0) + i) % L] += v * amp;
    }
    const t1 = Math.round(t0 + .22 * SR * cyc); for (let i = 0; i < 130; i++) b[(t1 + i) % L] += (R() - .5) * .05 * Math.exp(-i / 30);  // valve train tick
  });
  let m = 0, d = 0; for (const v of b) d += v; d /= L; for (let i = 0; i < L; i++) { b[i] = Math.tanh((b[i] - d) * 1.15); m = Math.max(m, Math.abs(b[i])); } for (let i = 0; i < L; i++) b[i] *= .8 / m;
  const B = ctx.createBuffer(1, L, SR); B.copyToChannel(b, 0); return B;
}
const cache = new Map();
export function engine(p) {
  audio(); const key = JSON.stringify(p), bases = []; for (let r = p.idle; r < p.red * 1.02; r *= 1.55) bases.push(Math.round(r)); bases.push(p.red);
  if (!cache.has(key)) cache.set(key, bases.map(r => render(p, r))); const bufs = cache.get(key);
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(), hs = ctx.createBiquadFilter(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .3; hs.type = 'lowshelf'; hs.frequency.value = 110; hs.gain.value = 3; lp.connect(hs); hs.connect(g); g.connect(out);
  const ly = bufs.map((b, i) => { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; s.loop = true; v.gain.value = 0; s.connect(v); v.connect(lp); s.start(); return { s, v, r: bases[i] }; });
  let dead = false; const T = () => ctx.currentTime;
  const o = { p, rpm: p.idle, set(rpm, load = 0, vol = 1) { if (dead) return; o.rpm = rpm; const t = T(); let k = 0; while (k < ly.length - 2 && rpm > ly[k + 1].r) k++; const u = Math.max(0, Math.min(1, (rpm - ly[k].r) / (ly[k + 1].r - ly[k].r))); ly.forEach((l, i) => { l.v.gain.setTargetAtTime(i === k ? Math.cos(u * 1.5708) : i === k + 1 ? Math.sin(u * 1.5708) : 0, t, .03); l.s.playbackRate.setTargetAtTime(Math.max(.4, Math.min(2, rpm / l.r)), t, .025); }); lp.frequency.setTargetAtTime(420 + load * (2600 + 4200 * p.rasp) + rpm * .22, t, .05); g.gain.setTargetAtTime(vol * (.34 + .5 * load + .16 * Math.min(1, rpm / p.red)), t, .05); },
    stop(q = .18) { if (dead) return; dead = true; g.gain.setTargetAtTime(0, T(), q); setTimeout(() => { ly.forEach(l => { try { l.s.stop(); } catch {} }); g.disconnect(); }, q * 6000); } };
  return o;
}
const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s; };
export function air() {                                          // wind past the helmet, and tyres on the surface
  audio(); const w = noise(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(), r = noise(), rf = ctx.createBiquadFilter(), rg = ctx.createGain(); wf.type = 'bandpass'; wf.Q.value = .5; rf.type = 'lowpass'; wg.gain.value = rg.gain.value = 0; w.connect(wf); wf.connect(wg); wg.connect(out); r.connect(rf); rf.connect(rg); rg.connect(out); w.start(); r.start();
  return { set(v, rough) { const t = ctx.currentTime, k = v / 30; wf.frequency.setTargetAtTime(220 + 620 * k, t, .1); wg.gain.setTargetAtTime(Math.min(.5, .16 * k * k), t, .1); rf.frequency.setTargetAtTime(150 + 500 * rough, t, .1); rg.gain.setTargetAtTime(Math.min(.4, (.03 + .25 * rough) * Math.min(1, k * 1.5)), t, .06); }, stop() { wg.gain.setTargetAtTime(0, ctx.currentTime, .1); rg.gain.setTargetAtTime(0, ctx.currentTime, .1); setTimeout(() => { w.stop(); r.stop(); }, 700); } };
}
export function hit(kind) {
  audio(); const t = ctx.currentTime, g = ctx.createGain(); g.connect(out);
  if (kind === 'horn') { for (const f of [415, 520]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2200; o.connect(l); l.connect(g); o.start(t); o.stop(t + .38); } g.gain.setValueAtTime(.16, t); g.gain.setTargetAtTime(0, t + .3, .03); return; }
  if (kind === 'crank') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; n.connect(f); f.connect(g); g.gain.setValueAtTime(0, t); for (let i = 0; i < 5; i++) { g.gain.linearRampToValueAtTime(.3, t + i * .11 + .03); g.gain.linearRampToValueAtTime(.08, t + i * .11 + .1); } g.gain.linearRampToValueAtTime(0, t + .6); n.start(t); n.stop(t + .65); return; }
  const n = noise(), f = ctx.createBiquadFilter(), o = ctx.createOscillator(); f.type = 'bandpass'; const [fr, a, d] = kind === 'gear' ? [1400, .22, .035] : [180, .7, .12]; f.frequency.value = fr; n.connect(f); f.connect(g); o.frequency.setValueAtTime(kind === 'gear' ? 170 : 70, t); o.frequency.exponentialRampToValueAtTime(45, t + .1); o.connect(g); g.gain.setValueAtTime(a, t); g.gain.setTargetAtTime(0, t + .01, d); n.start(t); o.start(t); n.stop(t + .5); o.stop(t + .5);
}
