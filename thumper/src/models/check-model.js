/* Checks an imported file before anything tries to parse it. */
export const MAX_BYTES = 200 * 1024 * 1024;
/* Look at the file before handing it to the parser. Returns 'glb' or 'gltf', or throws with a message to show. */
export function checkModel(name, buf) {
  if (!buf.byteLength) throw new Error('That file is empty.');
  if (buf.byteLength > MAX_BYTES) throw new Error('That file is over 200 MB, too big to open in a browser.');
  const head = new DataView(buf, 0, Math.min(12, buf.byteLength));
  if (buf.byteLength >= 12 && head.getUint32(0, true) === 0x46546c67) {
    if (head.getUint32(4, true) !== 2) throw new Error('That is an old glTF 1 file. Export it again as glTF 2.');
    if (head.getUint32(8, true) > buf.byteLength) throw new Error('That file is cut short. Download it again.');
    return 'glb';
  }
  if (/\.gltf$/i.test(name) && new Uint8Array(buf).find(c => c > 32) === 0x7b) return 'gltf';
  throw new Error('That is not a .glb or .gltf file.');
}
