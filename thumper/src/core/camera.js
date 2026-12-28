import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { canvas } from './renderer.js';

/* drag to orbit, pinch to zoom; every 3D section uses the same feel */
export const orbit = (cam, o = {}) => {
  const c = new OrbitControls(cam, canvas);
  c.enableDamping = true;
  c.dampingFactor = 0.08;
  c.enablePan = false;
  c.minDistance = 1;
  c.maxDistance = 11;
  c.maxPolarAngle = 1.56;
  c.minPolarAngle = 0.25;
  c.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN };
  Object.assign(c, o);
  return c;
};
