// Partículas: faíscas aditivas, ondas de choque em anel (moeda, poder, quase-batida,
// pouso) e fragmentos 3D que saltam e rolam na batida ou no escudo quebrando.
import * as THREE from 'three';
import { glowTexture } from './art.js';

export function createParticles(scene, camera) {
  const N = 260;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.34, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let idx = 0;
  let colorDirty = false;

  function spawn(x, y, z, vx, vy, vz, c, l) {
    const i = idx;
    idx = (idx + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    life[i] = l;
    colorDirty = true;
  }

  function burst(x, y, z, n, c, spread = 0.8, up = 2.2, lifeBase = 0.34) {
    for (let k = 0; k < n; k++) {
      spawn(
        x + (Math.random() - 0.5) * spread,
        y + (Math.random() - 0.5) * spread,
        z + (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * 4.5,
        up * (0.4 + Math.random()),
        (Math.random() - 0.5) * 4.5,
        c,
        lifeBase + Math.random() * 0.3
      );
    }
  }

  // ---------------- ondas de choque em anel ----------------
  const RINGS = 10;
  const ringGeo = new THREE.RingGeometry(0.78, 1.0, 32);
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.visible = false;
    scene.add(m);
    rings.push({ m, t: 0, dur: 0.36, maxS: 2, flat: true, active: false });
  }
  let ringIdx = 0;

  function ring(x, y, z, colorHex, maxR = 2.2, flat = false, dur = 0.36) {
    const r = rings[ringIdx];
    ringIdx = (ringIdx + 1) % RINGS;
    r.m.material.color.set(colorHex);
    r.m.position.set(x, y, z);
    if (flat) {
      r.m.rotation.set(-Math.PI / 2, 0, 0);
    } else if (camera) {
      r.m.quaternion.copy(camera.quaternion);
    } else {
      r.m.rotation.set(0, 0, 0);
    }
    r.m.scale.setScalar(0.3);
    r.m.material.opacity = 0.9;
    r.m.visible = true;
    r.t = 0; r.dur = dur; r.maxS = maxR; r.flat = flat; r.active = true;
  }

  // ---------------- fragmentos 3D ----------------
  const DEBRIS = 18;
  const debGeo = new THREE.BoxGeometry(0.24, 0.18, 0.22);
  const debrisPool = [];
  const debVel = [];
  const debRot = [];
  const debLife = new Float32Array(DEBRIS);
  for (let i = 0; i < DEBRIS; i++) {
    const m = new THREE.Mesh(debGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    m.visible = false;
    m.castShadow = false;
    scene.add(m);
    debrisPool.push(m);
    debVel.push(new THREE.Vector3());
    debRot.push(new THREE.Vector3());
  }
  let debIdx = 0;

  function debris(x, y, z, n, colors) {
    for (let k = 0; k < n; k++) {
      const i = debIdx;
      debIdx = (debIdx + 1) % DEBRIS;
      const m = debrisPool[i];
      m.material.color.setHex(colors[k % colors.length]);
      m.position.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6);
      m.scale.setScalar(0.8 + Math.random() * 0.9);
      m.visible = true;
      debVel[i].set((Math.random() - 0.5) * 9, 4 + Math.random() * 7, (Math.random() - 0.3) * 8);
      debRot[i].set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18);
      debLife[i] = 1.15 + Math.random() * 0.25;
    }
  }

  function update(dt, speed) {
    let posDirty = false;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        pos[i * 3 + 1] = -999;
        posDirty = true;
        continue;
      }
      vel[i * 3 + 1] -= 8 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt + speed * dt;
      posDirty = true;
    }
    if (posDirty) geo.attributes.position.needsUpdate = true;
    if (colorDirty) { geo.attributes.color.needsUpdate = true; colorDirty = false; }

    for (const r of rings) {
      if (!r.active) continue;
      r.t += dt;
      const p = r.t / r.dur;
      if (p >= 1) { r.active = false; r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - p, 2.4);
      r.m.scale.setScalar(0.3 + e * r.maxS);
      r.m.material.opacity = (1 - p) * 0.85;
      if (!r.flat && camera) r.m.quaternion.copy(camera.quaternion);
    }

    for (let i = 0; i < DEBRIS; i++) {
      if (debLife[i] <= 0) continue;
      debLife[i] -= dt;
      const m = debrisPool[i];
      if (debLife[i] <= 0) { m.visible = false; continue; }
      debVel[i].y -= 28 * dt;
      m.position.x += debVel[i].x * dt;
      m.position.y += debVel[i].y * dt;
      m.position.z += (debVel[i].z + speed * 0.35) * dt;
      if (m.position.y < 0.1 && debVel[i].y < 0) {
        m.position.y = 0.1;
        debVel[i].y *= -0.38;
        debVel[i].x *= 0.7;
        debVel[i].z *= 0.7;
      }
      m.rotation.x += debRot[i].x * dt;
      m.rotation.y += debRot[i].y * dt;
      m.rotation.z += debRot[i].z * dt;
      const sc = debLife[i] < 0.3 ? Math.max(0.01, debLife[i] / 0.3) : 1;
      m.scale.setScalar(sc);
    }
  }

  return { spawn, burst, ring, debris, update };
}
