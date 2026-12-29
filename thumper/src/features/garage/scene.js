/* The garage in 3D: one bike in a studio. Turn it, take it apart, look through it, swap it for another.
   This file knows nothing about buttons or panels; index.js drives it through the object it returns. */
import * as T from 'three';
import { bike, improve, isReady, onChange, ready, showing } from '../../models/bikes.js';
import { disposeObject } from '../../core/assets.js';
import { flight } from '../../core/flight.js';
import { PARTS } from '../../data/parts.js';
import { GLASS, INNER } from '../../data/assemblies.js';
import { seal } from '../../models/seal.js';
import { stage } from '../../core/stages.js';
import * as S from '../../core/stage.js';
import { createStudio } from './studio.js';
import { createLooks } from './looks.js';
import { placeAt, ranks } from './explode.js';

const VIEWS = {
  right: [0, 0.06, 1],
  left: [0, 0.06, -1],
  front: [1, 0.14, 0.12],
  rear: [-1, 0.16, 0.1],
  three: [0.72, 0.26, 0.82],
  top: [0.02, 1, 0.25],
};
const MIDDLE = 0.6, // height the camera looks at
  OUT = 0.42, // seconds for the old bike to leave
  IN = 0.8, // and for the new one to arrive
  PATIENCE = 8, // seconds in the dark for a detailed model before the drawn one goes on instead
  REST = 9; // seconds without a touch before the turntable starts again
const Y = new T.Vector3(0, 1, 0);

export function Garage() {
  S.init();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.05, 60);
  camera.position.set(3.6, 1.35, 4.4);
  const studio = createStudio(scene, camera),
    looks = createLooks(),
    ctl = S.orbit(camera, { enablePan: true, screenSpacePanning: true });
  ctl.target.set(0, MIDDLE, 0);
  ctl.enabled = false;
  const rig = new T.Group(); // what rolls in and out; the bike inside it never moves
  scene.add(rig);
  const burn = new T.Mesh(
    new T.SphereGeometry(0.034, 20, 14),
    new T.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  rig.add(burn);

  let b = null,
    custom = null,
    amount = 0,
    target = 0,
    pace = 0, // above 0 while the take-apart is playing by itself
    sel = null,
    mode = 'turn',
    only = null,
    glassOn = null,
    run = 0,
    th = 0,
    moved = false,
    nudge = 0, // goes up when a part was moved by hand or put back
    trip = null,
    swap = null,
    table = !S.reduce,
    still = REST, // seconds since the last touch; starts rested so the first bike turns at once
    drift = 0,
    clean = false,
    later = 0,
    rank = {};
  const off = {},
    hidden = new Set(),
    glassParts = new Set();

  const touch = () => {
    still = 0;
    trip = null;
  };
  const shown = id => !hidden.has(id) && (!only || only.has(id));
  /* what stands in front of a part that lives inside the engine or under the tank */
  const COVERS = new Set(GLASS.filter(g => g.id !== 'ends').flatMap(g => g.parts));
  const dress = () => {
    if (!b) return;
    const deep = INNER.has(sel) && amount < 0.6 && !only;
    for (const id in b.parts) {
      const see = shown(id) || id === sel,
        g = see && id !== sel && (glassParts.has(id) || (deep && COVERS.has(id)));
      b.parts[id].visible = see || (!!only && !hidden.has(id));
      b.parts[id].traverse(o => {
        if (!o.isMesh) return;
        const own = (o.userData.m0 ??= o.material);
        if (o.userData.decal) {
          o.visible = see && !g; // a name has nothing to sit on once its panel is glass
          return;
        }
        o.material = !see ? looks.trace : g ? looks.clear : id === sel ? looks.hi(own) : sel ? looks.dim(own) : own;
        o.castShadow = see && !g && own.opacity === 1;
      });
    }
  };
  const undress = x => {
    seal(x, true);
    for (const id in x.parts) {
      x.parts[id].position.set(0, 0, 0);
      x.parts[id].visible = true;
      x.parts[id].traverse(o => {
        if (!o.isMesh || !o.userData.m0) return;
        o.visible = o.userData.lit === undefined ? true : o.visible;
        o.material = o.userData.m0;
        o.castShadow = o.material.opacity === 1;
      });
    }
  };
  const box = ids => {
    const bx = new T.Box3();
    ids.forEach(id => b.parts[id] && bx.expandByObject(b.parts[id]));
    return bx;
  };
  /* where every part should be for a take-apart of t */
  const spread = t => {
    b.setApart(only || hidden.size ? Math.max(t, 0.25) : t);
    looks.sync();
    const chain = Math.sign(b.geo.chain) || 1;
    for (const id in b.parts) {
      const e = b.parts[id].userData.ex,
        p = placeAt(id, [e.x, e.y, e.z], t, { rank: rank[id], chain });
      b.parts[id].position.set(p[0], p[1], p[2]).add(off[id]);
    }
  };
  const learn = () => {
    rank = ranks(Object.fromEntries(Object.entries(b.parts).map(([k, p]) => [k, p.userData.ex.toArray()])));
    for (const k in b.parts) off[k] ??= new T.Vector3();
  };
  /* the same bike, now with better parts: carry on as if nothing happened */
  onChange(id => {
    if (!b || b.id !== id) return;
    looks.reset();
    learn();
    if (!ctl.enabled) return;
    dress();
    api.on.changed?.();
  });
  function put(id) {
    if (b) {
      undress(b);
      rig.remove(b.root);
    }
    looks.reset();
    b = bike(id);
    showing('garage', id);
    b.root.position.set(0, 0, 0);
    b.root.rotation.set(0, 0, 0);
    rig.add(b.root);
    b.setSteer(0);
    b.drive.reset();
    b.setSpin(0, 0);
    learn();
    for (const k in off) off[k].set(0, 0, 0);
    amount = target = pace = 0;
    sel = only = null;
    moved = false;
    hidden.clear();
    scene.environment = S.studio(S.NIGHT);
    dress();
    S.prepare({ same: true });
    clearTimeout(later);
    later = setTimeout(() => b?.id === id && improve(id), 900); // once it has arrived, fetch the finest version
  }

  let first = true;
  const api = {
    on: {},
    scene,
    camera,
    ctl,
    get bike() {
      return b;
    },
    get busy() {
      return !!swap;
    },
    get exploded() {
      return target;
    },
    get amount() {
      return amount;
    },
    get sel() {
      return sel;
    },
    get only() {
      return only;
    },
    get hidden() {
      return hidden;
    },
    get running() {
      return run;
    },
    get moved() {
      return moved;
    },
    get glass() {
      return glassOn;
    },
    get playing() {
      return pace > 0;
    },
    get turntable() {
      return table;
    },
    set turntable(v) {
      table = v;
      still = v ? REST : 0;
    },

    /* put a bike in the studio: at once if it is there, otherwise in the dark until it is. `arrived` runs when it stands there */
    load(id, colour, arrived) {
      if (custom) api.clearCustom();
      /* the very first bike always rolls in, also when it was here before the studio was */
      const debut = first && !S.reduce;
      first = false;
      if (debut || !isReady(id)) {
        if (b) rig.remove(b.root);
        b = null;
        studio.colour(colour || 0xffffff, true);
        studio.dim(0);
        const job = (swap = { id, colour, arrived, out: true, k: 1, from: 0, dark: 1, wait: 0 });
        ready(id).then(() => S.reduce && swap === job && api.load(id, colour, arrived));
        return;
      }
      swap = null;
      rig.position.x = 0;
      put(id);
      studio.colour(colour || 0xffffff, true);
      studio.dim(1);
      studio.ground(0, 1);
      arrived?.();
    },
    /* lights down, old bike out, new bike in, lights up. `arrived` runs in the dark, once the new one is there.
       Choosing again on the way simply changes which bike arrives. */
    swap(id, colour, arrived) {
      if (custom) api.clearCustom();
      if (S.reduce || !b) return api.load(id, colour, arrived);
      ready(id); // it has until the old bike is out
      api.xray(false);
      sel = only = null;
      hidden.clear();
      dress();
      target = pace = 0;
      swap = {
        id,
        colour,
        arrived,
        out: true,
        wait: 0,
        k: swap?.out ? swap.k : 0,
        from: swap && !swap.out ? rig.position.x : 0,
        dark: swap && !swap.out ? 1 - studio.level : 0,
      };
    },
    explode(v) {
      target = v;
      pace = 0;
      still = 0;
    },
    /* play the whole take-apart, or the way back */
    play(to) {
      target = to;
      pace = S.reduce ? 0 : 1 / 3.4;
      still = 0;
    },
    mode(m) {
      mode = m;
    },
    /* which layers are glass: true for the usual set, false for none, or a list of layer ids */
    xray(v) {
      glassOn = v === true ? GLASS.filter(g => g.on).map(g => g.id) : v || null;
      glassParts.clear();
      for (const g of GLASS) if (glassOn?.includes(g.id)) g.parts.forEach(p => glassParts.add(p));
      dress();
    },
    clearness: looks.clearness,
    bare(v) {
      api.hide(
        Object.keys(PARTS).filter(k => PARTS[k][1] === 'Bodywork'),
        v,
      );
    },
    hide(ids, v = true) {
      ids.forEach(id => (v ? hidden.add(id) : hidden.delete(id)));
      if (v && ids.includes(sel)) sel = null;
      dress();
    },
    isolate(ids, fly = true) {
      only = ids ? new Set(ids.filter(id => b.parts[id])) : null;
      if (only) only.forEach(id => hidden.delete(id));
      if (sel && only && !only.has(sel)) sel = null;
      dress();
      if (fly) only ? api.frame([...only]) : api.look('three');
    },
    showAll() {
      hidden.clear();
      only = null;
      dress();
    },
    /* call after the paint changes: copies of the old colour are out of date */
    repainted(colour) {
      looks.reset();
      dress();
      if (colour) studio.colour(colour);
    },
    run(v) {
      run = v;
    },
    home() {
      moved = false;
      nudge++;
      for (const k in off) off[k].set(0, 0, 0);
      if (custom) custom.items.forEach(i => i.off.set(0, 0, 0));
    },
    select(id, fly = true) {
      sel = id && b.parts[id] ? id : null;
      still = 0;
      if (custom) return;
      dress();
      if (!fly) return;
      if (sel) {
        const d = b.parts[sel].userData.ex,
          dir = camera.position.clone().sub(ctl.target).normalize();
        if (Math.abs(d.z) > 0.15) dir.set(dir.x * 0.5, 0.28, Math.sign(d.z)).normalize(); // see it from its own side
        api.frame([sel], dir, 1.7);
      } else if (only) api.frame([...only]);
      else api.fly(new T.Vector3(0, MIDDLE, 0), null, null);
    },
    /* fill the view with some parts */
    frame(ids, dir, least = 0.9) {
      const bx = box(ids);
      if (bx.isEmpty()) return;
      const c = bx.getCenter(new T.Vector3()),
        r = bx.getSize(new T.Vector3()).length();
      if (ids.length === 1 && amount < 0.3 && !glassOn && !only) c.lerp(new T.Vector3(0, MIDDLE, 0), 0.35);
      const f = Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.userData.a || camera.aspect);
      api.fly(c, dir || null, Math.max(least, ((r / 2) * (ids.length === 1 ? 2.6 : 1.3)) / f));
    },
    fly(c, dir, dist) {
      const p0 = camera.position.clone(),
        t0 = ctl.target.clone();
      dir = dir || p0.clone().sub(t0).normalize();
      const p1 = c.clone().addScaledVector(dir, dist || api.fit());
      p1.y = Math.max(0.12, p1.y);
      still = 0;
      const f = flight(p0, t0, p1, c.clone());
      trip = { f, k: 0, s: S.reduce ? 0 : f.seconds };
    },
    fit() {
      const a = camera.userData.a || camera.aspect,
        room = camera.userData.free || 1,
        w = 2.3 + Math.sqrt(target) * 1.9, // the wheels move out first
        h = (1.3 + target * 1.15) / room,
        f = Math.tan((camera.fov * Math.PI) / 360);
      return Math.max(w / 2 / f / a, h / 2 / f) * 1.04;
    },
    look(name, room = 1) {
      api.fly(new T.Vector3(0, MIDDLE + target * 0.08 - (room - 1) * 0.6, 0), new T.Vector3(...VIEWS[name]).normalize(), api.fit() * room);
      if (name === 'three') still = REST - 3;
    },
    nudge(da, de, zoom = 1) {
      touch();
      const p = camera.position.clone().sub(ctl.target),
        s = new T.Spherical().setFromVector3(p);
      s.theta += da;
      s.phi = Math.max(ctl.minPolarAngle, Math.min(ctl.maxPolarAngle, s.phi + de));
      s.radius = Math.max(ctl.minDistance, Math.min(ctl.maxDistance, s.radius * zoom));
      camera.position.copy(ctl.target).add(p.setFromSpherical(s));
    },
    /* nothing but the bike on screen: centre it */
    set clean(v) {
      clean = v;
    },

    /* someone's own .glb: scaled to the bike's length, exploded mesh by mesh from its centre */
    custom(gltf, len) {
      const g = gltf.scene,
        bx = new T.Box3().setFromObject(g),
        s = bx.getSize(new T.Vector3());
      const w = new T.Group();
      w.add(g);
      const k = len / Math.max(s.x, s.z),
        c = bx.getCenter(new T.Vector3());
      g.position.sub(new T.Vector3(c.x, bx.min.y, c.z));
      if (s.z > s.x) w.rotation.y = Math.PI / 2;
      w.scale.setScalar(k);
      w.updateMatrixWorld(true);
      const items = [];
      let tri = 0;
      const mid = new T.Vector3(0, 0.5, 0);
      g.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
        tri += n / 3;
        const q = new T.Box3().setFromObject(o).getCenter(new T.Vector3());
        const inv = o.parent.matrixWorld.clone().invert(),
          d = q.clone().sub(mid).multiplyScalar(1.1);
        const loc = q.clone().add(d).applyMatrix4(inv).sub(q.clone().applyMatrix4(inv));
        items.push({ o, base: o.position.clone(), ex: loc, off: new T.Vector3() });
      });
      if (custom) api.clearCustom();
      if (b) b.root.visible = false;
      rig.add(w);
      custom = { group: w, items, tri };
      return { meshes: items.length, tri: Math.round(tri) };
    },
    clearCustom() {
      if (custom) {
        rig.remove(custom.group);
        disposeObject(custom.group);
      }
      custom = null;
      if (b) b.root.visible = true;
    },
    get hasCustom() {
      return !!custom;
    },

    resize(vw, vh) {
      if (vw > 1000 && !clean) {
        const tight = vw < 1280; // keeps the mirrors clear of the figures under the name
        // a little to the right, so that the seat rail does not cover the weight
        const tall = Math.max(0, vh - 760); // the near wheel comes closer to the buttons as the picture grows
        camera.setViewOffset(vw, vh, tight ? 170 : 120, vh * (tight ? 0.05 : 0.075) + tall * 0.06, vw, vh);
        camera.userData.a = (vw - (tight ? 470 : 380)) / vh;
        camera.userData.free = (vh - 285 - tall * 0.12) / vh; // clear of the buttons and the row of bikes
      } else {
        /* On a phone the name sits over the top of the picture, so the bike gets what is below it. In a low picture (your phone
           on its side, or while a panel is open) there is no name */
        const head = vw < 1000 && vh > 300 && !clean ? 108 : 0;
        if (head) camera.setViewOffset(vw, vh, 0, 6 - head / 2, vw, vh);
        else camera.clearViewOffset();
        camera.userData.a = 0;
        camera.userData.free = head ? (vh - head - 28) / vh : vw > 1000 ? 0.84 : 0.86;
      }
      if (!trip) {
        const d = camera.position.clone().sub(ctl.target).normalize();
        camera.position.copy(ctl.target).addScaledVector(d, sel || only || glassOn ? camera.position.distanceTo(ctl.target) : api.fit());
      }
    },
    relit() {
      scene.environment = S.studio(S.NIGHT);
    },
    enter() {
      S.grade('garage');
      ctl.enabled = true;
      bind(1);
      still = REST;
      if (b) {
        showing('garage', b.id);
        rig.add(b.root);
        b.setSteer(0);
        b.root.position.set(0, 0, 0);
        b.root.rotation.set(0, 0, 0);
        dress();
      }
    },
    leave() {
      ctl.enabled = false;
      bind(0);
      swap = trip = null;
      clearTimeout(later);
      sel = only = null;
      hidden.clear();
      api.xray(false);
      target = amount = run = pace = 0;
      rig.position.x = 0;
      studio.dim(1);
      if (b) {
        b.setApart(0);
        undress(b); // the same bike is used by the other sections
        rig.remove(b.root);
      }
      showing('garage', null);
    },
    /* A shadow is only drawn again when what throws it has moved. The camera going round changes nothing about it */
    casts: () =>
      swap || drag || run
        ? NaN
        : [b?.id, b?.lod, amount, rig.position.x, only, [...hidden].join(), glassOn, glassParts.size, custom ? 1 : 0, nudge].join(),
    update(dt) {
      if (b && !swap?.out) stage('bike'); // before the next line: a bike that is put there in this frame still has to be prepared
      if (swap) rollOn(dt);
      if (pace) {
        amount += Math.sign(target - amount) * Math.min(Math.abs(target - amount), dt * pace);
        if (amount === target) pace = 0;
      } else {
        amount += (target - amount) * Math.min(1, dt * 5.5);
        if (Math.abs(target - amount) < 0.0005) amount = target;
      }
      if (custom) custom.items.forEach(i => i.o.position.copy(i.base).addScaledVector(i.ex, amount).add(i.off));
      else if (b) {
        spread(amount);
        /* the engine stays in one piece until the first stop, so its insides cannot be seen before that */
        seal(b, amount <= 0.5 && !moved && !only && !hidden.size && !glassParts.size && !INNER.has(sel));
        if (run) {
          th += dt * run;
          b.turn(dt * run, dt);
        }
      }
      const spark = b && !custom && glassOn && run ? Math.max(0, 1 - b.live.stroke / 0.3) : 0;
      burn.visible = spark > 0;
      if (spark) {
        burn.material.opacity = spark;
        burn.position.set(b.chamber[0], b.chamber[1], 0);
        burn.scale.setScalar(0.6 + (1 - spark) * 0.5);
        burn.scale.y *= 0.5;
      }
      if (trip) {
        trip.k = trip.s ? Math.min(1, trip.k + dt / trip.s) : 1;
        trip.f.at(trip.k, camera.position, ctl.target);
        if (trip.k >= 1) trip = null;
      } else {
        still += dt;
        const go = table && still > REST && !sel && !only && !target && !glassOn && mode === 'turn' && !swap;
        drift += ((go ? 1 : 0) - drift) * Math.min(1, dt * 1.5); // eases in and out, never starts with a jerk
        if (drift > 0.002)
          camera.position
            .sub(ctl.target)
            .applyAxisAngle(Y, dt * 0.16 * drift)
            .add(ctl.target);
      }
      /* you can pan to look closer, but not lose the bike */
      const t = ctl.target;
      t.set(T.MathUtils.clamp(t.x, -1.6, 1.6), T.MathUtils.clamp(t.y, 0, 1.6), T.MathUtils.clamp(t.z, -1, 1));
      ctl.update();
      studio.touch(b?.geo.wb || 1.4, rig.position.x, b && !custom && !only ? Math.max(0, 1 - amount * 4) : 0);
      studio.update(dt, t);
      api.on.frame && api.on.frame(api, amount);
    },
  };

  function rollOn(dt) {
    const s = swap;
    if (s.out) {
      s.k = Math.min(1, s.k + dt / OUT);
      const go = s.k * s.k;
      rig.position.x = s.from + go * 2.6;
      if (b) b.setSpin(rig.position.x / b.geo.Rr, 0);
      studio.dim(Math.max(0, 1 - Math.max(s.dark, 0) - s.k * 1.15));
      studio.ground(rig.position.x, 1 - s.k);
      if (s.k >= 1) {
        if (!isReady(s.id) && (s.wait += dt) < PATIENCE) return;
        put(s.id);
        studio.colour(s.colour || 0xffffff, true);
        s.out = false;
        s.k = 0;
        rig.position.x = -2.6;
        const done = s.arrived;
        s.arrived = null;
        done?.();
      }
      return;
    }
    s.k = Math.min(1, s.k + dt / IN);
    const left = (1 - s.k) ** 3; // rolls in fast and brakes to a stop
    rig.position.x = -2.6 * left;
    b.setSpin(rig.position.x / b.geo.Rr, 0);
    b.root.rotation.z = -0.012 * Math.sin(Math.min(1, s.k * 1.15) * Math.PI) * s.k; // the nose dips as it brakes
    studio.dim(Math.min(1, 0.05 + s.k * 1.2));
    studio.ground(rig.position.x, s.k);
    if (s.k >= 1) {
      rig.position.x = 0;
      b.root.rotation.z = 0;
      b.setSpin(0, 0);
      swap = null;
    }
  }

  /* tap to pick, drag to turn, or drag parts in pull mode */
  const ray = new T.Raycaster(),
    at = new T.Vector2(),
    plane = new T.Plane();
  let down = null,
    drag = null;
  const aim = ev => {
    const r = S.canvas.getBoundingClientRect();
    at.set(((ev.clientX - r.left) / r.width) * 2 - 1, (-(ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(at, camera);
  };
  const pick = ev => {
    aim(ev);
    const l = [];
    if (!custom && !b) return null;
    (custom ? custom.group : b.root).traverseVisible(o => o.isMesh && !looks.isGlass(o.material) && l.push(o));
    return ray.intersectObjects(l, false)[0];
  };
  const h = {
    pointerdown(ev) {
      touch();
      if (swap) return;
      down = { x: ev.clientX, y: ev.clientY, t: performance.now(), n: (down?.n || 0) + 1 };
      if (mode !== 'pull') return;
      const i = pick(ev);
      if (!i) return;
      const it = custom ? custom.items.find(q => q.o === i.object) : null,
        id = i.object.userData.pid;
      if (!it && !id) return;
      drag = { it, id, p: i.point.clone(), o: (it ? it.off : off[id]).clone() };
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()), i.point);
      ctl.enabled = false;
      try {
        S.canvas.setPointerCapture(ev.pointerId);
      } catch {}
    },
    pointermove(ev) {
      if (!drag) return;
      aim(ev);
      const q = new T.Vector3();
      if (!ray.ray.intersectPlane(plane, q)) return;
      moved = true;
      q.sub(drag.p);
      if (drag.it) {
        const m = drag.it.o.parent.matrixWorld.clone().invert(),
          a = new T.Vector3().applyMatrix4(m);
        drag.it.off.copy(drag.o).add(q.applyMatrix4(m).sub(a));
      } else off[drag.id].copy(drag.o).add(q);
    },
    pointerup(ev) {
      still = 0;
      const far = down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6;
      if (drag) ctl.enabled = true;
      if (down && down.n === 1 && !far && performance.now() - down.t < 500) {
        const i = pick(ev);
        api.on.picked && api.on.picked(i && !custom ? i.object.userData.pid : null);
      }
      drag = down = null;
      nudge++;
    },
    pointercancel() {
      drag = down = null;
      ctl.enabled = true;
    },
    wheel: touch,
    /* the canvas can be focused, so everything the mouse does has a key */
    keydown(ev) {
      const turn = {
        ArrowLeft: [-0.14, 0],
        ArrowRight: [0.14, 0],
        ArrowUp: [0, -0.1],
        ArrowDown: [0, 0.1],
        '+': [0, 0, 0.9],
        '=': [0, 0, 0.9],
        '-': [0, 0, 1.1],
      }[ev.key];
      if (turn) {
        ev.preventDefault();
        api.nudge(...turn);
      } else if (ev.key === 'Escape') api.on.picked && api.on.picked(null);
    },
  };
  /* With a mouse, the wheel scrolls the page until you click the bike. After that it zooms. */
  const zoom = v => () => (ctl.enableZoom = v || S.coarse);
  h.focus = zoom(true);
  h.blur = zoom(false);
  ctl.enableZoom = S.coarse;
  let on = 0;
  const bind = v => {
    if (v === on) return;
    on = v;
    for (const k in h) S.canvas[v ? 'addEventListener' : 'removeEventListener'](k, h[k], { passive: k !== 'keydown' });
    if (v) {
      S.canvas.tabIndex = 0;
      S.canvas.setAttribute('role', 'application');
      S.canvas.setAttribute(
        'aria-label',
        '3D view. Arrow keys turn the bike, plus and minus zoom, Escape clears the selection. Every part is also in the parts list.',
      );
    } else for (const a of ['tabindex', 'role', 'aria-label']) S.canvas.removeAttribute(a);
  };
  return api;
}
