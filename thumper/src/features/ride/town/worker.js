/* Builds squares of town beside the page, so the picture never waits for it. */
import { createBuilder, handover } from './build.js';
import { readBlock, readNet } from './data.js';
import { createNet } from './net.js';

let builder = null,
  net = null;
const blocks = new Map();
onmessage = async ({ data }) => {
  const { type } = data;
  if (type === 'net') {
    net = await createNet(readNet(data.bytes));
    builder = createBuilder({
      net,
      block: (i, j) => blocks.get(i * 100 + j) || null,
      places: data.places,
      marks: data.marks,
      zones: data.zones,
    });
    postMessage({ type: 'ready' });
  } else if (type === 'block') {
    blocks.set(data.i * 100 + data.j, data.bytes ? readBlock(data.bytes, data.i, data.j, net.map) : null);
  } else if (type === 'cell') {
    try {
      const it = builder.build(data.cx, data.cz, data.near);
      let r;
      do r = it.next();
      while (!r.done);
      postMessage({ type: 'cell', id: data.id, cell: r.value }, handover(r.value));
    } catch (e) {
      postMessage({ type: 'cell', id: data.id, cell: null }); // that square stays empty; the ride goes on
      throw e;
    }
  }
};
