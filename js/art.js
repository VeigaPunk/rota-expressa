// Utilidades de arte compartilhadas: fusão de geometrias com cor de vértice,
// texturas procedurais em canvas, brilhos suaves e geometrias-base reutilizadas.
import * as THREE from 'three';

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n = new THREE.Matrix3();
const _c = new THREE.Color();

// Junta várias peças ({ geo, x, y, z, rx, ry, rz, sx, sy, sz, color }) num único
// BufferGeometry com vertexColors: um modelo detalhado = 1 draw call.
export function mergeParts(parts) {
  const pos = [];
  const norm = [];
  const col = [];

  for (const p of parts) {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    const sx = p.sx !== undefined ? p.sx : 1;
    const sy = p.sy !== undefined ? p.sy : 1;
    const sz = p.sz !== undefined ? p.sz : 1;
    _e.set(p.rx || 0, p.ry || 0, p.rz || 0);
    _q.setFromEuler(_e);
    _p.set(p.x || 0, p.y || 0, p.z || 0);
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);

    const pa = g.attributes.position.array;
    const na = g.attributes.normal ? g.attributes.normal.array : null;
    for (let i = 0; i < pa.length; i += 3) {
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      norm.push(na ? na[i] : 0, na ? na[i + 1] : 1, na ? na[i + 2] : 0);
    }
    _c.set(p.color !== undefined ? p.color : 0xffffff);
    const ca = p.keepColor && g.attributes.color ? g.attributes.color.array : null;
    const count = pa.length / 3;
    for (let i = 0; i < count; i++) {
      if (ca) col.push(ca[i * 3], ca[i * 3 + 1], ca[i * 3 + 2]);
      else col.push(_c.r, _c.g, _c.b);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// Atalho para montar peças de forma curta.
export function part(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return { geo, color, x, y, z, sx, sy, sz, rx, ry, rz };
}

export function vcMat(opts = {}) {
  return new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts));
}

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeatX) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = opts.repeatX; }
  if (opts.repeatY) { t.wrapT = THREE.RepeatWrapping; t.repeat.y = opts.repeatY; }
  if (opts.nearest) { t.magFilter = THREE.NearestFilter; }
  return t;
}

let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.2)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}

let _shadowTex = null;
export function shadowBlobTexture() {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(8,6,18,0.55)');
  grad.addColorStop(0.55, 'rgba(8,6,18,0.32)');
  grad.addColorStop(1, 'rgba(8,6,18,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _shadowTex = new THREE.CanvasTexture(c);
  return _shadowTex;
}

export function glowSprite(color, scale = 2, opacity = 0.8) {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(scale, scale, 1);
  return s;
}
