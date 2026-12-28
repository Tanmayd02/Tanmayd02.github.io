# Thumper Milestone 3 — High-Fidelity Motorcycle Model Pipeline

**Status:** Proposed design  
**Target branch:** `feature/milestone-3-model-pipeline`  
**Pilot motorcycle:** Honda CB350RS (Rebel Red)  
**Runtime:** Three.js / GLB  
**Current baseline:** Thumper 2.0, Milestones 1 and 2 complete

---

## 1. Purpose

Milestone 3 replaces the current mostly procedural, engineering-shaped motorcycle geometry with a hybrid, asset-based model pipeline. The result must look substantially more like the real production motorcycle while retaining Thumper's existing interactions:

- Three-stage take-apart and reassembly.
- Named parts tree, hide/show-only, and component selection.
- Transparent covers and internal inspection.
- Seven paint areas and four finish types.
- On-bike measurements and component facts.
- Future Anatomy Lab, Engineering Lab and ride-simulator reuse.

The goal is not to create a single beautiful static render. It is to create a maintainable, measurable and interactive motorcycle asset that can be used by several features.

## 2. Product principles

1. **Recognisable first:** silhouette, stance, proportions, tank, seat, wheels, lights and exhaust must identify the exact model and variant.
2. **Mechanical second:** important assemblies must be separate, named objects with meaningful pivots and assembly relationships.
3. **Truthful data:** public specifications, estimated values and visual approximations must be labelled separately. Do not imply OEM CAD accuracy.
4. **Interactive by design:** geometry must be authored for inspection, paint, exploded views and future animation—not merely for a beauty render.
5. **One pipeline, many bikes:** asset conventions and runtime interfaces are shared; each motorcycle keeps its own geometry and metadata.
6. **Graceful fallback:** if a detailed asset fails to load, the existing procedural model remains available.

## 3. Scope and rollout

### Pilot: Honda CB350RS

Build and validate one complete high-fidelity CB350RS asset before converting the other motorcycles. Use the Rebel Red variant as the visual target.

### Expansion order

1. Honda CB350RS — complete pilot and pipeline validation.
2. Royal Enfield Meteor 350 — second asset validates cruiser proportions and different component packaging.
3. Triumph Scrambler 400 X — third asset validates a different engine/chassis/exhaust layout.
4. H'ness CB350, Classic 350, Bullet 350, Hunter 350 and Speed 400 — migrate using the proven pipeline, prioritised by available references and licensed assets.

Do not promise identical detail for every bike until the source assets and reference quality are known. A consistent, honest lower-detail model is better than invented mechanical detail.

### In scope

- High-quality exterior bodywork and major mechanical assemblies.
- Separate geometry for inspectable components.
- GLB export and runtime loading.
- Part-name mapping to current Thumper IDs.
- Asset manifest, source attribution and specification provenance.
- LODs, texture budgets and loading fallbacks.
- Automated asset validation and browser regression tests.

### Out of scope for this milestone

- Full engineering-grade CAD or manufacturing tolerances.
- OEM-certified internal engine geometry.
- A physically validated suspension/tyre simulator.
- Full animation of every internal mechanism.
- Building all eight high-detail assets before the pilot is accepted.

---

## 4. What a finished motorcycle model contains

Use an assembly hierarchy rather than one merged mesh. Target approximately 80–140 selectable objects for the pilot, depending on source geometry. This is a target, not a reason to split every bolt into a separate draw call.

| Assembly | Important inspectable parts |
|---|---|
| Bodywork | fuel tank, cap, side panels, seat, pillion seat, mudguards, guards |
| Front end | fork legs, gaiters, triple clamp, handlebar, grips, levers, mirrors, headlamp |
| Front wheel | rim, tyre, hub, spokes/alloy structure, disc, caliper, axle |
| Rear wheel | rim, tyre, hub, disc, caliper, axle |
| Rear suspension | swingarm, shocks, linkage where applicable |
| Drive | chain, front sprocket, rear sprocket, chain guard |
| Engine | head, cylinder, crankcase, covers, starter, visible cooling components |
| Engine internals | piston, conrod, crankshaft, valves, camshaft, clutch and gearbox parts only when supported by reliable references |
| Exhaust | header, heat shield, silencer |
| Fuel and air | airbox, filter, throttle body/injection components, fuel pump where applicable |
| Chassis | main frame, subframe, side stand, foot pegs, pedals |
| Electrical | battery, ECU, horn, indicators, instrument cluster, visible cable runs |

**Important:** the existing assembly list in `src/data/assemblies.js` is the current interaction contract. Reuse its part IDs wherever possible. If a real model contains a component not represented there, add it deliberately with a stable ID and update the parts tree, assembly data and tests together.

A component can be visually detailed without being a separate object if it does not need independent selection, paint, animation or hiding. Use material regions for bolts, seams and small trim details where appropriate.

## 5. Asset production workflow

### Recommended tools

- **Blender:** primary modelling, cleanup, UVs, material authoring, pivots, LOD creation and GLB export.
- **Three.js:** browser rendering, selection, exploded views, material changes and animation.
- ** glTF / GLB:** delivery format for runtime assets.
- **Image editor:** reference-board preparation and texture cleanup.
- **Git LFS or a separate asset store:** consider for large binary source files if repository size grows. Keep lightweight manifests and source code in the repository.

Do not commit unlicensed Sketchfab downloads or scraped manufacturer assets. Obtain explicit redistribution rights for any third-party model. If the licence is unclear, request permission or build the model from permitted references.

### Step A — Reference pack

For the exact bike and variant, collect:

- Official manufacturer specification page and owner/maintenance manual.
- Front, rear, left, right, top and three-quarter photographs.
- Close-ups of tank, badges, seat, headlamp, wheels, brakes, engine, exhaust and instruments.
- Publicly documented dimensions: overall length/width/height, wheelbase, seat height, ground clearance, tyre sizes and wheel sizes.
- Variant-specific colour and trim references.

Create `assets/models/<bike-id>/references/README.md` listing each source, URL, date checked, permitted use and what it supports. Keep reference photos outside the runtime bundle unless their licence permits redistribution.

Create a measurement sheet in millimetres. Record each value with a source and confidence label:

- `verified`: directly stated by a reliable manufacturer source.
- `derived`: calculated from verified dimensions or clearly measured references.
- `estimated`: inferred from photographs or secondary information.
- `unknown`: not sufficiently supported.

Never present an estimate as a manufacturer specification.

### Step B — Blockout and proportions

In Blender:

1. Set scene units to metric and model in metres.
2. Establish the ground plane, wheel centres, tyre radii, wheelbase and steering axis from documented dimensions.
3. Build a low-poly silhouette: wheels, frame, tank, seat, fork, swingarm, engine envelope and exhaust.
4. Check front, side, rear and three-quarter views against the reference pack.
5. Confirm stance, tyre diameter, seat/tank relationship and overall proportions before adding detail.

**Gate 1:** the motorcycle must be recognisable from its silhouette and match the published dimensions within the agreed modelling tolerance. Do not proceed to small details while the stance is wrong.

### Step C — Primary geometry

Model the visible production shapes in this order:

1. Wheels and tyres.
2. Frame, fork, swingarm and suspension.
3. Engine exterior and major covers.
4. Tank, seat, side panels and mudguards.
5. Headlamp, indicators, mirrors and instruments.
6. Exhaust and heat shields.
7. Controls, foot pegs, pedals and stands.

Use bevels, weighted normals and supporting loops intentionally. Avoid excessive subdivision on parts that are mostly cylindrical or hidden. Use curves or instanced geometry for hoses, cables, spokes and repeated fasteners where they are actually visible.

### Step D — Mechanical detail

Add detail in tiers:

- **Tier 1:** all major visible parts and correct overall silhouette.
- **Tier 2:** fasteners, welds, fins, castings, brake details, chain links, tread, cable routing and surface seams.
- **Tier 3:** internal engine components and moving mechanisms, only when credible references exist and the Anatomy Lab needs them.

The pilot should prioritise a convincing exterior and a mechanically coherent set of inspectable major assemblies. Do not spend days modelling an internal gearbox that is not visible and has no trustworthy source.

### Step E — Materials and UVs

Use glTF-compatible PBR materials:

- Painted metal: metallic clear-coated appearance where supported; keep the paint area independently addressable.
- Brushed/polished metal: controlled roughness and metallic values.
- Rubber: dark, mostly non-metallic material with subtle roughness variation.
- Glass/lenses: transparent or translucent treatment with conservative transmission.
- Seat: textured matte material.
- Chrome: metallic, but avoid mirror-like values that make the bike unreadable in the studio.

Keep the current paint feature working by assigning stable material names or paint-area metadata for tank, panels, guards, rims, calipers and other supported areas. A material should not be shared across two areas that users are expected to paint independently.

Use 2K textures for hero close-ups only when needed; prefer 1K or smaller for secondary assets. Bake fine detail into normal/roughness maps rather than creating unnecessary geometry.

### Step F — Pivots and assembly structure

Set each selectable object origin to a sensible mechanical pivot or centre. Keep the whole motorcycle aligned to one documented coordinate convention:

- +Y = up.
- +X = bike's right.
- +Z = forward.
- Units = metres.

The existing code may use a different Three.js orientation internally. Confirm the current scene convention before exporting; if the runtime convention differs, convert once in the asset adapter rather than mixing coordinate systems across assets.

Use named parent groups for assemblies and stable part IDs for selectable meshes. Do not rely on Blender's autogenerated names such as `Cube.041`.

### Step G — Export and optimise

Export GLB with:

- Correct transforms and applied scale.
- Embedded or correctly referenced PBR textures.
- Stable node names and hierarchy.
- No cameras/lights unless specifically required.
- No hidden modelling junk or duplicate meshes.
- LOD0, LOD1 and LOD2 where useful.

Suggested starting budgets for the CB350RS pilot (validate on real devices):

| Level | Intended use | Approximate triangle budget |
|---|---|---:|
| LOD0 | Selected bike / close inspection | 100k–180k |
| LOD1 | Normal garage view | 45k–80k |
| LOD2 | Small cards / distant views | 12k–25k |

These are initial budgets, not hard limits. A clean 70k model can look better than a poorly built 180k model. Profile actual draw calls, GPU memory, download size and frame rate.

Use mesh compression and KTX2 texture compression only after verifying browser support and the existing Vite/Three.js loader setup. Keep the uncompressed authoring source outside the runtime path.

---

## 6. Naming contract and asset manifest

### Stable part IDs

Map Blender node names to existing application IDs. Recommended convention:

- Mesh node: `part.fuel-tank`
- Assembly node: `assembly.body`
- Optional detail mesh: `detail.fuel-tank.badge`
- Material: `mat.paint.rebel-red`, `mat.rubber.tyre`, etc.

The runtime strips the `part.` prefix and resolves the remaining ID against the existing data. Do not rename an ID casually after UI and tests depend on it.

### Proposed asset layout

```text
src/assets/models/
  cb350rs/
    model.glb
    model.lod1.glb
    model.lod2.glb
    manifest.json
    sources.json
  meteor350/
    ...
  scrambler400x/
    ...
```

If binary assets make the source bundle or Git history too large, move large files to Git LFS or a versioned asset host while preserving the same manifest interface.

### Example manifest

```json
{
  "id": "cb350rs",
  "displayName": "Honda CB350RS",
  "variant": "Rebel Red",
  "assetVersion": 1,
  "format": "glb",
  "units": "metres",
  "coordinateSystem": {
    "up": "+Y",
    "forward": "+Z",
    "right": "+X"
  },
  "files": {
    "lod0": "model.glb",
    "lod1": "model.lod1.glb",
    "lod2": "model.lod2.glb"
  },
  "paintAreas": ["tank", "panel", "guard", "rim", "caliper"],
  "parts": ["fuel-tank", "seat", "frame", "engine", "front-wheel"],
  "provenance": "sources.json"
}
```

The example is illustrative; the final part list must enumerate all exported selectable IDs.

### Source/provenance record

For each technical fact and each third-party asset, record:

- Claim or asset name.
- Source organisation/creator and URL.
- Publication/version date if available.
- Date accessed.
- Licence/permission and redistribution status.
- Confidence: verified, derived, estimated or unknown.
- Notes about which model variant the information applies to.

---

## 7. Runtime integration with the current codebase

Current relevant areas:

- `src/models/bikes.js` builds and caches each bike.
- `src/models/procedural/models.js` contains the current procedural model builders.
- `src/data/assemblies.js` defines assembly groups, part IDs and exploded offsets.
- `src/data/facts.js` provides per-part facts.
- `src/features/garage/scene.js` owns the Three.js garage scene.
- `src/features/garage/explode.js` calculates exploded positions.
- `src/features/garage/panels.js` drives the parts tree and inspection controls.
- `src/features/garage/looks.js` handles material appearance.

### Adapter strategy

Do not rewrite the garage around GLB. Introduce a model loader behind the existing `bike(id)` interface.

Both procedural and GLB models should expose a common contract:

```js
{
  root,                 // THREE.Group added to the scene
  setPaint(paintState), // existing paint controls
  getPart(partId),      // stable part lookup
  parts,                // Map<partId, THREE.Object3D>
  dispose()             // release geometries, materials and textures
}
```

The adapter should:

1. Load the manifest and selected GLB.
2. Traverse the scene once and index nodes by stable part ID.
3. Validate required IDs against the assembly data.
4. Preserve parent/child relationships and pivots.
5. Apply current saved paint state.
6. Expose the same methods as the procedural model.
7. Dispose resources when the asset is evicted by the existing asset cache.

Use the procedural model as a fallback when the GLB is unavailable or fails validation. A failed model should not take down the garage.

### Exploded view

The current `assemblies.js` stores assembly offsets and part membership. Preserve this as the source of truth for the first implementation.

- Assembly stage: move assembly root groups.
- Individual-part stage: move each part using deterministic offsets.
- Reassembly: restore authored transforms, not accumulated deltas.
- Parent/child rule: do not apply the same displacement to both a parent and its child.
- Hidden parts: retain their original transform and visibility state.

For a complex asset, add optional per-bike override offsets in its manifest or a dedicated data file. Do not hardcode bike-specific exceptions inside the generic explode algorithm.

### Selection and paint

- Raycast against selectable meshes only.
- Resolve a hit to the nearest ancestor with a `partId`.
- Detail meshes inherit their parent part selection unless explicitly selectable.
- Paint by semantic paint-area metadata, not by fragile mesh index.
- Preserve current hold-to-compare and saved paint behaviour.

### Loading experience

- Show the existing garage shell immediately.
- Load LOD1 for initial display where possible.
- Upgrade to LOD0 for close inspection.
- Keep the previous bike visible until the next asset is ready, then use the existing transition.
- Show a recoverable fallback message if the detailed model fails.
- Avoid loading all eight high-detail models at once.

---

## 8. Data quality and engineering accuracy

A detailed visual model does not automatically make the engineering data accurate.

Keep three distinct layers:

1. **Geometry:** the visible shape and component placement.
2. **Specifications:** published values such as bore, stroke, wheelbase, tyre size and brake dimensions.
3. **Behaviour:** physical simulation values such as mass distribution, torque curve, suspension response and gearing.

Each layer has its own source and confidence. A public brochure may establish engine capacity and wheelbase but not internal gear geometry or suspension damping.

For safety-critical maintenance or repair facts, link to the applicable owner's/service manual and clearly label any missing information. Never infer torque settings, clearances or service procedures from appearance alone.

---

## 9. Quality gates and acceptance criteria

### Gate A — Visual fidelity

- Correct model and variant.
- Recognisable silhouette from all four principal views.
- Major dimensions documented and checked.
- Tank, seat, wheels, lamps, engine envelope and exhaust match references.
- No obvious intersections, floating parts or incorrect mirrored geometry.

### Gate B — Component structure

- Every required part ID resolves.
- Parts tree selection highlights the correct mesh.
- Hide/show-only works.
- Exploded view works at assembly and individual-part stages.
- Reassembly returns to the exact original transforms.
- Glass/transparent-cover mode still reveals the intended parts.

### Gate C — Materials

- Paint areas remain independently addressable.
- Four existing finishes still work.
- No missing textures or broken transparency.
- Materials remain readable under the current studio lighting.

### Gate D — Performance and compatibility

- Asset loads without console errors.
- LOD transition does not visibly pop in a distracting way.
- No unbounded GPU resource growth when switching bikes.
- Test desktop Chrome and at least one mobile device.
- Test Safari and Firefox before declaring the asset production-ready.
- Record download size, GPU memory estimate, draw calls and frame rate on test hardware.

### Gate E — Regression

Run:

```bash
npm run check
npm test
npm run build
npm run test:e2e
npm run verify
```

Add tests for manifest parsing, missing/duplicate part IDs, paint-area mapping, fallback loading, disposal and transform restoration. Existing tests must continue to pass.

---

## 10. Implementation plan

| Phase | Work | Deliverable | Exit condition |
|---|---|---|---|
| 0. Audit | Confirm current coordinate convention, IDs, model loader and asset limits | Model contract and reference checklist | No unresolved integration assumptions |
| 1. References | Build CB350RS source pack and dimension sheet | `references/README.md`, measurement sheet | Sources and uncertainty recorded |
| 2. Blockout | Model correct stance and proportions | Low-poly GLB | Visual/dimension review passed |
| 3. Exterior | Build bodywork, wheels, chassis, engine exterior and exhaust | Pilot LOD0 model | Visual review passed |
| 4. Component map | Name parts, set pivots, map assembly IDs | Component manifest | All required IDs validate |
| 5. Materials | UVs, PBR materials and paint regions | Textured pilot model | Existing paint feature passes |
| 6. Runtime | GLB adapter, fallback, cache and LOD handling | Integrated garage pilot | Existing garage interactions pass |
| 7. Optimise | Compress, profile and test real devices | Performance report | Device targets agreed and met |
| 8. Expand | Repeat pipeline for Meteor and Scrambler | Three featured high-fidelity bikes | Same acceptance suite passes |

### Indicative effort

For one pilot motorcycle, assuming one capable Blender modeller and one developer, access to good references and no major licensing delay:

- Reference research and measurement: 1–3 days.
- Blockout and proportion review: 2–4 days.
- Exterior and major assemblies: 5–10 days.
- Component mapping and pivots: 2–4 days.
- Materials, UVs and optimisation: 2–4 days.
- Runtime integration and testing: 3–6 days.

**Indicative total: 15–31 working days for the pilot.** This is a planning range, not a delivery commitment. Detailed internal geometry, unavailable references or licensing negotiations can extend it substantially. A solo developer/modeler should plan for a longer schedule.

---

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| No redistributable high-detail model exists | Build from permitted references or commission an original model; do not use unclear licences |
| Visual model looks accurate but dimensions are wrong | Gate the blockout against a sourced measurement sheet |
| GLB node names do not match current parts data | Validate the manifest and fail with a useful report |
| Exploded view breaks due to nested transforms | Store authored transforms and move assembly roots only once |
| Paint controls stop working | Use semantic paint-area metadata and regression tests |
| Asset is too heavy for mobile | LODs, texture compression, mesh optimisation and device profiling |
| False mechanical claims | Keep geometry, specifications and simulation data separate with provenance |
| Procedural model is removed too early | Retain it as a fallback until the GLB passes all acceptance gates |

---

## 12. First sprint — exact tasks

1. Create a CB350RS reference pack for the Rebel Red variant.
2. Confirm the existing Three.js coordinate convention and the actual part IDs used by the current procedural model.
3. Export a small Blender test model containing a tank, wheel and frame with stable names.
4. Load that test GLB through a new adapter without changing the garage UI.
5. Prove selection, hide/show, paint and exploded/reassembly behaviour.
6. Only after the adapter works, start the complete CB350RS model.
7. Keep the work on this feature branch and open a pull request for review before merging to `main).

**First sprint is complete when a small test GLB can replace the corresponding procedural geometry without breaking existing garage interactions.** This validates the pipeline before investing in a full motorcycle asset.

## 13. Definition of done

Milestone 3 is complete when:

- The CB350RS pilot meets visual, component, material and performance gates.
- The GLB loader and procedural fallback share one stable interface.
- Existing garage interactions work against the asset.
- Model sources, licences and specification confidence are documented.
- The process is repeatable for the Meteor 350 and Scrambler 400 X.
- Tests and a real-device performance report are attached to the milestone review.

**Recommended immediate decision:** approve the CB350RS as the pilot, confirm the asset licensing route, and build the small GLB integration proof before producing the full model.
