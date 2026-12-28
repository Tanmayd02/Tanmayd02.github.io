/* Handles for the browser tests: window.__t. Not used by the site itself. */
export const debug = {};
export const expose = (name, get) => Object.defineProperty(debug, name, { get, configurable: true, enumerable: true });
if (typeof window !== 'undefined') window.__t = debug;
