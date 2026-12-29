/* The packed map as files. They are written into the scripts as text, because some places this site runs in do not let a page
   fetch anything else. Each is fetched when it is needed, once. */
const NET = () => import('../../../assets/town/net.bin?inline'),
  BLOCKS = import.meta.glob('../../../assets/town/b*.bin', { query: '?inline', import: 'default' });
const unpack = uri => Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0));
export const fetchNet = async () => unpack((await NET()).default);
export const fetchBlock = async (i, j) => {
  const f = BLOCKS[`../../../assets/town/b${i}${j}.bin`];
  return f ? unpack(await f()) : null;
};
