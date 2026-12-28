/* A speed test in progress. It lives in this tab only, and survives the page being reloaded or thrown out by the phone. */
const KEY = 'thumper-test';
const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export const underway = () => read()?.v === 1;
export const progress = () => read();
export const note = s => {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify({ v: 1, ...s }));
    else sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
};
