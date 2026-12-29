/* #name -> section. One section is on screen at a time: the old one is always fully closed before the new one opens.
   Sections load on first use; if two are asked for in quick succession, only the last one opens. */
import { createScope } from '../core/lifecycle.js';

/* asked: runs at once when a section is asked for. pause: lets the page show that before the work starts */
export function createRouter({
  sections,
  home,
  outlet,
  asked = () => {},
  pause = null,
  before = () => {},
  after = () => {},
  failed = () => {},
  win = globalThis,
}) {
  const ids = Object.keys(sections),
    ready = {};
  let scope = null,
    current = null,
    ticket = 0;
  const fetchSection = async id => (ready[id] ??= (await sections[id].load()).default);
  const idOf = hash => (ids.includes(hash.replace(/^#/, '')) ? hash.replace(/^#/, '') : home);

  function close() {
    if (!scope) return;
    scope.close();
    ready[current]?.leave?.();
    scope = null;
  }

  async function open(id) {
    const mine = ++ticket;
    let section, error;
    asked(id);
    if (pause) await pause();
    try {
      section = await fetchSection(id);
    } catch (e) {
      error = e;
    }
    if (mine !== ticket) return false;
    close();
    current = id;
    before(id);
    scope = createScope();
    if (!error)
      try {
        section.mount(scope);
      } catch (e) {
        error = e;
        scope.close(); // whatever it managed to start must not stay behind
      }
    if (error) {
      console.error(error);
      outlet.innerHTML = '';
      failed(id, error);
    }
    after(id);
    return !error;
  }

  const onHash = () => open(idOf(win.location.hash));
  let started = false;
  return {
    get current() {
      return current;
    },
    get scope() {
      return scope;
    },
    open,
    idOf,
    preload: () => Promise.allSettled(ids.map(fetchSection)),
    start() {
      if (!started) win.addEventListener('hashchange', onHash);
      started = true;
      return onHash();
    },
    stop() {
      win.removeEventListener('hashchange', onHash);
      started = false;
      ticket++;
      close();
      current = null;
    },
  };
}
