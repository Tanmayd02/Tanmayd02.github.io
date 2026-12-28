/* What a wet road mirrors. In the rain, at the Quality level on a computer, the street is drawn once more, upside down, at
   half the size, and the road's own shine looks it up instead of the sky. The road is taken to be flat around you; further
   off, where it may climb or dip, the reflection fades out.

   What lies on the ground is on a layer of its own, because a road cannot mirror itself. */
import * as T from 'three';
import * as S from '../../core/stage.js';
import { quality } from '../../app/graphics.js';
import { pond } from './air.js';

export const GROUND = 4;
/* these lie on the ground: every camera of the ride sees them, only the reflection does not */
export const flat = root => root.traverse(o => o.isMesh && o.layers.set(GROUND));

export function createPond(scene, looks) {
  const eye = new T.PerspectiveCamera(),
    normal = new T.Vector3(),
    size = new T.Vector2(),
    from = new T.Vector3(),
    at = new T.Vector3(),
    turn = new T.Matrix4(),
    bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let target = null,
    on = false;
  const rest = () => {
    target?.dispose();
    target = pond.map.value = null;
  };
  const fit = () => {
    S.R.getDrawingBufferSize(size).multiplyScalar(0.5).floor();
    /* no point in more than this for something seen through ripples */
    if (size.x > 1100) size.multiplyScalar(1100 / size.x).floor();
    if (target?.width === size.x && target.height === size.y) return;
    rest();
    target = new T.WebGLRenderTarget(size.x, size.y, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
    pond.map.value = target.texture;
  };
  return {
    get on() {
      return on;
    },
    /* wet: it rains and there is tarmac */
    set(wet) {
      const want = wet && quality.get('puddles');
      if (want === on) return;
      on = want;
      const { road } = looks();
      if (on) road.defines.POND = '';
      else delete road.defines.POND;
      road.needsUpdate = true;
      if (!on) rest();
    },
    rest,
    /* p: a point on the road under you, up: the way the road faces there */
    update(camera, p, up) {
      if (!on || !S.crisp()) return void (pond.on.value = 0);
      fit();
      camera.updateMatrixWorld();
      normal.copy(up);
      const over = d => normal.dot(d) - normal.dot(p),
        flip = v => v.addScaledVector(normal, -2 * over(v));
      from.setFromMatrixPosition(camera.matrixWorld);
      at.set(0, 0, -1).transformDirection(camera.matrixWorld).add(from);
      eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(normal);
      flip(from);
      flip(at);
      eye.position.copy(from);
      eye.lookAt(at);
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      eye.updateMatrixWorld();
      pond.matrix.value.copy(bias).multiply(eye.projectionMatrix).multiply(turn.copy(eye.matrixWorld).invert());
      pond.point.value.copy(p);
      pond.on.value = 1;
      const R = S.R,
        shadows = R.shadowMap.autoUpdate,
        map = pond.map.value;
      R.shadowMap.autoUpdate = false; // those of the frame before will do
      pond.map.value = null; // a picture cannot be read while it is drawn
      try {
        R.setRenderTarget(target);
        R.render(scene, eye);
      } finally {
        R.setRenderTarget(null);
        R.shadowMap.autoUpdate = shadows;
        pond.map.value = map;
      }
    },
  };
}
