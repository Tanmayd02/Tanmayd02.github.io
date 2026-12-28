/* Turns the raw .glb files that Blender writes into the ones the site ships: npm run models [bike]
   1. python tools/models/export.py <bike>     makes tools/models/<bike>/.raw (needs Blender's Python module)
   2. npm run models <bike>                    checks, compresses and writes src/assets/models/<bike>
   A file that does not match its manifest is refused, with every reason listed. */
import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { checkContents, checkManifest } from '../src/models/manifest.js';

const root = fileURLToPath(new URL('..', import.meta.url)),
  bike = process.argv[2] || 'cb350rs',
  from = process.env.RAW || `${root}tools/models/${bike}/.raw`,
  to = process.env.OUT || `${root}src/assets/models/${bike}`,
  SLIM = [
    { ratio: 0.6, error: 0.0008 },
    { ratio: 0.6, error: 0.0024 },
    { ratio: 0.3, error: 0.014 },
  ],
  NAMES = ['model.glb', 'model.lod1.glb', 'model.lod2.glb'];
await mkdir(to, { recursive: true });
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .setLogger(new Logger(Logger.Verbosity.ERROR))
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const manifest = JSON.parse(await readFile(`${root}tools/models/${bike}/manifest.json`, 'utf8'));
manifest.files = {};
manifest.stats = {};
let parts = null;
for (const lod of [0, 1, 2]) {
  const raw = `${from}/raw${lod}.glb`;
  if (!existsSync(raw)) continue;
  const doc = await io.read(raw),
    r = doc.getRoot();
  const ids = r
    .listNodes()
    .map(n => n.getName())
    .filter(n => n.startsWith('part.'))
    .map(n => n.slice(5))
    .sort();
  if (parts && ids.join() !== parts.join()) throw new Error(`LOD${lod} does not have the same parts as LOD0`);
  parts = ids;
  /* the baked shadow, one picture for the whole bike, on the second set of coordinates */
  if (existsSync(`${from}/ao${lod}.png`)) {
    const png = await sharp(`${from}/ao${lod}.png`).toColourspace('srgb').png().toBuffer();
    const t = doc.createTexture('ao').setImage(png).setMimeType('image/png');
    for (const m of r.listMaterials()) {
      m.setOcclusionTexture(t).setOcclusionStrength(1);
      m.getOcclusionTextureInfo().setTexCoord(1);
    }
  }
  await doc.transform(
    dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), // never materials: tank and panels start out the same colour but are painted apart
    prune({ keepExtras: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 66, slots: /occlusion/ }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      quality: 88,
      slots: /normal|baseColor/,
      resize: lod ? [256, 256] : [512, 512],
    }),
    weld(),
    /* drops triangles that change nothing you can see: `error` is how far a surface may move, as a share of its size */
    simplify({ simplifier: MeshoptSimplifier, ...SLIM[lod], lockBorder: false }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 9, quantizeTexcoord: 13 }),
  );
  const bytes = await io.writeBinary(doc);
  manifest.files['lod' + lod] = NAMES[lod];
  manifest.parts = parts;
  const names = r.listNodes().map(n => n.getName()),
    mats = r.listMaterials().map(m => m.getName()),
    bad = [...checkManifest(manifest), ...checkContents(manifest, names, mats)];
  if (bad.length) {
    console.error(`${bike} LOD${lod} refused:\n  ` + bad.join('\n  '));
    process.exit(1);
  }
  await writeFile(`${to}/${NAMES[lod]}`, bytes);
  let tri = 0,
    draws = 0;
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives()) {
      tri += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
      draws++;
    }
  manifest.stats['lod' + lod] = {
    triangles: tri,
    draws,
    bytes: bytes.length,
    gzip: gzipSync(Buffer.from(bytes).toString('base64')).length,
  };
  console.log(`LOD${lod}: ${parts.length} parts, ${tri} triangles, ${draws} draw calls, ${(bytes.length / 1024).toFixed(0)} kB`);
}
await writeFile(`${to}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
if (await stat(`${root}tools/models/${bike}/sources.json`).catch(() => 0))
  await copyFile(`${root}tools/models/${bike}/sources.json`, `${to}/sources.json`);
