import { Color, Matrix4, Vector3 } from 'three';
/* What every material on the road wants to know. Shared by reference: change the value and all of them follow. */
export const now = { value: 0 }, // seconds, for the wind
  night = { value: 0 }, // 0 day, 1 and more at night
  wet = { value: 0 };
/* the street upside down, for a wet road; see pond.js */
export const pond = {
  map: { value: null },
  matrix: { value: new Matrix4() },
  point: { value: new Vector3() },
  on: { value: 0 },
};
/* the light that comes from everywhere: from above and from the ground, and what a window mirrors: the sky at the horizon and
   overhead. Matte things use these instead of looking up a picture of the sky, which costs several times as much */
export const around = {
  above: { value: new Color(1, 1, 1) },
  below: { value: new Color(0.4, 0.4, 0.4) },
  low: { value: new Color(1, 1, 1) },
  high: { value: new Color(0.4, 0.6, 1) },
};
