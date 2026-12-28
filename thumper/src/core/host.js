/* What the page around us offers. Inside Claude, saving and the assistant go through its own calls.
   On GitHub Pages neither exists, so files download normally and the manual answers from stored data. No keys live here. */
import { say } from '../ui/dom.js';
const ask = name => (window.claude?.use ? window.claude.use(name).catch(() => null) : null);
export const inClaude = () => !!window.claude?.use;
export const caps = { dl: ask('downloads'), ai: ask('sample') };
export async function save(filename, blob) {
  const inC = !!window.claude?.use;
  if (inC) {
    const d = await Promise.race([caps.dl, new Promise(r => setTimeout(() => r(null), 4000))]);
    if (!d) return say('Saving files is not available in this view.');
    try {
      await d.save({ filename, data: blob });
      say('Saved.');
    } catch (e) {
      if (e.code !== 'declined') say('That did not save. Try again in a moment.');
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
