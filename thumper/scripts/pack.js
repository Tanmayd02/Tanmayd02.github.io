/* Packs small models for the site: node scripts/pack.js <raw.glb> [target, from src/assets]. By default the traffic from tools/ride/cars.py;
   the names from tools/models/names.py go to models/names.glb */
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const from = process.argv[2],
  to = fileURLToPath(new URL('../src/assets/' + (process.argv[3] || 'ride/cars.glb'), import.meta.url));
await MeshoptEncoder.ready;
const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.ERROR))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder }),
  doc = await io.readBinary(new Uint8Array(await readFile(from)));
await doc.transform(
  dedup({ propertyTypes: ['Accessor', 'Mesh'] }),
  prune({ keepAttributes: true }),
  weld(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }),
);
await io.write(to, doc);
console.log(to.split('/').pop(), Math.round((await stat(to)).size / 1024), 'kB');
