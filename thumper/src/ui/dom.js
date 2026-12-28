/* Small DOM helpers shared by every section. */
export const $ = (q, e = document) => e.querySelector(q),
  $$ = (q, e = document) => [...e.querySelectorAll(q)];
export const main = $('#main');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
  nf = n => Number(n).toLocaleString('en-IN');
export const press1 = (root, attr, v) =>
  $$(`[data-${attr}]`, root).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === String(v)));
export const links = l => l.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ');
let timer;
export const say = text => {
  const e = $('#toast');
  e.textContent = text;
  e.className = 'on';
  clearTimeout(timer);
  timer = setTimeout(() => (e.className = ''), 3200);
};
export const hush = () => {
  clearTimeout(timer);
  $('#toast').className = '';
};
