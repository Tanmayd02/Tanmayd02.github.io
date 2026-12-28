/* What a detailed model has to say about itself, and the checks it must pass before it may replace the drawn one.
   Used by the build script, the tests and the site, so all three agree. */
import { PARTS } from '../data/parts.js';
import { assemblyOf } from '../data/assemblies.js';
import { ZONES } from './procedural/paint.js';

export const LEVELS = ['lod0', 'lod1', 'lod2'];
export const CONFIDENCE = ['verified', 'derived', 'estimated', 'unknown'];

/* returns a list of problems in plain words; an empty list means the manifest is usable */
export function checkManifest(m) {
  const bad = [];
  if (!m || typeof m !== 'object') return ['there is no manifest'];
  for (const k of ['id', 'displayName', 'variant', 'files', 'parts', 'paint', 'schematic']) if (!m[k]) bad.push(`"${k}" is missing`);
  if (bad.length) return bad;
  if (m.format !== 'glb') bad.push(`format is "${m.format}", expected "glb"`);
  if (m.units !== 'metres') bad.push(`units are "${m.units}", expected "metres"`);
  const c = m.coordinateSystem || {};
  if (c.up !== '+Y' || c.forward !== '+Z' || c.right !== '-X')
    bad.push('coordinate system must be +Y up, +Z forward, -X right (the glTF rule)');
  if (!m.files.lod0) bad.push('files.lod0 is missing');
  for (const k in m.files) if (!LEVELS.includes(k)) bad.push(`files.${k} is not a known detail level`);
  const seen = new Set();
  for (const id of [...m.parts, ...m.schematic]) {
    if (seen.has(id)) bad.push(`part "${id}" is listed twice`);
    seen.add(id);
    if (!PARTS[id]) bad.push(`part "${id}" is not in data/parts.js`);
    else if (!assemblyOf[id]) bad.push(`part "${id}" belongs to no assembly`);
  }
  for (const [zone, mats] of Object.entries(m.paint)) {
    if (!ZONES.includes(zone)) bad.push(`paint area "${zone}" does not exist`);
    if (!Array.isArray(mats) || !mats.length) bad.push(`paint area "${zone}" names no material`);
  }
  const once = Object.values(m.paint).flat();
  if (new Set(once).size !== once.length) bad.push('one material is used by two paint areas, so they could not be painted apart');
  return bad;
}

/* names: node names in the file. materials: material names in the file */
export function checkContents(m, names, materials) {
  const bad = [],
    found = names.filter(n => n.startsWith('part.')).map(n => n.slice(5));
  for (const id of new Set(found.filter((x, i) => found.indexOf(x) !== i))) bad.push(`"part.${id}" is in the file twice`);
  for (const id of m.parts) if (!found.includes(id)) bad.push(`"part.${id}" is not in the file`);
  for (const id of new Set(found)) if (!m.parts.includes(id)) bad.push(`"part.${id}" is in the file but not in the manifest`);
  for (const [zone, l] of Object.entries(m.paint))
    for (const n of l) if (!materials.includes(n)) bad.push(`paint area "${zone}" needs the material "${n}", which is not in the file`);
  return bad;
}
