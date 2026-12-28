/* A frame loop with reasons to stop. It runs only while every reason given allows it, and when it is stopped
   no frame is queued, so an idle page costs nothing. */
export function createLoop(draw, win = globalThis) {
  const gate = { view: false };
  let raf = 0,
    last = 0;
  const open = () => Object.values(gate).every(Boolean);
  const frame = now => {
    raf = win.requestAnimationFrame(frame); // queued first, so an error in one frame does not end the view
    const ms = now - last;
    last = now;
    draw(Math.min(0.05, Math.max(0, ms) / 1000 || 0.016), now / 1000, ms);
  };
  return {
    allow(reason, yes) {
      gate[reason] = !!yes;
      if (open() && !raf) {
        last = win.performance.now(); // time spent stopped must not arrive as one big step
        raf = win.requestAnimationFrame(frame);
      } else if (!open() && raf) {
        win.cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    get running() {
      return raf !== 0;
    },
  };
}
