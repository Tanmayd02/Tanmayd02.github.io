/* When each step of opening the site was done, in milliseconds since the page was asked for. The speed test reports it,
   so a slow start on somebody's phone can be traced to one step. Each step counts once */
export const stages = {};
export const stage = k => (stages[k] ??= Math.round(performance.now()));
