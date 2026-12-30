// O entregador: personagem estilizado articulado (ombro/cotovelo, quadril/joelho),
// mochila térmica de entrega com bandeirinha, acessórios por personagem, sombra no chão,
// anéis de ímã, bolha de escudo e chamas de mochila a jato.
import * as THREE from 'three';
import { CFG } from './config.js';
import { GEO, part, mergeParts, vcMat, shadowBlobTexture, glowSprite } from './art.js';

const STAND_H = 1.8;
const ROLL_H = 0.88;
const PIVOT = 0.88;

export function createPlayer(scene) {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  spin.position.y = PIVOT;
  root.add(spin);
  const body = new THREE.Group();
  body.position.y = -PIVOT;
  spin.add(body);

  const mats = {
    skin: new THREE.MeshLambertMaterial({ color: 0xb87a52 }),
    shirt: new THREE.MeshLambertMaterial({ color: 0xff6b1a }),
    pants: new THREE.MeshLambertMaterial({ color: 0x1d2d4a }),
    pack: new THREE.MeshLambertMaterial({ color: 0xffb627 }),
    accent: new THREE.MeshLambertMaterial({ color: 0xffd23f }),
    shoe: new THREE.MeshLambertMaterial({ color: 0xfff5e4 }),
    hair: new THREE.MeshLambertMaterial({ color: 0x2b1a12 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x1b1d29 }),
    white: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    metal: new THREE.MeshLambertMaterial({ color: 0x9aa8bd }),
    visor: new THREE.MeshLambertMaterial({ color: 0x38f2ff, emissive: 0x22d3ee, emissiveIntensity: 0.85 }),
  };

  const boxGeo = (w, h, d, ox = 0, oy = 0, oz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ox || oy || oz) g.translate(ox, oy, oz);
    return g;
  };
  const capsule = (r, len, ox = 0, oy = 0, oz = 0, sz = 1) => {
    const g = new THREE.CapsuleGeometry(r, len, 4, 10);
    g.scale(1, 1, sz);
    g.translate(ox, oy, oz);
    return g;
  };

  // ---------------- tronco e pescoço ----------------
  const chestGroup = new THREE.Group();
  chestGroup.position.y = 0.8;
  body.add(chestGroup);

  const chestGeo = mergeParts([
    part(capsule(0.27, 0.3, 0, 0.28, 0, 0.76), 0xffffff),
    // gola alta / capuz
    part(GEO.sphere, 0xe8e4dc, 0, 0.57, 0.06, 0.44, 0.22, 0.38),
    // zíper frontal e faixa refletiva nas costas (visível de costas)
    part(GEO.box, 0xf4f7ff, 0, 0.27, 0.208, 0.42, 0.075, 0.03),
    part(GEO.box, 0xf4f7ff, 0, 0.13, 0.2, 0.36, 0.04, 0.03),
    // cinto / cós da calça
    part(GEO.box, 0x1b2236, 0, -0.03, 0, 0.49, 0.09, 0.33),
  ]);
  // Tronco usa material da camisa; faixas ficam num mesh branco separado para não tingir
  const torso = new THREE.Mesh(capsule(0.27, 0.28, 0, 0.28, 0, 0.74), mats.shirt);
  torso.castShadow = true;
  const hood = new THREE.Mesh(GEO.sphere, mats.shirt);
  hood.scale.set(0.46, 0.22, 0.36);
  hood.position.set(0, 0.55, 0.08);
  const stripesGeo = mergeParts([
    part(GEO.box, 0xffffff, 0, 0.26, 0.203, 0.4, 0.07, 0.035),
    part(GEO.box, 0xffffff, 0, 0.24, -0.204, 0.44, 0.08, 0.03),
    part(GEO.box, 0x1b2236, 0, -0.03, 0, 0.5, 0.1, 0.34),
  ]);
  const stripes = new THREE.Mesh(stripesGeo, vcMat());
  chestGroup.add(torso, hood, stripes);
  chestGeo.dispose();

  // cachecol / bandana com duas pontas esvoaçantes nas costas
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 12), mats.accent);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.56, 0);
  chestGroup.add(collar);
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.08, 0.53, 0.22);
  const tailMesh = new THREE.Mesh(boxGeo(0.12, 0.05, 0.34, 0, 0, 0.15), mats.accent);
  scarfTail.add(tailMesh);
  chestGroup.add(scarfTail);

  // ---------------- mochila térmica de entrega ----------------
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.3, 0.32);
  chestGroup.add(packGroup);

  const packBody = new THREE.Mesh(boxGeo(0.62, 0.56, 0.34), mats.pack);
  packBody.castShadow = true;
  const packLid = new THREE.Mesh(boxGeo(0.65, 0.1, 0.37, 0, 0.3, 0), mats.dark);
  const packTrim = new THREE.Mesh(mergeParts([
    part(GEO.box, 0xffffff, 0, -0.03, 0.174, 0.54, 0.07, 0.02),
    part(GEO.box, 0xffffff, 0.314, -0.03, 0, 0.02, 0.07, 0.3),
    part(GEO.box, 0xffffff, -0.314, -0.03, 0, 0.02, 0.07, 0.3),
    part(GEO.box, 0x20242f, -0.2, 0, 0.02, 0.055, 0.58, 0.36),
    part(GEO.box, 0x20242f, 0.2, 0, 0.02, 0.055, 0.58, 0.36),
  ]), vcMat());
  // selo da marca: círculo com relâmpago
  const badgeTex = makePackBadgeTexture();
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }));
  badge.position.set(0, 0.11, 0.177);

  // tanques laterais (dão a silhueta da mochila a jato mesmo desligada)
  const tankL = new THREE.Mesh(GEO.cyl, mats.metal);
  tankL.scale.set(0.16, 0.44, 0.16);
  tankL.position.set(-0.36, -0.02, -0.02);
  const tankR = tankL.clone();
  tankR.position.x = 0.36;

  // haste com bandeirinha que balança
  const flagPole = new THREE.Mesh(GEO.cyl, mats.dark);
  flagPole.scale.set(0.025, 0.62, 0.025);
  flagPole.position.set(0.27, 0.55, 0.12);
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.27, 0.83, 0.12);
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 0, -0.2, 0, 0, -0.05, 0.34,
  ], 3));
  flagGeo.computeVertexNormals();
  const flagMesh = new THREE.Mesh(flagGeo, new THREE.MeshLambertMaterial({ color: 0xff3d2e, side: THREE.DoubleSide }));
  flagPivot.add(flagMesh);

  // chamas do jato (bicos dos tanques)
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.88 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff2a6 });
  const coneGeo = new THREE.ConeGeometry(0.12, 0.68, 8);
  coneGeo.rotateX(Math.PI);
  const flames = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group();
    f.position.set(s * 0.36, -0.28, -0.02);
    const outer = new THREE.Mesh(coneGeo, flameOuterMat);
    outer.position.y = -0.32;
    const inner = new THREE.Mesh(coneGeo, flameInnerMat);
    inner.scale.set(0.55, 0.68, 0.55);
    inner.position.y = -0.22;
    const glow = glowSprite(0xff9a3c, 1.25, 0.8);
    glow.position.y = -0.4;
    f.add(outer, inner, glow);
    f.visible = false;
    body.add(f);
    // posicionar em relação ao peito (mundo local do corpo): y ~ 0.82
    f.position.y = 0.8;
    flames.push(f);
  }
  packGroup.add(packBody, packLid, packTrim, badge, tankL, tankR, flagPole, flagPivot);

  // alças na frente do peito (visíveis na tela de início de frente para a câmera)
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(boxGeo(0.06, 0.48, 0.03), mats.dark);
    strap.position.set(s * 0.17, 0.29, -0.205);
    chestGroup.add(strap);
  }

  // ---------------- cabeça ----------------
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.56;
  body.add(headGroup);

  const neck = new THREE.Mesh(GEO.cyl, mats.skin);
  neck.scale.set(0.16, 0.16, 0.16);
  neck.position.y = -0.22;
  headGroup.add(neck);

  const head = new THREE.Mesh(GEO.sphere, mats.skin);
  head.scale.set(0.52, 0.54, 0.5);
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.268, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), mats.hair);
  hairCap.position.y = 0.015;
  headGroup.add(hairCap);

  // rosto (fica voltado para -z quando corre; na tela inicial giramos o corpo)
  const faceGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(GEO.sphere, mats.dark);
    eye.scale.set(0.055, 0.068, 0.04);
    eye.position.set(s * 0.088, 0.03, -0.24);
    faceGroup.add(eye);
    const ear = new THREE.Mesh(GEO.sphere, mats.skin);
    ear.scale.set(0.08, 0.11, 0.08);
    ear.position.set(s * 0.255, 0, 0);
    faceGroup.add(ear);
  }
  const nose = new THREE.Mesh(GEO.sphere, mats.skin);
  nose.scale.set(0.07, 0.06, 0.08);
  nose.position.set(0, -0.015, -0.255);
  faceGroup.add(nose);
  headGroup.add(faceGroup);

  // boné clássico
  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.accent);
  capCrown.position.y = 0.03;
  const capBrim = new THREE.Mesh(boxGeo(0.38, 0.045, 0.26, 0, 0, -0.13), mats.accent);
  capBrim.position.set(0, 0.07, -0.14);
  capBrim.rotation.x = 0.12;
  const capPatch = new THREE.Mesh(boxGeo(0.14, 0.09, 0.03), mats.white);
  capPatch.position.set(0, 0.15, -0.235);
  capGroup.add(capCrown, capBrim, capPatch);
  headGroup.add(capGroup);

  // rabo de cavalo (Marina) + fones
  const ponyGroup = new THREE.Group();
  const ponyBase = new THREE.Mesh(GEO.sphere, mats.hair);
  ponyBase.scale.set(0.22, 0.24, 0.26);
  ponyBase.position.set(0, -0.02, 0.3);
  ponyGroup.add(ponyBase);
  headGroup.add(ponyGroup);

  const phonesGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(GEO.cyl, mats.accent);
    cup.rotation.z = Math.PI / 2;
    cup.scale.set(0.16, 0.07, 0.16);
    cup.position.set(s * 0.27, 0.02, 0);
    phonesGroup.add(cup);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 14, Math.PI), mats.dark);
  band.position.y = 0.03;
  phonesGroup.add(band);
  headGroup.add(phonesGroup);

  // capacete com viseira (Zé Faísca)
  const helmetGroup = new THREE.Group();
  const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.accent);
  hDome.position.y = 0.035;
  const hVisor = new THREE.Mesh(boxGeo(0.42, 0.13, 0.08), mats.dark);
  hVisor.position.set(0, 0.07, -0.235);
  // faixa central do capacete
  const hStripe = new THREE.Mesh(boxGeo(0.09, 0.05, 0.56), mats.shirt);
  hStripe.position.set(0, 0.285, 0.0);
  helmetGroup.add(hDome, hStripe, hVisor);
  headGroup.add(helmetGroup);

  // coque (Lua)
  const bunGroup = new THREE.Group();
  const bun = new THREE.Mesh(GEO.sphere, mats.hair);
  bun.scale.set(0.25, 0.25, 0.25);
  bun.position.set(0, 0.27, 0.12);
  bunGroup.add(bun);
  headGroup.add(bunGroup);

  // cabeça de robô (Tico 9)
  const robotGroup = new THREE.Group();
  const rPlate = new THREE.Mesh(boxGeo(0.5, 0.2, 0.08), mats.dark);
  rPlate.position.set(0, 0.04, -0.235);
  const rVisor = new THREE.Mesh(boxGeo(0.42, 0.1, 0.06), mats.visor);
  rVisor.position.set(0, 0.04, -0.26);
  const rEarL = new THREE.Mesh(boxGeo(0.08, 0.2, 0.18), mats.metal);
  rEarL.position.set(-0.28, 0.02, 0);
  const rEarR = rEarL.clone();
  rEarR.position.x = 0.28;
  const antenna = new THREE.Mesh(GEO.cyl, mats.metal);
  antenna.scale.set(0.03, 0.26, 0.03);
  antenna.position.set(0.14, 0.34, 0);
  const antBall = new THREE.Mesh(GEO.sphere, mats.visor);
  antBall.scale.setScalar(0.11);
  antBall.position.set(0.14, 0.48, 0);
  robotGroup.add(rPlate, rVisor, rEarL, rEarR, antenna, antBall);
  headGroup.add(robotGroup);

  // ---------------- braços articulados ----------------
  const upperArmGeo = capsule(0.082, 0.19, 0, -0.14, 0);
  const foreArmGeo = capsule(0.068, 0.18, 0, -0.12, 0);
  const handGeo = new THREE.SphereGeometry(0.085, 10, 8);
  handGeo.translate(0, -0.27, -0.01);

  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.35, 1.31, 0);
    const sleeve = new THREE.Mesh(upperArmGeo, mats.shirt);
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(GEO.cyl, mats.accent);
    cuff.scale.set(0.17, 0.06, 0.17);
    cuff.position.y = -0.23;
    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    const fore = new THREE.Mesh(foreArmGeo, mats.skin);
    const hand = new THREE.Mesh(handGeo, mats.dark);
    elbow.add(fore, hand);
    shoulder.add(sleeve, cuff, elbow);
    body.add(shoulder);
    return { shoulder, elbow };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ---------------- pernas articuladas ----------------
  const thighGeo = capsule(0.1, 0.22, 0, -0.16, 0);
  const shinGeo = capsule(0.084, 0.21, 0, -0.16, 0);

  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.155, 0.8, 0);
    const thigh = new THREE.Mesh(thighGeo, mats.pants);
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    const shin = new THREE.Mesh(shinGeo, mats.pants);
    shin.castShadow = true;
    // tênis robusto com solado claro e detalhe de cor
    const shoeBody = new THREE.Mesh(boxGeo(0.22, 0.14, 0.34, 0, -0.36, -0.055), mats.shoe);
    const sole = new THREE.Mesh(boxGeo(0.23, 0.05, 0.36, 0, -0.44, -0.055), mats.dark);
    const heelTab = new THREE.Mesh(boxGeo(0.12, 0.08, 0.04, 0, -0.35, 0.11), mats.accent);
    knee.add(shin, shoeBody, sole, heelTab);
    hip.add(thigh, knee);
    body.add(hip);
    return { hip, knee };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ---------------- efeitos (escudo, ímã, sombra) ----------------
  const bubbleGroup = new THREE.Group();
  bubbleGroup.position.y = 1.0;
  const bubbleInner = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.28, 1),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.14, depthWrite: false })
  );
  const bubbleWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.29, 1),
    new THREE.MeshBasicMaterial({ color: 0x9fffc0, wireframe: true, transparent: true, opacity: 0.32, depthWrite: false })
  );
  bubbleGroup.add(bubbleInner, bubbleWire);
  bubbleGroup.visible = false;
  body.add(bubbleGroup);

  const magnetRings = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85 + i * 0.35, 0.97 + i * 0.35, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06 + i * 0.16;
    magnetRings.add(ring);
  }
  magnetRings.visible = false;
  body.add(magnetRings);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ map: shadowBlobTexture(), transparent: true, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  scene.add(shadowMesh);

  scene.add(root);

  // ---------------- estado ----------------
  const P = {
    group: root,
    x: 0, y: 0, vy: 0, vx: 0,
    lane: 1, targetLane: 1,
    laneFrom: 0, laneT: 0, switching: false,
    grounded: true, onRoof: false,
    rolling: false, rollT: 0, diving: false,
    height: STAND_H,
    shieldT: 0, jetT: 0, invuln: 0, landGrace: 0,
    coyoteT: 0, jumpBufT: 0,
    phase: 0, dead: false,
    halfW: 0.3, halfD: 0.34,
    groundY: 0, landImpact: 0,
    autoJump: false, autoRoll: false,
    deadVy: 0, deadY: 0, deadZ: 0, deadVZ: 0,
  };
  let squash = 0;
  let lean = 0;

  function doJumpNow() {
    P.vy = CFG.jumpV;
    P.grounded = false;
    P.onRoof = false;
    P.rolling = false;
    P.rollT = 0;
    P.diving = false;
    P.jumpBufT = 0;
    P.coyoteT = 0;
    P.height = STAND_H;
    squash = -0.25; // estica no impulso, comprime ao cair
  }

  P.reset = function () {
    P.x = 0; P.y = 0; P.vy = 0; P.vx = 0;
    P.lane = 1; P.targetLane = 1;
    P.laneFrom = 0; P.laneT = 0; P.switching = false;
    P.grounded = true; P.onRoof = false;
    P.rolling = false; P.rollT = 0; P.diving = false;
    P.height = STAND_H;
    P.shieldT = 0; P.jetT = 0; P.invuln = 0; P.landGrace = 0;
    P.coyoteT = 0; P.jumpBufT = 0;
    P.landImpact = 0; P.autoJump = false; P.autoRoll = false;
    P.dead = false; P.deadVy = 0; P.deadY = 0; P.deadZ = 0; P.deadVZ = 0;
    P.groundY = 0;
    squash = 0; lean = 0;
    spin.rotation.set(0, 0, 0);
    spin.position.set(0, PIVOT, 0);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    root.visible = true;
    shadowMesh.visible = true;
    body.position.y = -PIVOT;
    chestGroup.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    for (const f of flames) f.visible = false;
    bubbleGroup.visible = false;
    magnetRings.visible = false;
  };

  P.setCharacter = function (def) {
    const c = def.colors;
    mats.skin.color.set(c.skin);
    mats.shirt.color.set(c.shirt);
    mats.pants.color.set(c.pants);
    mats.pack.color.set(c.pack);
    mats.accent.color.set(c.accent);
    mats.shoe.color.set(c.shoe);
    mats.hair.color.set(c.hair || '#2b1a12');

    const st = def.style || 'cap';
    capGroup.visible = st === 'cap';
    ponyGroup.visible = st === 'ponytail';
    phonesGroup.visible = st === 'ponytail' || st === 'bun';
    helmetGroup.visible = st === 'helmet';
    bunGroup.visible = st === 'bun';
    robotGroup.visible = st === 'robot';
    hairCap.visible = st !== 'helmet' && st !== 'robot';
    faceGroup.visible = st !== 'robot';
    collar.visible = true;
  };

  P.shift = function (dir) {
    if (P.dead) return false;
    const next = P.targetLane + (Math.sign(dir) || 0);
    if (next < 0 || next > 2 || next === P.targetLane) return false;
    // novo movimento parte da posição atual: combina dois deslizes rápidos sem travar
    P.laneFrom = P.x;
    P.targetLane = next;
    P.laneT = 0;
    P.switching = true;
    return true;
  };

  P.jump = function () {
    if (P.jetT > 0 || P.dead) return false;
    if (P.grounded || P.coyoteT > 0) {
      doJumpNow();
      return true;
    }
    // guarda o comando para o pouso (buffer): nunca "come" um toque perto do chão
    P.jumpBufT = CFG.jumpBuffer;
    return false;
  };

  P.roll = function () {
    if (P.jetT > 0 || P.dead) return false;
    if (P.grounded) {
      P.rolling = true;
      P.rollT = CFG.rollTime;
      P.diving = false;
      P.jumpBufT = 0;
      P.height = ROLL_H;
      squash = 0.18;
      return true;
    }
    // no ar: mergulho rápido e rola ao tocar o chão
    P.diving = true;
    P.rolling = false;
    P.rollT = 0;
    P.vy = Math.min(P.vy, CFG.diveV);
    P.jumpBufT = 0;
    P.height = STAND_H;
    squash = 0.14;
    return 'dive';
  };

  P.consumeAutoJump = function () { const v = P.autoJump; P.autoJump = false; return v; };
  P.consumeAutoRoll = function () { const v = P.autoRoll; P.autoRoll = false; return v; };
  P.consumeLandImpact = function () { const v = P.landImpact; P.landImpact = 0; return v; };

  P.kill = function () {
    if (P.dead) return;
    P.dead = true;
    P.rolling = false;
    P.diving = false;
    P.deadVy = 10.5;
    P.deadY = Math.max(0, P.y);
    P.deadZ = 0;
    P.deadVZ = 8.5;
    P.height = ROLL_H;
  };

  P.integrate = function (dt) {
    // troca de pista por duração fixa com ease-out (independente de FPS, sem cauda lenta)
    const oldX = P.x;
    if (P.switching) {
      P.laneT += dt;
      const t = Math.min(1, P.laneT / CFG.laneSwitchTime);
      const s = 1 - Math.pow(1 - t, 2.5);
      P.x = P.laneFrom + (CFG.lanes[P.targetLane] - P.laneFrom) * s;
      if (t >= 1) {
        P.switching = false;
        P.x = CFG.lanes[P.targetLane];
      }
    }
    P.lane = P.targetLane;
    const instVx = dt > 0 ? (P.x - oldX) / dt : 0;
    P.vx += (instVx - P.vx) * Math.min(1, dt * 28);

    // timers de tolerância e buffer
    if (P.jumpBufT > 0) P.jumpBufT = Math.max(0, P.jumpBufT - dt);
    if (P.rolling) P.rollT = Math.max(0, P.rollT - dt);

    // física vertical com peso: gravidade maior na descida
    if (P.jetT > 0) {
      P.y += (5.4 - P.y) * Math.min(1, dt * 8);
      P.vy = 0;
      P.grounded = false;
      P.diving = false;
      P.coyoteT = 0;
    } else {
      const g = P.vy > 0 ? CFG.gravityUp : CFG.gravityDown;
      P.vy -= g * dt;
      P.y += P.vy * dt;
      if (P.grounded === true || P.grounded === 'roof') P.coyoteT = CFG.coyoteTime;
      else P.coyoteT = Math.max(0, P.coyoteT - dt);
    }
    if (P.invuln > 0) P.invuln -= dt;
    if (P.landGrace > 0) P.landGrace -= dt;
  };

  P.apply = function (res, dt) {
    let launched = false;
    const isGroundBefore = P.grounded === true || P.grounded === 'roof';
    if (res.ramp && P.grounded && !P.diving) {
      P.y = Math.max(P.y, res.support || P.y);
      P.vy = CFG.rampV;
      P.grounded = false;
      P.onRoof = false;
      P.rolling = false;
      P.rollT = 0;
      P.jumpBufT = 0;
      P.coyoteT = 0;
      P.height = STAND_H;
      launched = true;
      squash = -0.28;
    }
    if (P.jetT > 0) {
      P.grounded = false;
      P.landGrace = 1.0; // protege o pouso quando o jato termina
    } else if (!launched) {
      if (P.y <= res.support + 0.02 && P.vy <= 0.01) {
        const wasAir = P.grounded === false;
        const impact = Math.max(0, -P.vy);
        P.y = res.support;
        P.vy = 0;
        P.grounded = res.roof ? 'roof' : true;
        if (wasAir) {
          P.landImpact = impact;
          squash = Math.min(0.32, 0.12 + impact * 0.005);
          if (P.diving) {
            P.diving = false;
            P.rolling = true;
            P.rollT = CFG.rollTime;
            P.height = ROLL_H;
            P.jumpBufT = 0; // rolo de mergulho tem prioridade limpa (sem salto fantasma logo após)
            P.autoRoll = true;
            squash = 0.26;
          } else if (P.jumpBufT > 0) {
            doJumpNow();
            P.autoJump = true;
          }
        } else if (P.diving && !P.rolling) {
          P.diving = false; P.rolling = true; P.rollT = CFG.rollTime; P.height = ROLL_H; P.autoRoll = true;
        }
      } else if (P.y > res.support + 0.06) {
        P.grounded = false;
      }
    }

    // nunca termina o rolo por baixo de um pórtico (evita morte injusta ao levantar)
    if (P.rolling) {
      if (res.underCover && P.rollT < 0.09) P.rollT = 0.09;
      if (P.rollT <= 0.01 && !res.underCover) P.rolling = false;
      if (P.rolling) P.height = ROLL_H;
    }
    P.onRoof = P.grounded === 'roof';
    P.groundY = res.support;
    if (isGroundBefore && !P.grounded) P.coyoteT = CFG.coyoteTime;

    if (P.shieldT > 0) P.shieldT -= dt;
    if (P.jetT > 0) {
      P.jetT -= dt;
      if (P.jetT <= 0) { P.jetT = 0; P.vy = Math.min(P.vy, 0); }
    }

    const now = performance.now() * 0.001;
    bubbleGroup.visible = P.shieldT > 0;
    if (bubbleGroup.visible) {
      bubbleGroup.rotation.y += dt * 1.3;
      bubbleGroup.rotation.z += dt * 0.5;
      bubbleInner.material.opacity = 0.12 + Math.sin(now * 6) * 0.04;
    }
    magnetRings.visible = (P.magnetT || 0) > 0;
    if (magnetRings.visible) magnetRings.rotation.y += dt * 4;

    const jetOn = P.jetT > 0;
    for (const f of flames) {
      f.visible = jetOn;
      if (jetOn) {
        const s = 0.75 + Math.random() * 0.6;
        f.scale.set(1, s, 1);
      }
    }
  };

  P.animate = function (dt, speed, timeSec) {
    const tNow = timeSec !== undefined ? timeSec : performance.now() * 0.001;
    if (P.dead) {
      P.deadY += P.deadVy * dt;
      P.deadVy -= 42 * dt;
      if (P.deadY < 0) { P.deadY = 0; P.deadVy = 0; P.deadVZ *= 0.85; }
      P.deadZ = Math.min(4.4, P.deadZ + P.deadVZ * dt);
      root.position.set(P.x, P.deadY, P.deadZ);
    } else {
      root.position.set(P.x, P.y, 0);
    }

    // sombra projetada no chão ou no teto do trem (ajuda a calcular o pouso)
    const groundRef = P.dead ? 0 : P.groundY;
    const hAbove = Math.max(0, (P.dead ? P.deadY : P.y) - groundRef);
    const shScale = Math.max(0.32, 1 - hAbove * 0.09);
    shadowMesh.visible = root.visible && (!P.dead || P.deadY < 1.2);
    shadowMesh.position.set(P.x, groundRef + 0.03, P.dead ? P.deadZ : 0);
    shadowMesh.scale.set(shScale, shScale, 1);

    if (P.invuln > 0 && !P.dead) {
      root.visible = Math.floor(performance.now() / 65) % 2 === 0;
    } else if (!P.dead) {
      root.visible = true;
    }

    // mola de squash & stretch
    squash += (0 - squash) * Math.min(1, dt * 12);
    body.scale.set(1 + squash * 0.65, 1 - squash, 1 + squash * 0.65);

    // acessórios secundários: bandeira, lenço e rabo de cavalo
    flagPivot.rotation.x = Math.sin(tNow * 16) * 0.22 - 0.15;
    flagMesh.rotation.y = Math.sin(tNow * 22) * 0.35;
    scarfTail.rotation.x = -0.45 + Math.sin(tNow * 19) * 0.3;
    ponyGroup.rotation.x = 0.25 + Math.sin(tNow * 14) * 0.22;

    if (P.dead) {
      spin.rotation.x = Math.min(Math.PI * 0.5, spin.rotation.x + dt * 8.5); // cai de costas e fica no chão
      spin.position.y = P.deadY > 0.1 ? Math.max(0.45, PIVOT - P.deadY * 0.2) : 0.45;
      chestGroup.rotation.x = 0.35;
      legL.hip.rotation.x = 0.8; legR.hip.rotation.x = 0.4;
      legL.knee.rotation.x = -1.1; legR.knee.rotation.x = -0.8;
      armL.shoulder.rotation.x = -2.3; armR.shoulder.rotation.x = -1.9;
      armL.elbow.rotation.x = 0.4; armR.elbow.rotation.x = 0.6;
      shadowMesh.visible = root.visible;
      shadowMesh.position.y = 0.03;
      return;
    }

    const cad = 6.6 + Math.min(speed, 35) * 0.72;
    P.phase += dt * cad;
    const p = P.phase;
    const s = Math.sin(p);
    const c = Math.cos(p);
    const leanTarget = Math.max(-0.55, Math.min(0.55, P.vx * 0.032));
    lean += (leanTarget - lean) * Math.min(1, dt * 20);

    chestGroup.rotation.y = s * 0.13 + lean * 0.45;
    headGroup.rotation.y = -s * 0.07 - lean * 0.25;
    chestGroup.rotation.z = -lean * 0.35;

    if (P.rolling) {
      spin.rotation.x -= dt * Math.max(12, speed * 0.95);
      spin.position.y = 0.48;
      legL.hip.rotation.x = 1.9; legR.hip.rotation.x = 1.75;
      legL.knee.rotation.x = -2.1; legR.knee.rotation.x = -2.0;
      armL.shoulder.rotation.x = -1.9; armR.shoulder.rotation.x = -1.9;
      armL.elbow.rotation.x = 1.5; armR.elbow.rotation.x = 1.5;
      chestGroup.rotation.x = -0.5;
      return;
    }

    spin.position.y = PIVOT;
    spin.rotation.x += (0 - spin.rotation.x) * Math.min(1, dt * 16);
    spin.rotation.z += (-lean - spin.rotation.z) * Math.min(1, dt * 24);

    if (P.jetT > 0) {
      chestGroup.rotation.x = -0.32;
      legL.hip.rotation.x = -0.35 + Math.sin(tNow * 14) * 0.1;
      legR.hip.rotation.x = 0.35 - Math.sin(tNow * 14) * 0.1;
      legL.knee.rotation.x = -0.45; legR.knee.rotation.x = -0.35;
      armL.shoulder.rotation.x = 0.55; armR.shoulder.rotation.x = 0.45;
      armL.shoulder.rotation.z = -0.25; armR.shoulder.rotation.z = 0.25;
      armL.elbow.rotation.x = 0.9; armR.elbow.rotation.x = 0.9;
      headGroup.rotation.x = 0.25;
      body.position.y = -PIVOT + Math.sin(tNow * 20) * 0.03;
      return;
    }
    armL.shoulder.rotation.z = 0.08;
    armR.shoulder.rotation.z = -0.08;

    if (!P.grounded) {
      if (P.diving) {
        legL.hip.rotation.x = 1.3; legL.knee.rotation.x = -1.5;
        legR.hip.rotation.x = 1.1; legR.knee.rotation.x = -1.3;
        armL.shoulder.rotation.x = -1.4; armR.shoulder.rotation.x = -1.4;
        armL.elbow.rotation.x = 1.3; armR.elbow.rotation.x = 1.3;
        chestGroup.rotation.x = -0.55;
        headGroup.rotation.x = 0.3;
        body.position.y = -PIVOT;
        return;
      }
      const up = P.vy > 0;
      legL.hip.rotation.x = up ? 1.05 : 0.45;
      legL.knee.rotation.x = up ? -1.45 : -0.7;
      legR.hip.rotation.x = up ? -0.45 : -0.2;
      legR.knee.rotation.x = up ? -0.5 : -1.1;
      armL.shoulder.rotation.x = up ? -2.45 : -1.75;
      armR.shoulder.rotation.x = up ? -2.2 : -1.5;
      armL.elbow.rotation.x = 0.45; armR.elbow.rotation.x = 0.55;
      chestGroup.rotation.x = up ? -0.2 : -0.08;
      headGroup.rotation.x = up ? 0.1 : -0.05;
      body.position.y = -PIVOT;
      return;
    }

    // corrida: oposição braço/perna, dobra de joelho na recuperação, cotovelo firme
    legL.hip.rotation.x = s * 1.05;
    legR.hip.rotation.x = -s * 1.05;
    legL.knee.rotation.x = -(0.16 + Math.max(0, Math.cos(p + 0.55)) * 1.45);
    legR.knee.rotation.x = -(0.16 + Math.max(0, Math.cos(p + Math.PI + 0.55)) * 1.45);

    armL.shoulder.rotation.x = -s * 0.95;
    armR.shoulder.rotation.x = s * 0.95;
    armL.elbow.rotation.x = 1.15 + Math.max(0, -s) * 0.35;
    armR.elbow.rotation.x = 1.15 + Math.max(0, s) * 0.35;

    chestGroup.rotation.x = -0.24 + Math.abs(c) * 0.05;
    headGroup.rotation.x = 0.12 - Math.abs(c) * 0.04;
    body.position.y = -PIVOT + Math.abs(c) * 0.075;
  };

  P.reset();
  return P;
}

function makePackBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff7e6';
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ff4d1a';
  g.beginPath();
  g.moveTo(36, 10);
  g.lineTo(19, 35);
  g.lineTo(31, 35);
  g.lineTo(27, 54);
  g.lineTo(46, 28);
  g.lineTo(34, 28);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
