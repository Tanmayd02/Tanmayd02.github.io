/* Everything under the studio: verdict, owner reports, story, sales and the 3D files. */
import { BIKES, SALES, REAL } from '../../data/index.js';
import { icon } from '../../ui/icons.js';
import { $, $$, esc, nf, links, say } from '../../ui/dom.js';
import { realBand } from '../../ui/pieces.js';
import { save, inClaude } from '../../core/host.js';
import { hasDetail, madeHow } from '../../models/bikes.js';
import { toGLB, zip, readModel } from '../../models/glb.js';

export function below(id, G) {
  const B = BIKES[id];
  const X = B.extra;
  $('#below').innerHTML =
    `<section class="band"><div class="wrap split"><div><h2>What the ${B.name} is like</h2><p class="lede">${B.verdict}</p></div><div class="two"><div><h3>For it</h3><ul class="lines">${B.good.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h3>Against it</h3><ul class="lines">${B.bad.map(x => `<li>${x}</li>`).join('')}</ul></div></div></div></section>
    ${REAL[id] ? realBand(id) : ''}<section class="band"><div class="wrap split"><h2>How it got here</h2><ul class="story">${B.story.map(([y, h, t]) => `<li><b>${y}</b><div><h3>${h}</h3><p>${t}</p></div></li>`).join('')}</ul></div></section>
    <section class="band"><div class="wrap split"><h2>How it sells</h2><div><p>${SALES.notes[id]}</p><p style="margin-top:12px"><a href="#bikes">Compare with the whole class</a></p><p class="src">Sales: ${links(SALES.src)}. ${X ? 'Specs for this bike are maker figures from general knowledge, not re-checked against a brochure.' : `Specs: ${links(B.src)}.`} The opinions are this site's own.</p></div></div></section>
    <section class="band"><div class="wrap split"><div><h2>The 3D files</h2><p class="lede">${hasDetail(id) ? madeHow(id) || `Modelled by hand from the maker’s published figures and pictures, not scanned. The inside of the engine is simplified, and hidden shapes are estimates.` : 'This bike is drawn from published numbers, not scanned.'} If you have an exact model, load it here and the pull-apart slider works on it too.</p></div><div><div class="row"><button class="btn" id="glbsave">${icon('download')}<span>Download as .glb</span></button><label class="btn ghost" for="glbfile">${icon('upload')}Load a .glb</label><input type="file" id="glbfile" accept=".glb,.gltf,model/gltf-binary" hidden><button class="btn ghost" id="glbclear" hidden>Back to the built-in bike</button></div><ul class="lines" style="margin-top:24px" ${X ? 'hidden' : ''}>${B.glb.map(([a, u, t]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(a)}</a><br><span class="soft">${t}</span></li>`).join('')}</ul></div></div></section>`;
  $$('[data-embed]').forEach(
    b =>
      (b.onclick = () => {
        const f = document.createElement('iframe');
        f.src = b.dataset.embed;
        f.title = b.dataset.name;
        f.allow = 'autoplay; fullscreen; xr-spatial-tracking';
        f.allowFullscreen = true;
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        b.replaceWith(f);
        f.focus();
      }),
  );
  $('#glbsave').onclick = async e => {
    const b = e.currentTarget,
      l = $('span', b);
    b.disabled = true;
    l.textContent = 'Packing the bike';
    await new Promise(r => setTimeout(r, 40));
    try {
      const buf = await toGLB(id),
        n = `${id}.glb`;
      await save(inClaude() ? `${id}-glb.zip` : n, inClaude() ? zip(n, buf) : new Blob([buf], { type: 'model/gltf-binary' }));
    } catch (x) {
      console.error(x);
      say('The model could not be packed on this device');
    }
    b.disabled = false;
    l.textContent = 'Download as .glb';
  };
  $('#glbfile').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    say('Reading ' + f.name);
    try {
      const g = await readModel(f);
      const r = G.custom(g, BIKES[id].spec.len / 1000);
      $('#glbclear').hidden = false;
      $('#view').scrollIntoView({ block: 'center' });
      G.look('three');
      say(
        `Loaded ${nf(r.meshes)} pieces, ${nf(r.tri)} triangles${r.meshes < 4 ? '. It is nearly one solid piece, so it cannot come apart much' : ''}`,
      );
    } catch (x) {
      console.error(x);
      say(x.message?.startsWith('That ') ? x.message : 'That file could not be read. Export it again without Draco compression');
    }
  };
  $('#glbclear').onclick = e => {
    G.clearCustom();
    e.target.hidden = true;
  };
}
