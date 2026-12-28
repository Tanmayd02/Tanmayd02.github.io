import { Matrix4, Vector3 } from 'three';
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
