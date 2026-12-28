import * as S from '../../core/stage.js';
import * as A from '../../audio/engine.js';
import { ALL, layout } from '../../data/catalogue.js';
import { $, $$, main, esc, nf, press1 } from '../../ui/dom.js';
import { fire } from '../../ui/pieces.js';
import { cur } from '../../app/state.js';

export default {
  id: 'sound',
  nav: 'Sound',
  mount(scope) {
    let sel = ALL.find(x => x.id === cur),
      snd = null,
      thr = 0,
      rpm = 0,
      raf = 0,
      held = false,
      ph = 0,
      game = null,
      vol = 0.9;
    main.innerHTML = `<section class="band"><div class="wrap bench"><canvas class="dial" id="dial" aria-label="Firing order dial"></canvas><div style="display:grid;gap:20px"><div><h1 id="s-n"></h1><p id="s-t" class="soft" style="margin-top:12px"></p></div><div class="row" style="justify-content:space-between"><div class="big"><span id="s-r">0</span> <small>rpm</small></div><button class="btn" id="s-on">Start engine</button></div><canvas class="wave" id="wave" aria-hidden="true"></canvas><div class="slide"><label for="s-th">Throttle</label><input type="range" id="s-th" min="0" max="100" value="0"></div><button class="btn ghost" id="s-rev" style="min-height:64px;touch-action:none;user-select:none;-webkit-user-select:none">Hold to rev</button></div></div></section>
  <section class="band"><div class="wrap split"><h2>Guess the engine</h2><div><p id="g-t">Hear an engine, name its layout. Five rounds.</p><div class="row" id="g-b" style="margin-top:16px"><button class="btn" id="g-go">Play</button></div></div></div></section>
  <section class="band"><div class="wrap"><h2>${ALL.length} engines</h2><div class="pick" id="s-pick">${ALL.map(b => `<button data-s="${b.id}"><b>${esc(b.name)}</b><span>${nf(b.cc)} cc, ${layout(b.eng).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}</span>${fire(b.eng)}</button>`).join('')}</div><p class="src">These are synthesised, not recorded. Each bang is placed at the crank angle where that engine really fires and shaped by its size, so the rhythm is right even where the tone is a likeness. One full cycle is two turns of the crank, 720 degrees.</p></div></section>`;
    const why = b => {
      const e = b.eng,
        f = e.fire;
      return e.two
        ? 'Fires every single turn instead of every second one, which is why a small two-stroke sounds twice as busy as it is.'
        : f.length === 1
          ? 'One bang every two turns, then a long gap. That gap is the thump. The bigger the cylinder and the longer the stroke, the lazier it sounds.'
          : f.length === 3
            ? 'Three evenly spaced bangs, 240 degrees apart. Between a growl and a howl.'
            : f[1] === 270
              ? 'Two bangs 270 degrees apart, then a 450 degree rest. The uneven gap is what makes a parallel twin sound like a V-twin.'
              : f[1] === 315
                ? 'Bang, 315 degrees, bang, 405 degrees. That limp is the potato-potato.'
                : f[1] === 360
                  ? 'Two evenly spaced bangs. The cylinders punch in opposite directions, so it is smooth and flat-toned.'
                  : f[1] === 90
                    ? 'Bangs in two close pairs, so four cylinders play like an angry twin.'
                    : 'Four even bangs, one every half turn. At high revs they blur into one note.';
    };
    const setS = b => {
      sel = b;
      $('#s-n').textContent = b.name;
      $('#s-t').textContent = `${layout(b.eng)}, ${b.cc} cc. ${why(b)}`;
      press1($('#s-pick'), 's', b.id);
      if (snd) {
        snd.stop(0.05);
        snd = A.engine(b.eng);
        rpm = b.eng.idle;
      }
    };
    const start = b => {
        if (b) setS(b);
        if (!snd) {
          snd = { set() {}, stop() {} };
          const me = snd;
          A.hit('crank');
          rpm = 300;
          setTimeout(() => {
            if (snd === me) {
              snd = A.engine(sel.eng);
              rpm = sel.eng.idle;
            }
          }, 450);
        }
        $('#s-on').textContent = 'Stop engine';
      },
      stop = () => {
        snd && snd.stop();
        snd = null;
        const b = $('#s-on');
        if (b) b.textContent = 'Start engine';
      };
    $('#s-on').onclick = () => (snd ? stop() : start());
    $('#s-th').oninput = e => {
      thr = e.target.value / 100;
      if (!snd && thr) start();
    };
    const rv = $('#s-rev');
    rv.onpointerdown = e => {
      e.preventDefault();
      try {
        rv.setPointerCapture(e.pointerId);
      } catch {}
      held = true;
      if (!snd) start();
    };
    rv.onpointerup = rv.onpointercancel = rv.onlostpointercapture = () => (held = false);
    rv.onkeydown = e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        held = true;
        if (!snd) start();
      }
    };
    rv.onkeyup = () => (held = false);
    rv.oncontextmenu = e => e.preventDefault();
    $('#s-pick').onclick = e => {
      const b = e.target.closest('[data-s]');
      if (!b) return;
      if (game) endG();
      start(ALL.find(x => x.id === b.dataset.s));
      scrollTo({ top: 0, behavior: S.reduce ? 'auto' : 'smooth' });
    };
    const kinds = [...new Set(ALL.map(b => layout(b.eng)))];
    let round = 0,
      score = 0,
      ans,
      auto = 0;
    const endG = () => {
      game = null;
      auto = 0;
      $('#g-t').textContent = 'Hear an engine, name its layout. Five rounds.';
      $('#g-b').innerHTML = '<button class="btn" id="g-go">Play again</button>';
      $('#g-go').onclick = play;
    };
    const next = () => {
        const k = kinds[(Math.random() * kinds.length) | 0],
          pool = ALL.filter(b => layout(b.eng) === k),
          b = pool[(Math.random() * pool.length) | 0];
        ans = k;
        if (snd) snd.stop(0.05);
        snd = A.engine(b.eng);
        game = b;
        sel = b;
        rpm = b.eng.idle;
        auto = performance.now();
        $('#s-n').textContent = 'What is this?';
        $('#s-t').textContent = 'Listen to the rhythm at idle, then how it blurs as it revs.';
        press1($('#s-pick'), 's', '');
        const o = [
          k,
          ...kinds
            .filter(x => x !== k)
            .sort(() => Math.random() - 0.5)
            .slice(0, 3),
        ].sort(() => Math.random() - 0.5);
        $('#g-t').textContent = `Round ${round + 1} of 5. Score ${score}.`;
        $('#g-b').innerHTML = o.map(x => `<button class="btn ghost" data-a="${esc(x)}">${x}</button>`).join('');
        $$('[data-a]').forEach(
          q =>
            (q.onclick = () => {
              const ok = q.dataset.a === ans;
              score += ok;
              $$('[data-a]').forEach(z => {
                z.disabled = true;
                if (z.dataset.a === ans) z.setAttribute('aria-pressed', true);
              });
              setS2(b);
              $('#g-t').textContent = `${ok ? 'Yes.' : 'Not quite.'} ${b.name}: ${ans.toLowerCase()}. ${why(b)}`;
              round++;
              const m = document.createElement('button');
              m.className = 'btn';
              m.textContent = round < 5 ? 'Next' : 'Finish';
              m.onclick = () => {
                if (round < 5) next();
                else {
                  stop();
                  const s = score;
                  endG();
                  $('#g-t').textContent =
                    `${s} of 5. ${s === 5 ? 'Every one right.' : 'Tip: singles leave long gaps, fours blur into one note.'}`;
                }
              };
              $('#g-b').append(m);
            }),
        );
      },
      setS2 = b => {
        $('#s-n').textContent = b.name;
        $('#s-t').textContent = `${layout(b.eng)}, ${b.cc} cc.`;
        press1($('#s-pick'), 's', b.id);
      },
      play = () => {
        round = score = 0;
        $('#s-on').textContent = 'Stop engine';
        next();
      };
    $('#g-go').onclick = play;
    const D = $('#dial'),
      Wv = $('#wave'),
      buf = new Float32Array(2048);
    let lt = performance.now();
    const draw = t => {
      raf = requestAnimationFrame(draw);
      if (!D.isConnected) return;
      const dt = Math.min(0.05, (t - lt) / 1000);
      lt = t;
      let th = held ? 1 : thr;
      if (game && auto) {
        const a = ((t - auto) / 1000) % 5;
        th = a < 1.6 ? 0 : a < 3.2 ? 0.75 : 0;
      }
      const e = sel.eng,
        tgt = snd ? e.idle + th * (e.red - e.idle) * 0.985 : 0;
      rpm += (tgt - rpm) * (1 - Math.exp(-dt * (tgt > rpm ? 2.6 : 2)));
      if (snd) snd.set(Math.max(200, rpm + Math.sin(t / 80) * e.idle * 0.02 * (1 - th)), th, vol);
      if (Math.round(t) % 3 === 0 || S.reduce) $('#s-r').textContent = nf(Math.round(rpm / 10) * 10);
      ph = (ph + dt * Math.min(220 + rpm * 0.06, 900) * (snd ? 1 : 0)) % 720;
      const px = Math.min(devicePixelRatio, 2),
        s = D.clientWidth * px;
      if (D.width !== s) D.width = D.height = s;
      const c = D.getContext('2d');
      c.clearRect(0, 0, s, s);
      c.save();
      c.translate(s / 2, s / 2);
      const R = s * 0.44;
      c.strokeStyle = 'rgba(255,255,255,.35)';
      c.lineWidth = s * 0.006;
      c.beginPath();
      c.arc(0, 0, R, 0, 7);
      c.stroke();
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * 6.2832 - 1.5708,
          l = i % 12 === 0 ? 0.07 : 0.03;
        c.beginPath();
        c.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        c.lineTo(Math.cos(a) * R * (1 - l), Math.sin(a) * R * (1 - l));
        c.stroke();
      }
      c.fillStyle = 'rgba(237,237,235,.6)';
      c.font = `400 ${s * 0.034}px Archivo,sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      [
        [0, '0°'],
        [180, '180°'],
        [360, '360°'],
        [540, '540°'],
      ].forEach(([d, l]) => {
        const a = (d / 720) * 6.2832 - 1.5708;
        c.fillText(l, Math.cos(a) * R * 1.0 + (d % 360 ? Math.sign(Math.cos(a)) * s * -0.075 : s * 0.075), Math.sin(a) * R * 0.86);
      });
      e.fire.forEach(d => {
        const a = (d / 720) * 6.2832 - 1.5708,
          g = (((ph - d) % 720) + 720) % 720,
          k = snd ? Math.max(0, 1 - g / 110) : 0.25,
          r = s * (0.03 + 0.05 * k);
        c.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * k})`;
        c.beginPath();
        c.arc(Math.cos(a) * R, Math.sin(a) * R, r, 0, 7);
        c.fill();
        if (k > 0.02 && snd) {
          c.fillStyle = `rgba(255,255,255,${0.22 * k})`;
          c.beginPath();
          c.moveTo(0, 0);
          c.arc(0, 0, R * 0.74, a - 0.1, a + 0.16);
          c.fill();
        }
      });
      const a = (ph / 720) * 6.2832 - 1.5708;
      c.strokeStyle = '#fff';
      c.lineWidth = s * 0.012;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92);
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(0, 0, s * 0.03, 0, 7);
      c.fill();
      c.restore();
      const w = Wv.clientWidth * px,
        h = 110 * px;
      if (Wv.width !== w) {
        Wv.width = w;
        Wv.height = h;
      }
      const x = Wv.getContext('2d');
      x.clearRect(0, 0, w, h);
      const an = A.analyser();
      if (an) an.getFloatTimeDomainData(buf);
      x.strokeStyle = '#fff';
      x.lineWidth = 2 * px;
      x.beginPath();
      for (let i = 0; i < 700; i++) x.lineTo((i / 700) * w, h / 2 - (an ? buf[Math.floor((i / 700) * 2048)] : 0) * h * 0.8);
      x.stroke();
    };
    setS(sel);
    raf = requestAnimationFrame(draw);
    scope.onLeave(() => {
      cancelAnimationFrame(raf);
      stop();
    });
  },
};
