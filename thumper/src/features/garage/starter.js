/* Start the engine: crank, catch, two blips of the throttle, settle. Returns { on, toggle, stop }. */
import { BIKES } from '../../data/bikes.js';
import * as A from '../../audio/engine.js';

const BLIPS = [
  [0, 0.1],
  [900, 0.9],
  [1250, 0.05],
  [2300, 0.8],
  [2600, 0.05],
  [3200, 0],
];
export function createStarter({ turn, changed }) {
  let snd = null;
  const stop = () => {
    if (!snd) return;
    snd.stop();
    snd = null;
    changed(false);
  };
  const start = id => {
    A.hit('crank');
    const me = (snd = { stop() {} });
    changed(true);
    turn(7);
    setTimeout(() => {
      if (snd !== me) return;
      const s = (snd = A.engine(A.MAIN_SOUND[id])),
        { idle, tRpm } = BIKES[id].spec,
        t0 = performance.now();
      let rpm = idle;
      const f = () => {
        if (snd !== s) return;
        const t = performance.now() - t0,
          th = BLIPS.findLast(b => t >= b[0])[1];
        rpm += (idle + th * tRpm * 0.9 - rpm) * 0.07;
        s.set(rpm + Math.sin(t / 90) * 25, th, 0.9);
        turn((7 * rpm) / idle);
        requestAnimationFrame(f);
      };
      f();
    }, 480);
  };
  return {
    get on() {
      return !!snd;
    },
    toggle: id => (snd ? stop() : start(id)),
    stop,
  };
}
