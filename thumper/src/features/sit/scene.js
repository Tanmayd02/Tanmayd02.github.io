/* Riding position: a jointed rider fitted to seat, pegs and bars. */
import * as T from 'three';
import { bike, isReady, ready, showing } from '../../models/bikes.js';
import { buildRider } from '../../models/procedural/models.js';
import * as S from '../../core/stage.js';
export function Sit(cb) {
  S.init();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.05, 60),
    rider = buildRider(),
    k = S.keyLight(1024),
    f = S.room();
  scene.add(rider.root, k, f);
  S.rims(scene);
  scene.environmentIntensity = 1.25;
  const ctl = S.orbit(camera);
  ctl.enabled = false;
  let b,
    want,
    cm = 175,
    foot = 0,
    eyes = false,
    out;
  const home = () => {
    const t = Math.tan((camera.fov * Math.PI) / 360),
      d = Math.max(1.28 / t / camera.aspect, 1.08 / t);
    ctl.target.set(camera.aspect > 1.2 ? -0.42 : 0, camera.aspect > 0.9 ? 0.88 : 1.36, 0);
    camera.position.copy(ctl.target).add(new T.Vector3(0.28, 0.1, 1).normalize().multiplyScalar(d));
  };
  const fit = () => {
    out = rider.pose(b.geo, cm, { down: foot, flat: 0 });
    cb(out);
  };
  const api = {
    scene,
    camera,
    ctl,
    set(o) {
      if (o.bike) want = o.bike;
      if (o.bike && !isReady(o.bike)) {
        /* the bike that is there stays until the next one is ready */
        const id = o.bike;
        ready(id).then(() => want === id && api.set({ bike: id }));
      } else if (o.bike) {
        if (b) scene.remove(b.root);
        b = bike(o.bike);
        showing('sit', o.bike);
        scene.add(b.root);
        scene.environment = S.studio(S.NIGHT);
        scene.environmentIntensity = 0.62;
      }
      if (o.cm) cm = o.cm;
      if (o.foot !== undefined) foot = o.foot;
      if (o.eyes !== undefined) {
        eyes = o.eyes;
        ctl.enabled = !eyes;
        for (const q of ['torso', 'chest', 'neck', 'hips']) rider.limb[q].visible = !eyes;
        rider.head.visible = !eyes;
        if (!eyes) {
          camera.fov = 26;
          camera.up.set(0, 1, 0);
          home();
        }
        api.resize();
        camera.updateProjectionMatrix();
      }
      if (b) fit();
    },
    measure: (g, h) => rider.pose(g, h, { down: 0 }),
    refit: () => b && fit(),
    relit() {
      scene.environment = S.studio(S.NIGHT);
    },
    enter() {
      ctl.enabled = !eyes;
      if (b) {
        showing('sit', b.id);
        scene.add(b.root);
      }
      home();
    },
    leave() {
      ctl.enabled = false;
      if (b) scene.remove(b.root);
      showing('sit', null);
    },
    resize() {
      if (eyes) camera.fov = camera.aspect < 1 ? 86 : 68;
      else {
        camera.fov = 26;
        home();
      }
    },
    update() {
      if (eyes && out) {
        camera.position.copy(out.eye);
        /* a wide picture shows less above and below, so look further down to keep the bars in it */
        camera.lookAt(out.eye.x + 4, out.eye.y - (camera.aspect > 1.4 ? 2.5 : 1.55), 0);
      } else ctl.update();
    },
  };
  return api;
}
