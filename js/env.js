// Cenografia: do pôr do sol do Rio (Pão de Açúcar com bondinhos, Corcovado com Cristo,
// Dois Irmãos, calçadão ondulado de Copacabana, praia, quiosques, guarda-sóis, palmeiras
// e casario colorido) à noite de Nova York (arranha-céus com janelas acesas, Empire
// State, Chrysler, One WTC, Estátua da Liberdade, pontes suspensas, táxis amarelos e
// letreiros neon), com céu em gradiente, sol/lua, estrelas, nuvens, trilhos e névoa.
import * as THREE from 'three';
import { CFG } from './config.js';
import { GEO, part, mergeParts, vcMat, canvasTex, glowTexture } from './art.js';

const ROAD_W = 7.6;
const ROAD_LEN = 440;
const TILE = 24;
const Z_MID = -ROAD_LEN / 2 + 40;

const SKY_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSunDir;
varying vec3 vPos;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vPos);
  float h = clamp(d.y, -0.05, 1.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
  col = mix(col, uZenith, smoothstep(0.2, 0.78, h));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uGlow * (pow(sd, 10.0) * 0.42 + pow(sd, 90.0) * 0.55);
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.008;
  gl_FragColor = vec4(col, 1.0);
}`;

const NUMERIC_PALETTE_KEYS = new Set(['fogNear', 'fogFar', 'sunI', 'hemiI', 'fillI', 'lights']);
function hexList(obj) {
  const out = {};
  for (const k in obj) {
    out[k] = NUMERIC_PALETTE_KEYS.has(k) ? obj[k] : new THREE.Color(obj[k]);
  }
  return out;
}

const RIO = hexList({
  zenith: 0x2b1966, mid: 0xe0477b, horizon: 0xffa53a, glow: 0xffd166,
  fog: 0xf88a48, sun: 0xffe2b8, fill: 0xff7a6b, hemiSky: 0xffd8b8, hemiGround: 0xc08a7e,
  ground: 0x5ab86a, road: 0xbdb6c6, side: 0xe4dcd0, water: 0x3aa8cc, sand: 0xf5d69c,
  cloud: 0xffd8c8, fogNear: 68, fogFar: 225, sunI: 2.9, hemiI: 1.65, fillI: 0.85, lights: 0,
});
const NY = hexList({
  zenith: 0x061030, mid: 0x123066, horizon: 0x3a72b8, glow: 0x5cc8ff,
  fog: 0x224a80, sun: 0xc8e2ff, fill: 0x58ecff, hemiSky: 0x8cb8ff, hemiGround: 0x556ea0,
  ground: 0x3e5078, road: 0x92a2c4, side: 0x7b8ead, water: 0x2668a0, sand: 0x596a88,
  cloud: 0x34538a, fogNear: 52, fogFar: 195, sunI: 2.25, hemiI: 1.6, fillI: 1.15, lights: 1,
});

const SUN_DIR = new THREE.Vector3(-0.21, 0.18, -1).normalize();
const MOON_DIR = new THREE.Vector3(0.3, 0.44, -1).normalize();

export function createEnvironment(scene) {
  // ---------------- luzes ----------------
  const hemi = new THREE.HemisphereLight(RIO.hemiSky.getHex(), RIO.hemiGround.getHex(), RIO.hemiI);
  scene.add(hemi);

  // Sol/lua do lado da câmera (acima e atrás do corredor): ilumina as costas do
  // entregador, a frente dos trens, barreiras e fachadas que olham para o jogador.
  const sun = new THREE.DirectionalLight(RIO.sun.getHex(), RIO.sunI);
  sun.position.set(-13, 36, 24);
  sun.target.position.set(0, 0, -12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = -20; cam.right = 20; cam.top = 34; cam.bottom = -34; cam.near = 1; cam.far = 125;
  sun.shadow.bias = -0.0012;
  scene.add(sun, sun.target);

  // luz de recorte frontal-lateral (coral no Rio, ciano neon em NY) — sem sombra
  const fill = new THREE.DirectionalLight(RIO.fill.getHex(), RIO.fillI);
  fill.position.set(22, 16, 22);
  fill.target.position.set(0, 1, -8);
  scene.add(fill, fill.target);

  // ---------------- céu, sol, lua, estrelas ----------------
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: RIO.zenith.clone() },
      uMid: { value: RIO.mid.clone() },
      uHorizon: { value: RIO.horizon.clone() },
      uGlow: { value: RIO.glow.clone() },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 16), skyMat);
  sky.renderOrder = -3;
  scene.add(sky);

  const sunGroup = new THREE.Group();
  sunGroup.position.copy(SUN_DIR).multiplyScalar(425);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(30, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe599, fog: false, transparent: true, depthWrite: false })
  );
  sunDisc.lookAt(0, 0, 0);
  sunDisc.renderOrder = -2;
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffb347, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sunHalo.scale.set(150, 150, 1);
  sunHalo.renderOrder = -2;
  sunGroup.add(sunHalo, sunDisc);
  scene.add(sunGroup);

  const moonGroup = new THREE.Group();
  moonGroup.position.copy(MOON_DIR).multiplyScalar(420);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(17, 28),
    new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false, transparent: true, opacity: 0, depthWrite: false })
  );
  moonDisc.lookAt(0, 0, 0);
  moonDisc.renderOrder = -2;
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0x6ab8ff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  moonHalo.scale.set(95, 95, 1);
  moonHalo.renderOrder = -2;
  moonGroup.add(moonHalo, moonDisc);
  scene.add(moonGroup);

  const starPos = [];
  for (let i = 0; i < 520; i++) {
    const th = Math.random() * Math.PI * 2;
    const y = Math.pow(Math.random(), 0.75) * 0.88 + 0.08;
    const r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(th) * r * 455, y * 455, Math.sin(th) * r * 455);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdcecff, size: 2.2, sizeAttenuation: false, transparent: true,
    opacity: 0, depthWrite: false, fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  scene.fog = new THREE.Fog(RIO.fog.getHex(), RIO.fogNear, RIO.fogFar);

  // ---------------- pista com trilhos + calçadão ondulado + praia/mar ----------------
  const roadTex = makeRoadTexture();
  roadTex.wrapS = THREE.RepeatWrapping;
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, ROAD_LEN / TILE);

  const roadMat = new THREE.MeshLambertMaterial({ color: RIO.road.getHex(), map: roadTex });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, ROAD_LEN), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, Z_MID);
  road.receiveShadow = true;
  scene.add(road);

  // 6 trilhos de aço 3D fundidos num único mesh
  const railParts = [];
  for (const laneX of CFG.lanes) {
    for (const s of [-1, 1]) {
      railParts.push(part(GEO.box, 0xd7e0ee, laneX + s * 0.54, 0.015, Z_MID, 0.065, 0.03, ROAD_LEN));
    }
  }
  const rails = new THREE.Mesh(mergeParts(railParts), vcMat({ emissive: 0x334155, emissiveIntensity: 0.3 }));
  scene.add(rails);

  const groundMat = new THREE.MeshLambertMaterial({ color: RIO.ground.getHex() });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, ROAD_LEN), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(44, -0.05, Z_MID);
  scene.add(ground);

  const sideMat = new THREE.MeshLambertMaterial({ color: RIO.side.getHex() });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, ROAD_LEN), sideMat);
    m.position.set(s * 5.3, 0.12, Z_MID);
    m.receiveShadow = true;
    scene.add(m);
  }
  // meio-fio pintado (amarelo no Rio, cinza claro em NY)
  const curbMat = new THREE.MeshLambertMaterial({ color: 0xf5c400 });
  const curbParts = [];
  for (const s of [-1, 1]) curbParts.push(part(GEO.box, 0xffffff, s * 3.85, 0.12, Z_MID, 0.12, 0.25, ROAD_LEN));
  scene.add(new THREE.Mesh(mergeParts(curbParts), curbMat));

  // textura ondulada preto e branco (Copacabana) sobre o calçadão esquerdo
  const mosaicTex = makeWaveMosaicTexture();
  mosaicTex.wrapS = THREE.RepeatWrapping;
  mosaicTex.wrapT = THREE.RepeatWrapping;
  mosaicTex.repeat.set(1, ROAD_LEN / 12);
  const mosaicMat = new THREE.MeshLambertMaterial({ map: mosaicTex, transparent: true, opacity: 1 });
  const mosaic = new THREE.Mesh(new THREE.PlaneGeometry(2.96, ROAD_LEN), mosaicMat);
  mosaic.rotation.x = -Math.PI / 2;
  mosaic.position.set(-5.3, 0.245, Z_MID);
  mosaic.receiveShadow = true;
  scene.add(mosaic);

  // areia da praia e mar à esquerda (vira baía/harbor de NY à noite)
  const sandMat = new THREE.MeshLambertMaterial({ color: RIO.sand.getHex() });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(19.5, ROAD_LEN), sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(-16.5, -0.02, Z_MID);
  sand.receiveShadow = true;
  scene.add(sand);

  // avenida lateral à direita (por onde passam os táxis de NY)
  const sideStreetMat = new THREE.MeshLambertMaterial({ color: RIO.road.getHex() });
  const sideStreet = new THREE.Mesh(new THREE.PlaneGeometry(3.8, ROAD_LEN), sideStreetMat);
  sideStreet.rotation.x = -Math.PI / 2;
  sideStreet.position.set(8.7, 0.0, Z_MID);
  sideStreet.receiveShadow = true;
  scene.add(sideStreet);

  const waterTex = makeWaterTexture();
  waterTex.wrapS = THREE.RepeatWrapping;
  waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(4, ROAD_LEN / 26);
  const waterMat = new THREE.MeshLambertMaterial({
    color: RIO.water.getHex(), map: waterTex, emissive: 0xff8a3d, emissiveIntensity: 0.16,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(240, ROAD_LEN), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-146.5, -0.12, Z_MID);
  scene.add(ocean);

  const foamMat = new THREE.MeshBasicMaterial({ color: 0xfff7e6, transparent: true, opacity: 0.55, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, ROAD_LEN), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(-26.2, -0.09, Z_MID);
  scene.add(foam);

  // faixa de luz quente projetada pelos postes na calçada (aparece à noite)
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTexture(), color: 0xffcf70, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const poolsGeo = [];
  for (let z = -ROAD_LEN + 60; z < 50; z += 16) {
    for (const s of [-1, 1]) poolsGeo.push(part(new THREE.PlaneGeometry(5.5, 5.5).rotateX(-Math.PI / 2), 0xffffff, s * 5.1, 0.26, z));
  }
  const lampPools = new THREE.Mesh(mergePartsWithUV(poolsGeo), poolMat);
  scene.add(lampPools);

  // ---------------- nuvens estilizadas ----------------
  const cloudMat = new THREE.MeshLambertMaterial({ color: RIO.cloud.getHex(), fog: false });
  const cloudGeo = mergeParts([
    part(GEO.ico, 0xffffff, 0, 0, 0, 18, 7, 8),
    part(GEO.ico, 0xffffff, -10, -1, 1, 12, 5.5, 7),
    part(GEO.ico, 0xffffff, 11, -0.6, -1, 13, 6, 7),
    part(GEO.ico, 0xffffff, 2, 3, 0, 11, 6, 7),
  ]);
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(cloudGeo, cloudMat);
    c.position.set(-170 + i * 48 + (Math.random() - 0.5) * 20, 58 + (i % 3) * 14, -160 - (i % 4) * 26);
    scene.add(c);
    clouds.push(c);
  }

  // ---------------- marcos famosos (persistem e trocam conforme a viagem) ----------------
  const rioMarks = buildRioLandmarks(scene);
  const nyMarks = buildNyLandmarks(scene);

  // ---------------- cenografia em pool ----------------
  const kit = makeKits();
  const pools = {};
  const active = [];
  const cursors = { nearL: 0, nearR: 4, beach: 8, buildL: 0, buildR: 8, hill: 30, bridge: 190, taxi: 20 };

  function takePool(kind) {
    pools[kind] = pools[kind] || [];
    return pools[kind].pop() || kit.build[kind]();
  }

  function spawnProp(kind, x, z, s, extra) {
    const mesh = takePool(kind);
    mesh.visible = true;
    mesh.position.set(x, extra && extra.y ? extra.y : 0, z);
    let rotY = 0;
    if (kind === 'palm' || kind === 'umbrella') rotY = Math.random() * Math.PI * 2;
    else if (kind === 'lamp') rotY = x > 0 ? 0 : Math.PI;
    else if (kind === 'house' || kind === 'tower' || kind === 'billboard') rotY = (x > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * 0.1;
    mesh.rotation.set(0, rotY, 0);
    const sc = s || 1;
    mesh.scale.set(sc, sc, sc);
    if (!mesh.parent) scene.add(mesh);
    if (kind === 'tower' || kind === 'house') mesh.userData.pickStyle && mesh.userData.pickStyle();
    active.push({ mesh, kind, z });
  }

  function recycle() {
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      if (p.z > 26) {
        p.mesh.visible = false;
        pools[p.kind].push(p.mesh);
        active.splice(i, 1);
      }
    }
  }

  function spawnScenery(distance, night) {
    // calçada esquerda (postes / palmeiras)
    if (distance + 172 > cursors.nearL) {
      if (Math.random() < night) spawnProp('lamp', -5.55, -172, 1);
      else spawnProp('palm', -5.5, -172, 0.95 + Math.random() * 0.35);
      cursors.nearL = distance + 172 + 12 + Math.random() * 5;
    }
    // calçada direita (postes / palmeiras)
    if (distance + 172 > cursors.nearR) {
      if (Math.random() < night) spawnProp('lamp', 5.55, -172, 1);
      else if (Math.random() < 0.55) spawnProp('palm', 5.5, -172, 0.95 + Math.random() * 0.35);
      else spawnProp('lamp', 5.55, -172, 1);
      cursors.nearR = distance + 172 + 12 + Math.random() * 5;
    }
    // praia: guarda-sóis e quiosques (cada vez mais raros conforme anoitece / vai para NY)
    if (distance + 168 > cursors.beach) {
      if (Math.random() > night * 0.95) {
        if (Math.random() < 0.32) spawnProp('kiosk', -11.5 - Math.random() * 3, -168, 0.9 + Math.random() * 0.2);
        else spawnProp('umbrella', -11 - Math.random() * 11, -168, 0.95 + Math.random() * 0.3);
      }
      cursors.beach = distance + 168 + 12 + Math.random() * 9;
    }
    // edifícios à direita: casario colorido do Rio ↔ torres de Manhattan
    if (distance + 186 > cursors.buildR) {
      const kind = Math.random() < night ? 'tower' : 'house';
      spawnProp(kind, 11.5 + Math.random() * 3.5, -186, kind === 'tower' ? 0.95 + Math.random() * 0.4 : 1);
      if (night > 0.45 && Math.random() < 0.3) spawnProp('billboard', 8.8, -172 - Math.random() * 8, 0.95, { y: 0 });
      cursors.buildR = distance + 186 + (kind === 'tower' ? 15 : 9.5) + Math.random() * 5;
    }
    // do outro lado da baía/harbor à esquerda: morros do Rio ↔ skyline de Manhattan
    if (distance + 200 > cursors.buildL) {
      if (night > 0.42) spawnProp('tower', -52 - Math.random() * 26, -195, 1.1 + Math.random() * 0.55);
      else if (Math.random() < 0.45) spawnProp('hillTown', -95 - Math.random() * 20, -198, 1.3);
      cursors.buildL = distance + 200 + 24 + Math.random() * 14;
    }
    // morros com casinhas coloridas à direita (Rio) — sobem no crepúsculo
    if (distance + 192 > cursors.hill) {
      if (night < 0.75) spawnProp('hillTown', 30 + Math.random() * 16, -192, 1.0 + Math.random() * 0.4);
      cursors.hill = distance + 192 + 42 + Math.random() * 20;
    }
    // pontes passando por cima da pista (altas o suficiente: nunca colidem)
    if (distance + 190 > cursors.bridge) {
      spawnProp(night > 0.5 ? 'bridgeNY' : 'bridgeRio', 0, -190, 1);
      cursors.bridge = distance + 190 + 430 + Math.random() * 120;
    }
    // táxis amarelos passando na avenida lateral em NY
    if (distance + 165 > cursors.taxi) {
      if (night > 0.55) spawnProp('taxi', 8.6, -165, 1);
      cursors.taxi = distance + 165 + 42 + Math.random() * 35;
    }
  }

  // ---------------- atualização ----------------
  const tmpC = new THREE.Color();
  let night = 0;
  let clock = 0;

  function update(dt, distance, speed) {
    clock += dt;
    const phase = (distance % CFG.cycle) / CFG.cycle;
    night = (1 - Math.cos(phase * Math.PI * 2)) / 2;

    skyMat.uniforms.uZenith.value.copy(RIO.zenith).lerp(NY.zenith, night);
    skyMat.uniforms.uMid.value.copy(RIO.mid).lerp(NY.mid, night);
    skyMat.uniforms.uHorizon.value.copy(RIO.horizon).lerp(NY.horizon, night);
    skyMat.uniforms.uGlow.value.copy(RIO.glow).lerp(NY.glow, night);
    skyMat.uniforms.uSunDir.value.copy(SUN_DIR).lerp(MOON_DIR, night).normalize();

    scene.fog.color.copy(RIO.fog).lerp(NY.fog, night);
    scene.fog.near = RIO.fogNear + (NY.fogNear - RIO.fogNear) * night;
    scene.fog.far = RIO.fogFar + (NY.fogFar - RIO.fogFar) * night;

    hemi.color.copy(RIO.hemiSky).lerp(NY.hemiSky, night);
    hemi.groundColor.copy(RIO.hemiGround).lerp(NY.hemiGround, night);
    hemi.intensity = RIO.hemiI + (NY.hemiI - RIO.hemiI) * night;
    sun.color.copy(RIO.sun).lerp(NY.sun, night);
    sun.intensity = RIO.sunI + (NY.sunI - RIO.sunI) * night;
    sun.position.set(-13 + night * 7, 36 + night * 6, 24 + night * 2);
    fill.color.copy(RIO.fill).lerp(NY.fill, night);
    fill.intensity = RIO.fillI + (NY.fillI - RIO.fillI) * night;

    groundMat.color.copy(RIO.ground).lerp(NY.ground, night);
    sideStreetMat.color.copy(RIO.road).lerp(NY.road, night);
    sideMat.color.copy(RIO.side).lerp(NY.side, night);
    roadMat.color.copy(RIO.road).lerp(NY.road, night);
    curbMat.color.setHex(0xf5c400).lerp(tmpC.setHex(0xcbd5e1), night);
    sandMat.color.copy(RIO.sand).lerp(NY.sand, night);
    waterMat.color.copy(RIO.water).lerp(NY.water, night);
    waterMat.emissive.setHex(0xff8a3d).lerp(tmpC.setHex(0x2e86c9), night);
    waterMat.emissiveIntensity = 0.18 + night * 0.06;
    mosaicMat.opacity = Math.max(0, 1 - night * 1.4);
    foamMat.opacity = 0.55 * (1 - night * 0.6);
    poolMat.opacity = night * 0.42;
    cloudMat.color.copy(RIO.cloud).lerp(NY.cloud, night);

    const sunA = Math.max(0, 1 - night * 1.25);
    sunGroup.visible = sunA > 0.01;
    sunDisc.material.opacity = sunA;
    sunHalo.material.opacity = sunA * 0.8;
    const moonA = Math.max(0, (night - 0.3) / 0.7);
    moonGroup.visible = moonA > 0.01;
    moonDisc.material.opacity = moonA;
    moonHalo.material.opacity = moonA * 0.65;
    starMat.opacity = Math.max(0, (night - 0.32) / 0.68);

    // janelas acendem nos prédios e fachadas
    kit.setLights(night);
    rioMarks.setNight(night, clock);
    nyMarks.setNight(night, clock);

    // paralaxe suave dos marcos (nunca passam da câmera nem saltam)
    rioMarks.group.visible = night < 0.96;
    rioMarks.group.scale.y = Math.max(0.001, 1 - Math.pow(night, 1.8));
    nyMarks.group.visible = night > 0.04;
    nyMarks.group.scale.y = Math.max(0.001, Math.pow(night, 1.5));

    // rolagem do asfalto, ondas e nuvens
    roadTex.offset.y += (speed * dt) / TILE;
    mosaicTex.offset.y += (speed * dt) / 12;
    waterTex.offset.y += (speed * dt) / 26;
    waterTex.offset.x = Math.sin(clock * 0.4) * 0.04;
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.position.x += dt * (0.6 + i * 0.07);
      c.position.z += speed * dt * 0.03;
      if (c.position.x > 190) c.position.x = -190;
      if (c.position.z > -60) c.position.z = -230;
    }

    spawnScenery(distance, night);
    for (const p of active) {
      const mult = p.kind === 'taxi' ? 0.72 : 1;
      p.z += speed * dt * mult;
      p.mesh.position.z = p.z;
      if (p.kind === 'taxi') p.mesh.position.y = Math.sin(clock * 22 + p.z) * 0.015;
    }
    recycle();
  }

  return {
    update,
    getNight: () => night,
    roadTex,
    hemi, sun, sky,
  };
}

// ==================================================================
// Texturas
// ==================================================================
function mergePartsWithUV(parts) {
  // como mergeParts não usa UV, construímos malha simples com UVs preservados (para decals com textura)
  const pos = [], norm = [], uv = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(new THREE.Matrix4().makeTranslation(p.x || 0, p.y || 0, p.z || 0));
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv.array;
    for (let i = 0; i < pa.length; i += 3) {
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      norm.push(na[i], na[i + 1], na[i + 2]);
    }
    for (let i = 0; i < ua.length; i += 2) uv.push(ua[i], ua[i + 1]);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

function makeRoadTexture() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d5d2dc';
    g.fillRect(0, 0, w, h);
    // granulação do asfalto
    for (let i = 0; i < 4500; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    const pxM = w / ROAD_W; // px por metro
    const toPx = (x) => (x + ROAD_W / 2) * pxM;

    // leito dos 3 trilhos: travessas + dormentes
    for (const laneX of CFG.lanes) {
      const cx = toPx(laneX);
      g.fillStyle = 'rgba(40,36,52,0.18)';
      g.fillRect(cx - 0.85 * pxM, 0, 1.7 * pxM, h);
      // travessas de concreto
      g.fillStyle = 'rgba(72,68,86,0.48)';
      const step = (h / 24) * 0.85;
      for (let y = 0; y < h; y += step) {
        g.fillRect(cx - 0.78 * pxM, y, 1.56 * pxM, step * 0.32);
      }
      // trilhos brilhantes desenhados sob os trilhos 3D
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(toPx(laneX - 0.54) - 2.5, 0, 5, h);
      g.fillRect(toPx(laneX + 0.54) - 2.5, 0, 5, h);
    }

    // faixas tracejadas discretas entre pistas
    g.fillStyle = 'rgba(255,250,235,0.42)';
    for (const x of [-1.175, 1.175]) {
      for (let y = 8; y < h; y += h / 4) {
        g.fillRect(toPx(x) - 2, y + h * 0.12, 4, h * 0.08);
      }
    }
    // faixa de pedestres na entrada de cada bloco (zebra)
    g.fillStyle = 'rgba(255,252,245,0.8)';
    for (let x = 18; x < w - 18; x += 34) g.fillRect(x, 10, 20, 58);

    // linhas de bordo amarelas
    g.fillStyle = '#f2c230';
    g.fillRect(toPx(-3.55), 0, 4, h);
    g.fillRect(toPx(3.55), 0, 4, h);
  });
  return t;
}

function makeWaveMosaicTexture() {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#f3efe6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#24242c';
    for (let k = -1; k < 3; k++) {
      const yBase = k * 96 + 24;
      g.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = yBase + Math.sin((x / w) * Math.PI * 2) * 22;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 4) {
        const y = yBase + 30 + Math.sin((x / w) * Math.PI * 2) * 22;
        g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
    }
  });
}

function makeWaterTexture() {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#9bc8dd';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.32)' : 'rgba(20,60,95,0.2)';
      const y = Math.random() * h;
      g.fillRect(Math.random() * w, y, 14 + Math.random() * 36, 2 + Math.random() * 2);
    }
  });
}

// Fachadas com janelas acesas só no emissiveMap (paredes não brilham à noite)
function makeFacadeMaps(style) {
  const palettes = {
    rio: { wall: '#f2ece2', frame: '#e3d7c8', win: '#3c4c63', litA: '#ffd480', litB: '#ffae52' },
    lime: { wall: '#d8d2c5', frame: '#bfb8a8', win: '#1b2433', litA: '#ffd984', litB: '#bfe6ff' },
    brick: { wall: '#b97c68', frame: '#8f5b4b', win: '#1b2230', litA: '#ffca6b', litB: '#ffe6a3' },
    glass: { wall: '#7d95b5', frame: '#5c7394', win: '#24364f', litA: '#8fe3ff', litB: '#ffd984' },
    dark: { wall: '#6a7590', frame: '#4d5670', win: '#141c2c', litA: '#ffd06b', litB: '#7fd8ff' },
  };
  const p = palettes[style];
  const w = 256, h = 512;
  const lit = [];
  for (let y = 34; y < h - 40; y += 40) {
    for (let x = 20; x < w - 20; x += 36) {
      lit.push({ x, y, on: Math.random() < 0.46, warm: Math.random() < 0.68 });
    }
  }
  const map = canvasTex(w, h, (g) => {
    g.fillStyle = p.wall;
    g.fillRect(0, 0, w, h);
    // linhas de andar / esquadrias
    g.fillStyle = p.frame;
    for (let y = 26; y < h - 30; y += 40) g.fillRect(0, y + 30, w, 4);
    for (const c of lit) {
      g.fillStyle = p.win;
      g.fillRect(c.x, c.y, 22, 26);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(c.x + 2, c.y + 2, 6, 22);
      // peitoril
      g.fillStyle = p.frame;
      g.fillRect(c.x - 2, c.y + 26, 26, 3);
    }
    // térreo com lojas / portas escuras
    g.fillStyle = p.frame;
    g.fillRect(0, h - 42, w, 42);
    g.fillStyle = '#2b3344';
    for (let x = 12; x < w - 12; x += 48) g.fillRect(x, h - 36, 32, 30);
  });
  const em = canvasTex(w, h, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    for (const c of lit) {
      if (!c.on) continue;
      g.fillStyle = c.warm ? p.litA : p.litB;
      g.fillRect(c.x, c.y, 22, 26);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  em.wrapS = em.wrapT = THREE.RepeatWrapping;
  return { map, em };
}

// Fachada colonial carioca: 4 andares, 3 janelas com venezianas, sacadas e térreo de loja
function makeRioHouseFacade() {
  const cols = [22, 110, 198], rows = [26, 136, 246, 356];
  const lit = [];
  for (const y of rows) for (const x of cols) lit.push({ x, y, on: Math.random() < 0.55 });
  const map = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#fbf8f2';
    g.fillRect(0, 0, w, h);
    // molduras claras / platibandas
    g.fillStyle = '#efe6d8';
    for (const y of rows) g.fillRect(0, y + 80, w, 10);
    for (const c of lit) {
      const isBalcony = c.y === 136 || c.y === 246;
      // venezianas laterais verdes
      g.fillStyle = '#2c6e58';
      g.fillRect(c.x - 13, c.y, 12, 56);
      g.fillRect(c.x + 37, c.y, 12, 56);
      // janela
      g.fillStyle = '#2b3a4d';
      g.fillRect(c.x, c.y, 36, 56);
      g.fillStyle = '#efe6d8';
      g.fillRect(c.x - 4, c.y - 6, 44, 7);
      g.fillRect(c.x - 3, c.y + 56, 42, 6);
      if (isBalcony) {
        // guarda-corpo da sacada
        g.fillStyle = '#2a323e';
        g.fillRect(c.x - 10, c.y + 42, 56, 4);
        for (let bx = c.x - 8; bx < c.x + 44; bx += 7) g.fillRect(bx, c.y + 42, 2, 20);
        g.fillRect(c.x - 10, c.y + 60, 56, 4);
      }
    }
    // portas do térreo
    g.fillStyle = '#efe6d8';
    g.fillRect(0, 452, w, 60);
    for (const x of [30, 110, 190]) {
      g.fillStyle = '#3b2c26';
      g.fillRect(x, 460, 36, 52);
    }
  });
  const em = canvasTex(256, 512, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 512);
    for (const c of lit) {
      if (!c.on) continue;
      g.fillStyle = '#ffcf78';
      g.fillRect(c.x + 2, c.y + 2, 32, 52);
    }
  });
  return { map, em };
}

// ==================================================================
// Marcos do Rio (Pão de Açúcar, bondinhos, Cristo, Dois Irmãos)
// ==================================================================
function makeLoafGeometry(rBase, height, colorTop, colorBase) {
  // perfil arredondado de monólito granítico (Pão de Açúcar)
  const pts = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // curva: sobe íngreme e arredonda no topo como um pão de açúcar
    const r = rBase * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.4))) * (0.86 + 0.14 * Math.sin(t * Math.PI));
    pts.push(new THREE.Vector2(i === N ? 0.01 : r, t * height));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  // pinta base verde (vegetação) e topo granito por vértice
  const pa = geo.attributes.position;
  const cols = [];
  const cTop = new THREE.Color(colorTop), cBase = new THREE.Color(colorBase);
  const tmp = new THREE.Color();
  for (let i = 0; i < pa.count; i++) {
    const f = pa.getY(i) / height;
    tmp.copy(cBase).lerp(cTop, Math.min(1, Math.max(0, (f - 0.12) / 0.28)));
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}

function buildRioLandmarks(scene) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });

  // Pão de Açúcar + Morro da Urca sobre a baía (bem enquadrados na corrida e no menu)
  const sugarGroup = new THREE.Group();
  sugarGroup.position.set(-8, 0, -215);
  const urca = new THREE.Mesh(makeLoafGeometry(22, 28, 0x9c939e, 0x2f6e45), mat);
  urca.position.set(-20, 0, 10);
  const loaf = new THREE.Mesh(makeLoafGeometry(19, 50, 0xb8abb8, 0x2f6e45), mat);
  loaf.position.set(6, 0, 0);
  const mainland = new THREE.Mesh(makeLoafGeometry(16, 18, 0x8c8594, 0x2b6340), mat);
  mainland.position.set(-46, 0, 18);
  sugarGroup.add(urca, loaf, mainland);

  // cabos do bondinho + 2 bondinhos vermelhos que sobem e descem
  const cableMat = new THREE.LineBasicMaterial({ color: 0x2c2436, fog: false });
  const seg1 = [new THREE.Vector3(-46, 17.5, 18), new THREE.Vector3(-20, 28, 10)];
  const seg2 = [new THREE.Vector3(-20, 28, 10), new THREE.Vector3(6, 49, 0)];
  for (const [a, b] of [seg1, seg2]) {
    for (const dz of [-0.5, 0.5]) {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(a.x, a.y, a.z + dz), new THREE.Vector3(b.x, b.y, b.z + dz),
      ]);
      sugarGroup.add(new THREE.Line(g, cableMat));
    }
  }
  const carGeo = mergeParts([
    part(GEO.box, 0xe8303c, 0, 0, 0, 2.8, 2.2, 2.4),
    part(GEO.box, 0x24202e, 0, 0.35, 0, 2.9, 0.7, 2.5),
    part(GEO.box, 0x24202e, 0, 1.7, 0, 0.18, 1.2, 0.18),
  ]);
  const cableCars = [];
  for (const [a, b, ph] of [[seg1[0], seg1[1], 0], [seg2[0], seg2[1], 2.1]]) {
    const car = new THREE.Mesh(carGeo, mat);
    sugarGroup.add(car);
    cableCars.push({ car, a, b, ph });
  }
  group.add(sugarGroup);

  // Corcovado com o Cristo Redentor (braços abertos = silhueta inconfundível)
  const corcovado = new THREE.Group();
  corcovado.position.set(26, 0, -240);
  const peak = new THREE.Mesh(makeLoafGeometry(30, 52, 0x5b6678, 0x2d5c40), mat);
  corcovado.add(peak);
  const christGeo = mergeParts([
    part(GEO.box, 0xf4efe8, 0, 4.5, 0, 2.6, 9, 2.4),
    part(GEO.sphere, 0xf4efe8, 0, 9.8, 0, 2.2, 2.4, 2.2),
    part(GEO.box, 0xf4efe8, 0, 7.6, 0, 15.5, 1.8, 1.9),
    part(GEO.box, 0x8f8a96, 0, -0.4, 0, 5, 1.2, 4.5),
  ]);
  const christ = new THREE.Mesh(christGeo, mat);
  christ.position.set(0, 50, 0);
  corcovado.add(christ);
  group.add(corcovado);

  // Morro Dois Irmãos (duas elevações gémeas arredondadas) ao fundo direito
  const dois = new THREE.Group();
  dois.position.set(86, 0, -250);
  const m1 = new THREE.Mesh(makeLoafGeometry(24, 44, 0x4c7d5c, 0x2c5b40), mat);
  const m2 = new THREE.Mesh(makeLoafGeometry(23, 38, 0x4c7d5c, 0x2c5b40), mat);
  m1.position.x = -16; m2.position.x = 15;
  dois.add(m1, m2);
  group.add(dois);

  scene.add(group);

  return {
    group,
    setNight(n, clock) {
      for (const c of cableCars) {
        const t = Math.sin(clock * 0.35 + c.ph) * 0.5 + 0.5;
        c.car.position.lerpVectors(c.a, c.b, t);
        c.car.position.y -= 2.2;
      }
    },
  };
}

// ==================================================================
// Marcos de Nova York (Estátua da Liberdade, Empire State, Chrysler, One WTC)
// ==================================================================
function buildNyLandmarks(scene) {
  const group = new THREE.Group();
  const win = makeFacadeMaps('lime');
  const bodyMat = new THREE.MeshLambertMaterial({
    color: 0x6f7fa0, map: win.map, emissive: 0xffffff, emissiveMap: win.em, emissiveIntensity: 0.9, fog: false,
  });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x53617d, fog: false });
  const crownMat = new THREE.MeshLambertMaterial({
    color: 0xd8e8ff, emissive: 0x9cc8ff, emissiveIntensity: 0.8, fog: false,
  });

  // Empire State: blocos escalonados + coroa iluminada + agulha
  const esb = new THREE.Group();
  esb.position.set(28, 0, -265);
  const tiers = [[20, 28, 20], [15, 22, 15], [10, 16, 10], [6, 10, 6]];
  let y = 0;
  for (const [w, h, d] of tiers) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    m.position.y = y + h / 2;
    esb.add(m);
    y += h;
  }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 6, 8), crownMat);
  crown.position.y = y + 3;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.42, 12, 6), crownMat);
  spire.position.y = y + 12;
  esb.add(crown, spire);
  group.add(esb);

  // Chrysler: coroa de arcos de metal prateado
  const chrysler = new THREE.Group();
  chrysler.position.set(-40, 0, -275);
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(14, 50, 14), bodyMat);
  cBody.position.y = 25;
  chrysler.add(cBody);
  for (let i = 0; i < 4; i++) {
    const r = 6.5 - i * 1.4;
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, 4.4, 8), crownMat);
    arch.position.y = 50 + i * 4 + 2.2;
    chrysler.add(arch);
  }
  const cNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.32, 14, 6), crownMat);
  cNeedle.position.y = 75;
  chrysler.add(cNeedle);
  group.add(chrysler);

  // One World Trade: prisma afunilado de vidro azul + antena
  const wtcMat = new THREE.MeshLambertMaterial({
    color: 0x4c86b8, map: win.map, emissive: 0x7fd4ff, emissiveMap: win.em, emissiveIntensity: 0.65, fog: false,
  });
  const wtc = new THREE.Group();
  wtc.position.set(-82, 0, -295);
  const wBody = new THREE.Mesh(new THREE.CylinderGeometry(7, 12, 82, 4).rotateY(Math.PI / 4), wtcMat);
  wBody.position.y = 41;
  const wSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.7, 22, 6), crownMat);
  wSpire.position.y = 92;
  wtc.add(wBody, wSpire);
  group.add(wtc);

  // Estátua da Liberdade na água à esquerda (tocha dourada brilhante)
  const lib = new THREE.Group();
  lib.position.set(-22, -0.2, -210);
  const libMat = new THREE.MeshLambertMaterial({ color: 0x3fa88c, fog: false });
  const pedMat = new THREE.MeshLambertMaterial({ color: 0x8c7f78, fog: false });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), pedMat);
  ped.position.y = 5;
  const robe = new THREE.Mesh(new THREE.ConeGeometry(3.6, 18, 10), libMat);
  robe.position.y = 10 + 9;
  const headL = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8), libMat);
  headL.position.y = 30;
  const crownRing = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.6, 7), libMat);
  crownRing.position.y = 32;
  crownRing.rotation.x = Math.PI;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 11, 8), libMat);
  arm.position.set(3.1, 32, 0);
  arm.rotation.z = -0.22;
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.5, 2.4, 8), crownMat);
  torch.position.set(4.3, 38.4, 0);
  const torchGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffc84d, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  torchGlow.position.set(4.3, 39.8, 0);
  torchGlow.scale.set(14, 14, 1);
  lib.add(ped, robe, headL, crownRing, arm, torch, torchGlow);
  group.add(lib);

  scene.add(group);

  return {
    group,
    setNight(n, clock) {
      bodyMat.emissiveIntensity = 0.25 + n * 1.2;
      wtcMat.emissiveIntensity = 0.25 + n * 0.8;
      crownMat.emissiveIntensity = 0.4 + n * 1.2;
      torchGlow.material.opacity = 0.35 + n * 0.6;
    },
  };
}

// ==================================================================
// Kits de cenografia reutilizáveis (pools)
// ==================================================================
function makeKits() {
  const winMats = [];
  for (const style of ['rio', 'lime', 'brick', 'glass', 'dark']) {
    const maps = makeFacadeMaps(style);
    const isRio = style === 'rio';
    const m = new THREE.MeshLambertMaterial({
      color: 0xffffff, map: maps.map,
      emissive: 0xffffff, emissiveMap: maps.em, emissiveIntensity: isRio ? 0.2 : 0.08,
      userData: { baseEm: isRio ? 0.2 : 0.06, nightEm: isRio ? 0.85 : 1.35 },
    });
    winMats.push(m);
  }

  const trimMat = vcMat();
  const vcEmissiveLamp = new THREE.MeshLambertMaterial({ color: 0xffe7ad, emissive: 0xffc857, emissiveIntensity: 0.5 });

  // Palmeira curva: tronco segmentado + 7 folhas alongadas curvas + cocos (1 mesh)
  const palmGeo = makePalmGeometry();

  // Guarda-sol de praia listrado + cadeira (1 mesh)
  const umbrellaColors = [[0xff3d5a, 0xffffff], [0x1fc8b8, 0xffffff], [0xffb400, 0xff3d2e], [0x3a86ff, 0xffffff]];
  const umbrellaGeos = umbrellaColors.map(([a, b]) => mergeParts([
    part(GEO.cyl, 0xf6efe2, 0, 1.15, 0, 0.07, 2.3, 0.07),
    { geo: stripedCanopy(1.35, 0.68, 2.5, 8, a, b), keepColor: true },
    part(GEO.box, a, 0.75, 0.3, 0.5, 0.55, 0.06, 0.6, 0.3),
    part(GEO.box, a, 0.75, 0.55, 0.82, 0.55, 0.55, 0.06, -0.4),
  ]));

  // Quisco de praia: balcão + postes + telhado de 8 faces listrado
  const kioskGeos = [[0xef4444, 0xfff6e5], [0x0ea5e9, 0xfff6e5], [0xf59e0b, 0x10b981]].map(([a, b]) => mergeParts([
    part(GEO.box, 0xf7efe2, 0, 0.6, 0, 2.6, 1.2, 2.4),
    part(GEO.box, 0xd97706, 0, 1.22, 0, 2.8, 0.08, 2.6),
    part(GEO.cyl, 0xf6efe2, -1.2, 2.0, -1.1, 0.1, 1.6, 0.1),
    part(GEO.cyl, 0xf6efe2, 1.2, 2.0, -1.1, 0.1, 1.6, 0.1),
    part(GEO.cyl, 0xf6efe2, -1.2, 2.0, 1.1, 0.1, 1.6, 0.1),
    part(GEO.cyl, 0xf6efe2, 1.2, 2.0, 1.1, 0.1, 1.6, 0.1),
    { geo: stripedCanopy(2.3, 1.0, 3.65, 8, a, b), keepColor: true },
  ]));

  // Prédio residencial do Rio: fachada colonial de 4 andares + telhado terracota
  const rioFacade = makeRioHouseFacade();
  const rioBodyMats = [0xf28c6b, 0xf4c95d, 0x4cc3d9, 0xf29bb4, 0x9ad98b, 0xf2efe9].map((hex) => {
    const m = new THREE.MeshLambertMaterial({
      color: hex, map: rioFacade.map, emissive: 0xffffff, emissiveMap: rioFacade.em,
      emissiveIntensity: 0.2,
    });
    m.userData = { baseEm: 0.2, nightEm: 0.9 };
    winMats.push(m);
    return m;
  });

  const houseTrimGeo = mergeParts([
    { geo: hipRoofGeo(5.1, 5.1, 1.45), keepColor: true },
    part(GEO.box, 0xf7f0e6, 0, 0.06, 0, 5.06, 0.16, 5.06),
    part(GEO.box, 0xd97757, 3.0, 0.75, 0, 1.5, 1.5, 3.4), // laje lateral baixa
    part(GEO.box, 0xf7f0e6, 3.0, 1.53, 0, 1.62, 0.1, 3.52),
    part(GEO.cyl, 0x2a2d36, 3.0, 2.02, 0.7, 0.72, 0.88, 0.72),
  ]);
  const houseBodyGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  function buildPalm() {
    const m = new THREE.Mesh(palmGeo, trimMat);
    m.castShadow = true;
    return m;
  }

  function buildUmbrella() {
    const m = new THREE.Mesh(umbrellaGeos[(Math.random() * umbrellaGeos.length) | 0], trimMat);
    m.castShadow = true;
    return m;
  }

  function buildKiosk() {
    const m = new THREE.Mesh(kioskGeos[(Math.random() * kioskGeos.length) | 0], trimMat);
    m.castShadow = true;
    return m;
  }

  function buildHouse() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(houseBodyGeo, rioBodyMats[0]);
    const trim = new THREE.Mesh(houseTrimGeo, trimMat);
    g.add(body, trim);
    body.scale.set(4.6, 6.5, 4.6);
    trim.position.y = 6.5;
    g.userData.pickStyle = () => {
      body.material = rioBodyMats[(Math.random() * rioBodyMats.length) | 0];
      const h = 4.5 + Math.random() * 6;
      body.scale.set(4.6, h, 4.6);
      trim.position.y = h;
    };
    return g;
  }

  // Conjunto de morro (morro verde com casinhas coloridas empilhadas)
  const hillPalette = [0xf26b5e, 0xf7c948, 0x42c6b9, 0x5b9bf8, 0xf59fc0, 0xffe8c2, 0xe07a3c];
  const hillGeos = [0, 1, 2].map(() => {
    const parts = [];
    // encosta em degraus
    parts.push(part(GEO.box, 0x2e6b44, 0, 4, 0, 22, 8, 14, 0, 0, 0));
    parts.push(part(GEO.box, 0x387d50, 0, 9, -2, 15, 6, 10));
    for (let i = 0; i < 26; i++) {
      const t = Math.random();
      const x = (Math.random() - 0.5) * (20 - t * 7);
      const y = 2 + t * 13 + Math.random() * 2;
      const z = 4 - t * 7 + (Math.random() - 0.5) * 3;
      const col = hillPalette[(Math.random() * hillPalette.length) | 0];
      parts.push(part(GEO.box, col, x, y, z, 2.1 + Math.random(), 2 + Math.random() * 1.2, 2.2));
      parts.push(part(GEO.box, 0xf7f2e8, x, y + 0.2, z + 1.15, 1.3, 0.7, 0.06));
    }
    return mergeParts(parts);
  });

  function buildHillTown() {
    const m = new THREE.Mesh(hillGeos[(Math.random() * hillGeos.length) | 0], trimMat);
    return m;
  }

  // Arranha-céus de NY: corpo com janelas + recuos no topo + caixa d'água no teto (clássico NY!)
  const towerBodyMats = [winMats[1], winMats[2], winMats[3], winMats[4]].map((m) => {
    const c = m.clone();
    c.userData = { baseEm: 0.12, nightEm: 1.35 };
    winMats.push(c);
    return c;
  });
  // trim do arranha-céus desenhado em metros reais para uma base de 8m (escala uniforme)
  const towerTrimGeos = [0, 1, 2].map((i) => {
    const parts = [
      part(GEO.box, i === 0 ? 0xc9c2b4 : 0x3c4860, 0, 0.25, 0, 8.3, 0.5, 8.3),
      part(GEO.box, 0x4a5872, 0, 1.5, 0, 5.2, 2.0, 5.2),
      part(GEO.box, 0x6a7b96, 0, 2.6, 0, 5.5, 0.25, 5.5),
    ];
    if (i !== 2) {
      // caixa d'água de madeira com teto cônico: ícone de Nova York!
      parts.push(part(GEO.cyl, 0x6b4a35, -2.6, 1.5, 2.4, 1.3, 1.5, 1.3));
      parts.push(part(GEO.cone, 0x2d2a30, -2.6, 2.55, 2.4, 1.55, 0.6, 1.55));
    } else {
      parts.push(part(GEO.cyl, 0xaeb8c8, 0, 5.2, 0, 0.22, 5.2, 0.22));
      parts.push(part(GEO.sphere, 0xff3344, 0, 7.9, 0, 0.45, 0.45, 0.45));
    }
    return mergeParts(parts);
  });

  function buildTower() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(houseBodyGeo, towerBodyMats[0]);
    const trim = new THREE.Mesh(towerTrimGeos[0], trimMat);
    g.add(body, trim);
    body.scale.set(8, 30, 8);
    trim.position.y = 30;
    g.userData.pickStyle = () => {
      body.material = towerBodyMats[(Math.random() * towerBodyMats.length) | 0];
      const w = 7.5 + Math.random() * 4;
      const h = 26 + Math.random() * 34;
      body.scale.set(w, h, w);
      trim.scale.setScalar(w / 8);
      trim.position.y = h - 0.1;
    };
    return g;
  }

  // Poste de luz com braço curvo (1 mesh de estrutura + 1 mesh de lâmpadas)
  const lampPoleGeo = mergeParts([
    part(GEO.cyl, 0x2a3140, 0, 2.4, 0, 0.14, 4.8, 0.14),
    part(GEO.box, 0x2a3140, -0.55, 4.85, 0, 1.2, 0.1, 0.1, 0, 0, -0.15),
    part(GEO.box, 0x3a4354, 0, 0.4, 0, 0.24, 0.8, 0.24),
  ]);
  const lampBulbGeo = mergeParts([
    part(GEO.box, 0xffffff, -1.05, 4.78, 0, 0.42, 0.14, 0.24),
  ]);

  function buildLamp() {
    const g = new THREE.Group();
    const p = new THREE.Mesh(lampPoleGeo, trimMat);
    const b = new THREE.Mesh(lampBulbGeo, vcEmissiveLamp);
    g.add(p, b);
    return g;
  }

  // Letreiro neon de rua (placa emissiva + suporte)
  const neonTexs = [
    ['DELI 24H', '#ff3d8b', '#2b0a1e'],
    ['TAXI', '#ffd21f', '#241c00'],
    ['NYC', '#2ee6ff', '#042230'],
    ['METRO', '#6dff8a', '#04280f'],
  ].map(([txt, col, bg]) => canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = col;
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = col;
    g.font = '900 52px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, w / 2, h / 2 + 3);
  }));
  const neonMats = neonTexs.map((tex) => new THREE.MeshLambertMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.1,
  }));
  const neonFrameGeo = mergeParts([
    part(GEO.box, 0x1a1e2a, 0, 6.4, 0, 3.8, 2.1, 0.22),
    part(GEO.box, 0x262d3d, -1.2, 3.0, 0, 0.14, 6.0, 0.14),
    part(GEO.box, 0x262d3d, 1.2, 3.0, 0, 0.14, 6.0, 0.14),
    part(GEO.box, 0x262d3d, 0, 5.4, -0.3, 3.2, 0.12, 0.12, 0.5),
  ]);

  function buildBillboard() {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(neonFrameGeo, trimMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.8), neonMats[0]);
    face.position.set(0, 6.4, 0.13);
    g.add(frame, face);
    g.userData.pickStyle = () => {
      face.material = neonMats[(Math.random() * neonMats.length) | 0];
    };
    return g;
  }

  // Ponte suspensa estilo NY (Brooklyn / Manhattan Bridge em laranja-aço)
  const bridgeNYGeo = makeSuspensionBridgeGeometry(0xd94f38, 0x3a465e);
  // Ponte Rio–Niterói: tabuleiro claro com grande vão central em arco e pilares fora da pista
  const bridgeRioGeo = mergeParts([
    part(GEO.box, 0xd8d2c7, 0, 15.5, 0, 170, 1.8, 8.5),
    part(GEO.box, 0xf2c11e, 0, 16.6, 3.9, 170, 0.5, 0.35),
    part(GEO.box, 0xf2c11e, 0, 16.6, -3.9, 170, 0.5, 0.35),
    part(GEO.box, 0xbdb5a8, -16, 7.5, 0, 3.2, 15, 7),
    part(GEO.box, 0xbdb5a8, 16, 7.5, 0, 3.2, 15, 7),
    part(GEO.box, 0xbdb5a8, -48, 7.5, 0, 3, 15, 7),
    part(GEO.box, 0xbdb5a8, 48, 7.5, 0, 3, 15, 7),
    // grande arco metálico central sobre a pista
    part(GEO.box, 0xc94f3d, 0, 22.5, 0, 44, 1.2, 1.2),
    part(GEO.box, 0xc94f3d, -22, 19, 0, 1.1, 7, 1.1),
    part(GEO.box, 0xc94f3d, 22, 19, 0, 1.1, 7, 1.1),
  ]);

  function buildBridgeNY() { return new THREE.Mesh(bridgeNYGeo, trimMat); }
  function buildBridgeRio() { return new THREE.Mesh(bridgeRioGeo, trimMat); }

  // Táxi amarelo de Nova York com faixa xadrez e luminoso TAXI no teto
  const taxiGeo = mergeParts([
    part(GEO.box, 0xffc400, 0, 0.62, 0, 1.85, 0.58, 4.1),
    part(GEO.box, 0xffc400, 0, 1.16, 0.15, 1.65, 0.54, 2.1),
    part(GEO.box, 0x182030, 0, 1.2, 0.15, 1.7, 0.4, 1.7),
    part(GEO.box, 0xffc400, 0, 1.18, 0.15, 1.74, 0.46, 0.16),
    part(GEO.box, 0x11151f, 0, 0.85, -0.15, 1.9, 0.12, 0.2),
    part(GEO.box, 0xfff6d6, 0, 1.52, 0.15, 0.65, 0.2, 0.32),
    // rodas
    part(GEO.cyl, 0x14171f, -0.9, 0.34, 1.25, 0.66, 0.26, 0.66, 0, 0, Math.PI / 2),
    part(GEO.cyl, 0x14171f, 0.9, 0.34, 1.25, 0.66, 0.26, 0.66, 0, 0, Math.PI / 2),
    part(GEO.cyl, 0x14171f, -0.9, 0.34, -1.25, 0.66, 0.26, 0.66, 0, 0, Math.PI / 2),
    part(GEO.cyl, 0x14171f, 0.9, 0.34, -1.25, 0.66, 0.26, 0.66, 0, 0, Math.PI / 2),
  ]);

  function buildTaxi() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(taxiGeo, trimMat);
    body.castShadow = true;
    g.add(body);
    return g;
  }

  return {
    build: {
      palm: buildPalm, umbrella: buildUmbrella, kiosk: buildKiosk,
      house: buildHouse, hillTown: buildHillTown, tower: buildTower,
      lamp: buildLamp, billboard: buildBillboard,
      bridgeNY: buildBridgeNY, bridgeRio: buildBridgeRio, taxi: buildTaxi,
    },
    setLights(n) {
      for (const m of winMats) {
        m.emissiveIntensity = m.userData.baseEm + n * m.userData.nightEm;
      }
      vcEmissiveLamp.emissiveIntensity = 0.35 + n * 1.6;
    },
  };
}

function makePalmGeometry() {
  const parts = [];
  // tronco levemente curvo em 4 segmentos
  let x = 0, y = 0;
  for (let i = 0; i < 4; i++) {
    const tilt = 0.06 + i * 0.04;
    parts.push(part(GEO.cyl, i % 2 ? 0x7d5a3c : 0x8f6a48, x, y + 0.55, 0, 0.32 - i * 0.03, 1.25, 0.32 - i * 0.03, 0, 0, -tilt));
    y += 1.12;
    x += 0.11 + i * 0.05;
  }
  const topX = x + 0.05, topY = y + 0.05;
  // folhas: lâminas longas inclinadas para fora, com leve queda na ponta
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (let seg = 0; seg < 2; seg++) {
      const r = 0.9 + seg * 1.25;
      const h = topY + 0.35 - seg * 0.62;
      parts.push(part(
        GEO.cone, seg === 0 ? 0x2e9e52 : 0x248545,
        topX + Math.cos(a) * r, h, Math.sin(a) * r,
        0.85 - seg * 0.2, 2.1, 0.16,
        Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15
      ));
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    parts.push(part(GEO.sphere, 0x6b4b2a, topX + Math.cos(a) * 0.22, topY - 0.1, Math.sin(a) * 0.22, 0.26, 0.26, 0.26));
  }
  return mergeParts(parts);
}

// Cone/pirâmide listrado feito de triângulos planos com cor por face (cores vivas)
function stripedCanopy(radius, height, apexY, sides, colA, colB) {
  const pos = [], col = [];
  const ca = new THREE.Color(colA), cb = new THREE.Color(colB);
  const baseY = apexY - height;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
    pos.push(0, apexY, 0, x1, baseY, z1, x0, baseY, z0);
    const c = i % 2 ? ca : cb;
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Telhado de 4 águas (hip roof) com base na origem (y=0) e cor terracota por vértice
function hipRoofGeo(w, d, h) {
  const hw = w / 2, hd = d / 2;
  const ridge = Math.max(0, hw - hd) * 0.7;
  const rL = [-ridge, h, 0], rR = [ridge, h, 0];
  const A = [-hw, 0, hd], B = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd];
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  tri(A, B, rR); tri(A, rR, rL);
  tri(C, D, rL); tri(C, rL, rR);
  tri(B, C, rR);
  tri(D, A, rL);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const c = new THREE.Color(0xd65a38);
  const col = [];
  for (let i = 0; i < pos.length / 3; i++) col.push(c.r, c.g, c.b);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function makeSuspensionBridgeGeometry(towerHex, cableHex) {
  const parts = [
    // tabuleiro alto
    part(GEO.box, 0x354052, 0, 14.8, 0, 190, 1.3, 9.5),
    part(GEO.box, towerHex, 0, 15.7, 4.6, 190, 0.7, 0.3),
    part(GEO.box, towerHex, 0, 15.7, -4.6, 190, 0.7, 0.3),
  ];
  // duas torres monumentais fora das pistas (x = ±30) com portais góticos
  for (const tx of [-30, 30]) {
    for (const tz of [-4.2, 4.2]) parts.push(part(GEO.box, towerHex, tx, 22, tz, 3.4, 44, 2.2));
    parts.push(part(GEO.box, towerHex, tx, 34, 0, 3.2, 2.6, 10));
    parts.push(part(GEO.box, towerHex, tx, 43, 0, 3.4, 2.4, 10.6));
  }
  // cabos principais em catenária aproximada por segmentos + pendurais
  for (const tz of [-4.3, 4.3]) {
    const pts = [];
    for (let x = -92; x <= 92; x += 4) {
      let y;
      if (x < -30) { const u = (x + 92) / 62; y = 16 + 28 * u * u; }
      else if (x > 30) { const u = (92 - x) / 62; y = 16 + 28 * u * u; }
      else { const u = x / 30; y = 26 + 18 * u * u; }
      pts.push(new THREE.Vector3(x, y, tz));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      parts.push(part(GEO.box, cableHex, mid.x, mid.y, mid.z, len + 0.1, 0.32, 0.32, 0, 0, ang));
      if (i % 2 === 0 && a.x > -30 && a.x < 30) {
        const drop = a.y - 15.4;
        if (drop > 0.5) parts.push(part(GEO.cyl, cableHex, a.x, 15.4 + drop / 2, tz, 0.09, drop, 0.09));
      }
    }
  }
  return mergeParts(parts);
}
