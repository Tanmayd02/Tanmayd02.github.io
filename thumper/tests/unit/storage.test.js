import { describe, expect, it } from 'vitest';
import { createStorage, KEY, VERSION } from '../../src/core/storage.js';

const area = (init = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: k => void m.delete(k),
    key: i => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
    m,
  };
};
const saved = a => JSON.parse(a.getItem(KEY));

describe('saved preferences', () => {
  it('starts empty and returns the fallback', () => {
    const s = createStorage(area());
    expect(s.get('cm', 172)).toBe(172);
    expect(s.version).toBe(VERSION);
  });
  it('carries every version 1 key across and leaves the old ones in place', () => {
    const a = area({
      'thumper-bike': '"meteor350"',
      'thumper-cm': '181',
      'thumper-paint': '{"cb350rs":{"color":"#1c4f9c"}}',
      'thumper-best-ghat-wet': '{"cb350rs":{"t":200,"s":90}}',
      other: 'x',
    });
    const s = createStorage(a);
    expect(s.get('bike')).toBe('meteor350');
    expect(s.get('cm')).toBe(181);
    expect(s.get('paint')).toEqual({ cb350rs: { color: '#1c4f9c' } });
    expect(s.get('best-ghat-wet').cb350rs.t).toBe(200);
    expect(saved(a).v).toBe(VERSION);
    expect(a.getItem('thumper-bike')).toBe('"meteor350"');
    expect(a.getItem('other')).toBe('x');
  });
  it('does not bring old values back after they change', () => {
    const a = area({ 'thumper-cm': '181' });
    createStorage(a).set('cm', 165);
    expect(createStorage(a).get('cm')).toBe(165);
  });
  it('skips one unreadable old value and keeps the rest', () => {
    const s = createStorage(area({ 'thumper-cm': '{oops', 'thumper-bike': '"hness"' }));
    expect(s.get('cm', 172)).toBe(172);
    expect(s.get('bike')).toBe('hness');
  });
  it('backs up a damaged record instead of failing', () => {
    const a = area({ [KEY]: 'not json' });
    expect(createStorage(a).get('cm', 172)).toBe(172);
    expect(a.getItem(KEY + '.broken')).toBe('not json');
  });
  it('does not lower the version of a record from a newer build', () => {
    const a = area({ [KEY]: JSON.stringify({ v: 99, data: { cm: 160 }, extra: 1 }) });
    const s = createStorage(a);
    s.set('bike', 'hness');
    expect(saved(a)).toEqual({ v: 99, data: { cm: 160, bike: 'hness' }, extra: 1 });
  });
  it('keeps what another tab saved', () => {
    const a = area(),
      one = createStorage(a),
      two = createStorage(a);
    one.set('cm', 160);
    two.set('bike', 'hness');
    expect(saved(a).data).toEqual({ cm: 160, bike: 'hness' });
  });
  it('works for the visit when storage is blocked or full', () => {
    const none = createStorage(null);
    none.set('cm', 160);
    expect(none.get('cm')).toBe(160);
    const full = area();
    full.setItem = () => {
      throw new Error('quota');
    };
    const s = createStorage(full);
    expect(s.set('cm', 161)).toBe(false);
  });
  it('hands out copies, so a caller cannot change the record by accident', () => {
    const s = createStorage(area());
    s.set('paint', { a: 1 });
    s.get('paint').a = 2;
    expect(s.get('paint').a).toBe(1);
  });
});
