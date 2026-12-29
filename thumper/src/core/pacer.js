/* Watches how long frames take and says what to do about it. No page and no renderer in it, so tests run it alone.

   It looks at the middle one of a short run of frames, not at the average: one long frame is a hiccup that a smaller picture
   would not have prevented, but a run of late ones means the picture is too much. The slower they are, the bigger the step
   down. Going up again is careful, and when a step up turns out to be too much, the next try waits longer. */
const LATE = 23, // a frame later than this is not 60 a second, and hardly 45
  FINE = 18.5,
  GAP = 1500; // longer than this was a tab put aside

export function createPacer({ late = LATE, fine = FINE } = {}) {
  let run = [],
    sum = 0,
    calm = 0, // seconds without a late run
    wait = 6, // how much calm it takes to try a step up
    up = 0; // seconds since the last step up
  const clear = () => ((run = []), (sum = 0));
  return {
    /* how much smaller each side of the picture should be: 0.6 to 0.92, or more than 1 for a step up, or 1 to leave it */
    frame(ms) {
      if (ms > GAP) return (clear(), 1);
      run.push(ms);
      sum += ms;
      /* very late frames are judged after four of them, so that a slow computer is not left waiting */
      if (run.length < 4 || (sum < 450 && run.length < 60)) return 1;
      const mid = run.sort((a, b) => a - b)[run.length >> 1],
        took = sum / 1000;
      clear();
      up += took;
      if (mid > late) {
        if (up < 4) {
          wait = Math.min(120, wait * 2);
          up = 4; // once for every step up
        }
        calm = 0;
        return Math.max(0.6, Math.min(0.92, Math.sqrt(16 / mid)));
      }
      calm = mid < fine ? calm + took : 0;
      if (calm < wait) return 1;
      calm = up = 0;
      return 1.12;
    },
    /* the picture has just changed size: what was measured before says nothing about it */
    clear,
  };
}
