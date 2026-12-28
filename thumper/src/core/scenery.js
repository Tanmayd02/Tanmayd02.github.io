import * as T from 'three';

export function floor(op = 0.42) {
  const g = new T.Group(),
    s = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: op }));
  s.rotation.x = -Math.PI / 2;
  s.receiveShadow = true;
  g.add(s);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d'),
    q = x.createRadialGradient(128, 64, 4, 128, 64, 64);
  q.addColorStop(0, 'rgba(0,0,0,.62)');
  q.addColorStop(0.55, 'rgba(0,0,0,.26)');
  q.addColorStop(1, 'rgba(0,0,0,0)');
  x.setTransform(2, 0, 0, 1, -128, 0);
  x.fillStyle = q;
  x.fillRect(0, 0, 256, 128);
  const b = new T.Mesh(
    new T.PlaneGeometry(3.1, 1.15),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  b.rotation.x = -Math.PI / 2;
  b.position.y = 0.002;
  g.add(b);
  g.userData = { s, b };
  return g;
}
/* Night garage: a lit patch of concrete with a wall falling away into the dark. Shared by every still view. */
let tx;
const rand = i => {
  const s = Math.sin(i * 91.7) * 43758.5;
  return s - Math.floor(s);
};
function concrete() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#77787a';
  x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) {
    const r = 20 + rand(i) * 130,
      a = rand(i + 0.2) * 1024,
      b = rand(i + 0.4) * 1024,
      g = x.createRadialGradient(a, b, 0, a, b, r),
      d = rand(i + 0.6) > 0.5 ? '255,255,255' : '0,0,0';
    g.addColorStop(0, `rgba(${d},.05)`);
    g.addColorStop(1, `rgba(${d},0)`);
    x.fillStyle = g;
    x.fillRect(a - r, b - r, r * 2, r * 2);
  }
  for (let i = 0; i < 15000; i++) {
    x.fillStyle = rand(i + 0.1) > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.10)';
    const s = 1 + rand(i + 0.7) * 1.6;
    x.fillRect(rand(i) * 1024, rand(i + 0.5) * 1024, s, s);
  }
  x.strokeStyle = 'rgba(0,0,0,.42)';
  x.lineWidth = 3;
  for (const q of [262, 762]) {
    x.beginPath();
    x.moveTo(0, q);
    x.lineTo(1024, q);
    x.moveTo(q, 0);
    x.lineTo(q, 1024);
    x.stroke();
  }
  x.globalCompositeOperation = 'destination-in';
  const m = x.createRadialGradient(512, 512, 40, 512, 512, 512);
  m.addColorStop(0, 'rgba(0,0,0,1)');
  m.addColorStop(0.35, 'rgba(0,0,0,.72)');
  m.addColorStop(0.7, 'rgba(0,0,0,.24)');
  m.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = m;
  x.fillRect(0, 0, 1024, 1024);
  return c;
}
export function room(op = 0.5) {
  if (!tx) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 512;
    const x = c.getContext('2d'),
      g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#111112');
    g.addColorStop(0.36, '#141415');
    g.addColorStop(0.47, '#26272a');
    g.addColorStop(0.505, '#2e3033');
    g.addColorStop(0.56, '#1d1e20');
    g.addColorStop(0.72, '#131314');
    g.addColorStop(1, '#111112');
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 512);
    tx = { w: new T.CanvasTexture(c), f: new T.CanvasTexture(concrete()) };
    tx.w.colorSpace = tx.f.colorSpace = T.SRGBColorSpace;
    tx.f.anisotropy = 8;
  }
  const g = floor(op),
    w = new T.Mesh(
      new T.SphereGeometry(24, 32, 24),
      new T.MeshBasicMaterial({ map: tx.w, side: T.BackSide, toneMapped: false, depthWrite: false }),
    );
  w.position.y = 0.6;
  w.renderOrder = -3;
  const f = new T.Mesh(
    new T.PlaneGeometry(9, 9),
    new T.MeshBasicMaterial({ map: tx.f, transparent: true, toneMapped: false, depthWrite: false }),
  );
  f.rotation.x = -Math.PI / 2;
  f.position.y = -0.004;
  f.renderOrder = -2;
  g.add(w, f);
  return g;
}
