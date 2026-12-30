/* The packed map as files. They are written into the scripts as text, because some places this site runs in do not let a page
   fetch anything else. Each is fetched when it is needed, once. */
const NET = {
    city: () => import('../../../assets/town/net.bin?inline'),
    delhi: () => import('../../../assets/delhi/net.bin?inline'),
  },
  BLOCKS = {
    ...import.meta.glob('../../../assets/town/b*.bin', { query: '?inline', import: 'default' }),
    ...import.meta.glob('../../../assets/delhi/b*.bin', { query: '?inline', import: 'default' }),
  },
  FOLDER = { city: 'town', delhi: 'delhi' };
const unpack = uri => Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0));
export const fetchNet = async city => unpack((await NET[city]()).default);
export const fetchBlock = async (city, i, j) => {
  const f = BLOCKS[`../../../assets/${FOLDER[city]}/b${i}${j}.bin`];
  return f ? unpack(await f()) : null;
};
