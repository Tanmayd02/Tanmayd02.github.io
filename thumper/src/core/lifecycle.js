/* A scope lives as long as a section is on screen. Anything that outlives a click is registered here, so leaving
   the section always undoes it. Elements inside #main need nothing: they go when the markup goes. */
export function createScope(win = globalThis) {
  let undo = [],
    open = true;
  const add = f => {
    if (open) undo.push(f);
    else f(); // registered after leaving: undo at once
  };
  return {
    get open() {
      return open;
    },
    get size() {
      return undo.length;
    },
    onLeave(...fns) {
      fns.forEach(add);
    },
    listen(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      add(() => target.removeEventListener(type, fn, options));
    },
    timeout(fn, ms) {
      const id = win.setTimeout(fn, ms);
      add(() => win.clearTimeout(id));
      return id;
    },
    observe(observer, target, options) {
      observer.observe(target, options);
      add(() => observer.disconnect());
      return observer;
    },
    close() {
      if (!open) return;
      open = false;
      const list = undo;
      undo = [];
      for (const f of list)
        try {
          f();
        } catch (e) {
          console.error(e);
        }
    },
  };
}
