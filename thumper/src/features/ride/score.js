/* How smooth a ride was, out of 100. Jerk is added up per second, so the score does not depend on the frame rate. */
export const smooth = s =>
  Math.max(
    0,
    Math.min(100, Math.round(100 - (s.jerk / Math.max(20, s.time)) * 70 - s.hits * 15 - s.bott * 1.5 - s.off * 2 - (s.falls || 0) * 25)),
  );
