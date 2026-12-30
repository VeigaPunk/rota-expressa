// Pista infinita: trens detalhados (perfil chanfrado, fachadas com portas e janelas,
// cabine com placa LED e lanternas, teto com ar-condicionado e bogies), barreiras
// zebradas com sirenes, pórticos com setas para baixo, rampas com chevrons e moedas
// com cunho de estrela. Física, padrões e colisões preservados.
import * as THREE from 'three';
import { CFG, POWER_INFO } from './config.js';
import { GEO, part, mergeParts, vcMat, canvasTex, glowSprite } from './art.js';

const TYPES = Object.keys(POWER_INFO);
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);

export function createTrack(scene) {
  const ents = [];
  const pools = {};
  let distance = 0;
  let nextD = 86;
  let clock = 0;
  let groupsSpawned = 0;

  const vcLambert = vcMat();

  // ---------------- trens ----------------
  const trainColors = [0x1f78c1, 0xf2a900, 0xe8483f];
  const trainMats = trainColors.map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const sideTexBase = trainColors.map((c, i) => makeTrainSideTex(c, i));

  // Perfil do vagão (frente e fundo chanfrados), extrudado de -0.5 a 0.5 no eixo Z.
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.16, 0.26);
  hullShape.lineTo(1.16, 0.26);
  hullShape.lineTo(1.16, 2.44);
  hullShape.lineTo(0.94, 2.82);
  hullShape.lineTo(-0.94, 2.82);
  hullShape.lineTo(-1.16, 2.44);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 1, bevelEnabled: false });
  hullGeo.translate(0, 0, -0.5);

  // Teto prata + 2 unidades de ar-condicionado com grades (escala proporcional em Z).
  const roofGeo = mergeParts([
    part(UNIT_BOX, 0xdbe2ec, 0, 2.86, 0, 1.86, 0.1, 0.99),
    part(UNIT_BOX, 0xaebdce, 0, 2.99, 0.27, 1.15, 0.2, 0.17),
    part(UNIT_BOX, 0xaebdce, 0, 2.99, -0.27, 1.15, 0.2, 0.17),
    part(UNIT_BOX, 0x4b586b, 0, 3.095, 0.27, 0.8, 0.02, 0.1),
    part(UNIT_BOX, 0x4b586b, 0, 3.095, -0.27, 0.8, 0.02, 0.1),
    part(UNIT_BOX, 0x2a3240, 0, 2.9, 0.495, 2.0, 0.08, 0.02),
    part(UNIT_BOX, 0x2a3240, 0, 2.9, -0.495, 2.0, 0.08, 0.02),
  ]);

  // Carrinhos (bogies) e caixa de equipamentos embaixo do vagão.
  const bogieGeo = mergeParts([
    part(UNIT_BOX, 0x1b202b, 0, 0.18, 0, 1.7, 0.18, 0.96),
    part(UNIT_BOX, 0x12161f, 0, 0.17, 0.32, 2.1, 0.3, 0.11),
    part(UNIT_BOX, 0x12161f, 0, 0.17, -0.32, 2.1, 0.3, 0.11),
  ]);

  const trainEndTex = makeTrainEndTexture();
  const trainEndMat = new THREE.MeshLambertMaterial({
    map: trainEndTex, transparent: true, emissive: 0xffffff,
    emissiveMap: trainEndTex, emissiveIntensity: 0.45,
  });

  // ---------------- barreiras baixas ----------------
  const stripeTex = makeStripeTex();
  const lowBoardMat = new THREE.MeshLambertMaterial({ map: stripeTex });
  const lowFrameGeo = mergeParts([
    // pernas e pés
    part(UNIT_BOX, 0x2a2f3d, -0.98, 0.48, 0.1, 0.12, 0.96, 0.12, -0.12),
    part(UNIT_BOX, 0x2a2f3d, 0.98, 0.48, 0.1, 0.12, 0.96, 0.12, -0.12),
    part(UNIT_BOX, 0x2a2f3d, -0.98, 0.48, -0.1, 0.12, 0.96, 0.12, 0.12),
    part(UNIT_BOX, 0x2a2f3d, 0.98, 0.48, -0.1, 0.12, 0.96, 0.12, 0.12),
    part(UNIT_BOX, 0x3c4456, -0.98, 0.04, 0, 0.24, 0.08, 0.72),
    part(UNIT_BOX, 0x3c4456, 0.98, 0.04, 0, 0.24, 0.08, 0.72),
    // travessa inferior e alça superior amarela
    part(UNIT_BOX, 0xf5c400, 0, 0.96, 0, 2.3, 0.1, 0.18),
    part(UNIT_BOX, 0x2a2f3d, 0, 0.2, 0, 2.06, 0.08, 0.1),
  ]);
  const beaconGeo = mergeParts([
    part(GEO.sphere, 0xffb300, -0.98, 1.09, 0, 0.2, 0.2, 0.2),
    part(GEO.sphere, 0xffb300, 0.98, 1.09, 0, 0.2, 0.2, 0.2),
  ]);
  const beaconMat = new THREE.MeshLambertMaterial({ color: 0xffb300, emissive: 0xff8800, emissiveIntensity: 0.8 });

  // ---------------- pórtico (rolar por baixo) ----------------
  const gantryBoardTex = makeGantryTexture();
  const gantryBoardMat = new THREE.MeshLambertMaterial({ map: gantryBoardTex });
  const gantryFrameGeo = mergeParts([
    // torres laterais fora das pistas
    part(UNIT_BOX, 0x374152, -4.85, 2.0, 0, 0.38, 4.0, 0.55),
    part(UNIT_BOX, 0x374152, 4.85, 2.0, 0, 0.38, 4.0, 0.55),
    part(UNIT_BOX, 0xf2c11e, -4.85, 0.6, 0.29, 0.4, 1.2, 0.03),
    part(UNIT_BOX, 0xf2c11e, 4.85, 0.6, 0.29, 0.4, 1.2, 0.03),
    part(UNIT_BOX, 0x2b3342, 0, 3.05, 0, 10.1, 0.36, 0.62),
    // treliça superior
    part(UNIT_BOX, 0x566377, 0, 3.4, 0, 10.1, 0.1, 0.14),
    part(UNIT_BOX, 0xf2c11e, -3.2, 3.25, 0, 0.12, 0.34, 0.12, 0, 0, 0.7),
    part(UNIT_BOX, 0xf2c11e, -1.1, 3.25, 0, 0.12, 0.34, 0.12, 0, 0, -0.7),
    part(UNIT_BOX, 0xf2c11e, 1.1, 3.25, 0, 0.12, 0.34, 0.12, 0, 0, 0.7),
    part(UNIT_BOX, 0xf2c11e, 3.2, 3.25, 0, 0.12, 0.34, 0.12, 0, 0, -0.7),
  ]);

  // ---------------- rampas ----------------
  // Cunha: sobe de y=0 em z=+3 até y=1.7 em z=-3, largura 2.2.
  const rampBodyGeo = makeRampWedgeGeometry(2.2, 6, 1.7);
  const rampBodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const rampSlopeTex = makeRampTexture();
  const rampSlopeMat = new THREE.MeshLambertMaterial({
    map: rampSlopeTex, emissive: 0xffffff, emissiveMap: rampSlopeTex, emissiveIntensity: 0.22,
  });
  const rampSlopeGeo = new THREE.PlaneGeometry(2.12, 6.25);
  const slopeAngle = Math.atan2(1.7, 6);
  const rampRailGeo = mergeParts([
    part(UNIT_BOX, 0xffd23f, -1.06, 0.9, 0, 0.1, 0.1, 6.3, -slopeAngle),
    part(UNIT_BOX, 0xffd23f, 1.06, 0.9, 0, 0.1, 0.1, 6.3, -slopeAngle),
  ]);

  // ---------------- moedas ----------------
  const coinGeo = makeCoinGeometry();
  const coinMat = new THREE.MeshLambertMaterial({
    vertexColors: true, emissive: 0xffa200, emissiveIntensity: 0.34,
  });

  // ---------------- itens (um modelo próprio por poder) ----------------
  const powerModels = buildPowerModels();
  const ringGeo = new THREE.TorusGeometry(0.78, 0.045, 6, 24);
  ringGeo.rotateX(Math.PI / 2);
  const powerRingMats = {};
  TYPES.forEach((k) => {
    powerRingMats[k] = new THREE.MeshBasicMaterial({ color: POWER_INFO[k].color, transparent: true, opacity: 0.78 });
  });

  // ---------------- construtores de pool ----------------
  function build(kind) {
    let mesh;
    if (kind === 'train') {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(hullGeo, trainMats[0]);
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(roofGeo, vcLambert);
      roof.castShadow = true;
      const bogies = new THREE.Mesh(bogieGeo, vcLambert);
      const texL = sideTexBase[0].clone();
      texL.needsUpdate = true;
      const winMatL = new THREE.MeshLambertMaterial({ map: texL });
      const winL = new THREE.Mesh(UNIT_PLANE, winMatL);
      winL.rotation.y = Math.PI / 2;
      const winR = new THREE.Mesh(UNIT_PLANE, winMatL);
      winR.rotation.y = -Math.PI / 2;
      const endRear = new THREE.Mesh(UNIT_PLANE, trainEndMat);
      const endFront = new THREE.Mesh(UNIT_PLANE, trainEndMat);
      endFront.rotation.y = Math.PI;
      mesh.add(body, roof, bogies, winL, winR, endRear, endFront);
      mesh.userData = { body, roof, bogies, winL, winR, endRear, endFront, texL, winMatL };
    } else if (kind === 'low') {
      mesh = new THREE.Group();
      const frame = new THREE.Mesh(lowFrameGeo, vcLambert);
      frame.castShadow = true;
      const bar = new THREE.Mesh(UNIT_BOX, lowBoardMat);
      bar.scale.set(2.2, 0.56, 0.16);
      bar.position.y = 0.62;
      bar.castShadow = true;
      const beacons = new THREE.Mesh(beaconGeo, beaconMat);
      mesh.add(frame, bar, beacons);
    } else if (kind === 'gantry') {
      mesh = new THREE.Group();
      const frame = new THREE.Mesh(gantryFrameGeo, vcLambert);
      const beam = new THREE.Mesh(UNIT_BOX, gantryBoardMat);
      beam.scale.set(9.4, 1.05, 0.62);
      beam.position.y = 1.78;
      const lampGeo = mergeParts([
        part(GEO.sphere, 0xff3344, -4.85, 4.12, 0, 0.28, 0.28, 0.28),
        part(GEO.sphere, 0xff3344, 4.85, 4.12, 0, 0.28, 0.28, 0.28),
      ]);
      mesh.add(frame, beam, new THREE.Mesh(lampGeo, beaconMat));
    } else if (kind === 'ramp') {
      mesh = new THREE.Group();
      const wedge = new THREE.Mesh(rampBodyGeo, rampBodyMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      const slope = new THREE.Mesh(rampSlopeGeo, rampSlopeMat);
      slope.rotation.x = -Math.PI / 2 + slopeAngle;
      slope.position.set(0, 0.865, 0);
      const rails = new THREE.Mesh(rampRailGeo, vcLambert);
      mesh.add(wedge, slope, rails);
    } else if (kind === 'coin') {
      mesh = new THREE.Mesh(coinGeo, coinMat);
    } else if (kind.indexOf('power_') === 0) {
      const type = kind.slice(6);
      mesh = new THREE.Group();
      const core = new THREE.Mesh(powerModels[type].geo, powerModels[type].mat);
      const ring = new THREE.Mesh(ringGeo, powerRingMats[type]);
      ring.position.y = -0.42;
      const glow = glowSprite(POWER_INFO[type].color, 2.3, 0.55);
      if (type === 'double') {
        const pGeo = new THREE.PlaneGeometry(0.42, 0.42);
        const b1 = new THREE.Mesh(pGeo, powerModels.double.badgeMat);
        b1.position.z = 0.108;
        const b2 = new THREE.Mesh(pGeo, powerModels.double.badgeMat);
        b2.position.z = -0.108;
        b2.rotation.y = Math.PI;
        core.add(b1, b2);
      }
      mesh.add(core, ring, glow);
      mesh.userData = { core, ring };
    }
    mesh.visible = false;
    return mesh;
  }

  function take(kind) {
    pools[kind] = pools[kind] || [];
    const m = pools[kind].pop() || build(kind);
    if (!m.parent) scene.add(m);
    m.visible = true;
    return m;
  }

  function drop(e) {
    e.mesh.visible = false;
    pools[e.poolKey].push(e.mesh);
  }

  const rel = (abs) => -(abs - distance);

  function addTrain(lane, centerAbs, len) {
    const idx = (Math.random() * 3) | 0;
    const mesh = take('train');
    const ud = mesh.userData;
    ud.body.material = trainMats[idx];
    getSideTextureVariant(idx, ud);
    ud.texL.repeat.x = Math.max(2, Math.round(len / 3.4));

    ud.body.scale.set(1, 1, len);
    ud.roof.scale.set(1, 1, len);
    ud.roof.position.set(0, 0.02, 0);
    ud.bogies.scale.set(1, 1, len);

    ud.winL.scale.set(len * 0.985, 1.5, 1);
    ud.winL.position.set(1.163, 1.62, 0);
    ud.winR.scale.set(len * 0.985, 1.5, 1);
    ud.winR.position.set(-1.163, 1.62, 0);

    ud.endRear.scale.set(2.28, 2.56, 1);
    ud.endRear.position.set(0, 1.53, len / 2 + 0.015);
    ud.endFront.scale.set(2.28, 2.56, 1);
    ud.endFront.position.set(0, 1.53, -len / 2 - 0.015);

    ents.push({
      kind: 'train', poolKey: 'train', mesh, x: CFG.lanes[lane], z: rel(centerAbs),
      halfW: 1.08, halfD: len / 2, colHalfD: Math.max(1, len / 2 - 0.3), bottom: 0, top: 3.0, lane,
      closeFlag: false, judged: false, crashHit: false,
    });
  }

  function getSideTextureVariant(idx, ud) {
    if (ud.colorIdx !== idx) {
      ud.texL.image = sideTexBase[idx].image;
      ud.texL.needsUpdate = true;
      ud.colorIdx = idx;
    }
    return ud.texL;
  }

  function addBarrier(kind, lane, centerAbs) {
    const mesh = take(kind);
    const isLow = kind === 'low';
    ents.push({
      kind, poolKey: kind, mesh,
      x: isLow ? CFG.lanes[lane] : 0,
      z: rel(centerAbs),
      halfW: isLow ? 1.02 : 4.7,
      halfD: isLow ? 0.24 : 0.36,
      colHalfD: isLow ? 0.24 : 0.36,
      bottom: isLow ? 0 : 1.26,
      top: isLow ? 0.95 : 2.85,
      lane,
      closeFlag: false, judged: false, crashHit: false,
    });
  }

  function addRamp(lane, centerAbs) {
    const mesh = take('ramp');
    ents.push({
      kind: 'ramp', poolKey: 'ramp', mesh, x: CFG.lanes[lane], z: rel(centerAbs),
      halfW: 1.05, halfD: 3.0, lane, rampUsed: false,
    });
  }

  function addCoin(lane, centerAbs, y) {
    const mesh = take('coin');
    mesh.rotation.y = Math.random() * 6.28;
    ents.push({
      kind: 'coin', poolKey: 'coin', mesh, x: CFG.lanes[lane], y, z: rel(centerAbs),
      halfW: 0.6, halfD: 0.9, lane,
    });
  }

  function addPower(lane, centerAbs, type) {
    const poolKey = 'power_' + type;
    const mesh = take(poolKey);
    ents.push({
      kind: 'power', poolKey, type, mesh, x: CFG.lanes[lane], y: 1.5, z: rel(centerAbs),
      halfW: 0.8, halfD: 0.9, lane,
    });
  }

  function coinLine(lane, startAbs, count, step, y) {
    for (let i = 0; i < count; i++) addCoin(lane, startAbs + i * step, y);
  }

  function coinArc(lane, startAbs, count, step, peak) {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      addCoin(lane, startAbs + i * step, 1.0 + Math.sin(t * Math.PI) * peak);
    }
  }

  // ---------------- reserva de espaço por intervalos (sem sobreposição injusta) ----------------
  const laneIv = [[], [], []];

  function ivFree(L, a, b) {
    const arr = laneIv[L];
    for (let i = 0; i < arr.length; i++) {
      if (b > arr[i].s && a < arr[i].e) return false;
    }
    return true;
  }

  function reserve(L, a, b) { laneIv[L].push({ s: a, e: b }); }

  function pickFreeLane(fromArr, a, b, exclude) {
    const ok = [];
    for (const L of fromArr) {
      if (exclude && exclude.includes(L)) continue;
      if (ivFree(L, a, b)) ok.push(L);
    }
    return ok.length ? ok[(Math.random() * ok.length) | 0] : -1;
  }

  const ALL = [0, 1, 2];

  // Cada padrão tem pesos em função da fase `t` (0 = início tranquilo, 1 = ritmo máximo).
  // Invariantes garantidas em todos: (1) pelo menos uma rota simples sobrevive;
  // (2) espaço de pouso livre depois de barreiras baixas; (3) pórtico nunca tem trem colado.
  const patterns = [
    { // 0: trem único com corredor livre adjacente
      minT: 0, warm: true, w: (t, warm) => (warm ? 3.4 : 2.6),
      build(D0, speed, t) {
        const lane = pickFreeLane(ALL, D0 - 4, D0 + 34);
        if (lane < 0) return 0;
        const avail = findFreeSpan(lane, D0 - 4);
        if (avail < 15) return 0;
        const len = Math.max(15, Math.min(Math.min(27, avail), 16 + Math.random() * 11));
        const others = [0, 1, 2].filter((L) => L !== lane);
        const freeSide = pickFreeLane(others, D0 - 5, D0 + len + 14);
        if (freeSide < 0) return 0;
        addTrain(lane, D0 + len / 2, len);
        reserve(lane, D0 - 3, D0 + len + 2);
        if (Math.random() < 0.85) coinLine(freeSide, D0 + 1, Math.min(7, Math.floor(len / 2.4)), 2.4, 1.0);
        return len;
      },
    },
    { // 1: barreiras baixas com espaço de pouso reservado
      minT: 0, warm: true, w: (t, warm) => (warm ? 2.4 : 2.3),
      build(D0, speed, t, warm) {
        const cand = ALL.filter((L) => ivFree(L, D0 - speed * 0.25, D0 + speed * 0.5));
        if (!cand.length) return 0;
        const wantTwo = !warm && t > 0.1 && cand.length >= 2 && Math.random() < 0.45 + t * 0.25;
        const n = wantTwo ? 2 : 1;
        let lanes = shuffle(cand).slice(0, n);
        if (!lanes.length) return 0;
        const hasCorridor = (arr) => ALL.some((F) => !arr.includes(F) && ivFree(F, D0 - 8, D0 + speed * 0.5 + 6));
        if (!hasCorridor(lanes)) {
          lanes = lanes.slice(0, 1);
          if (!hasCorridor(lanes)) return 0;
        }
        for (const L of lanes) {
          addBarrier('low', L, D0);
          reserve(L, D0 - speed * 0.24, D0 + speed * 0.5);
        }
        if (Math.random() < 0.85) coinArc(lanes[0], D0 - 3.2, 6, 1.6, 1.55);
        return speed * 0.5;
      },
    },
    { // 2: rampa até o teto do trem + pista alternativa totalmente livre
      minT: 0, warm: true, w: (t, warm) => (warm ? 1.6 : 2.0),
      build(D0, speed, t) {
        const len = 20 + Math.random() * 10;
        const lane = pickFreeLane(ALL, D0 - 4, D0 + 8 + len + 3);
        if (lane < 0) return 0;
        const freeSide = pickFreeLane(ALL, D0 - 12, D0 + 8 + len + 16, [lane]);
        if (freeSide < 0) return 0; // sempre dá para só trocar de pista cedo
        addRamp(lane, D0 + 3);
        addTrain(lane, D0 + 8 + len / 2, len);
        reserve(lane, D0 - 3, D0 + 8 + len + 2);
        // guia de moedas subindo a rampa e seguindo no teto
        addCoin(lane, D0 + 1.5, 1.0);
        addCoin(lane, D0 + 3.5, 1.9);
        addCoin(lane, D0 + 5.5, 3.1);
        coinLine(lane, D0 + 10, Math.floor(len / 2.6), 2.6, 3.6);
        return 8 + len;
      },
    },
    { // 3: pórtico de rolar — corredor sem trens antes e depois (pode rolar em qualquer pista)
      minT: 0.06, warm: false, w: (t, warm) => (warm ? 0 : 1.9),
      build(D0, speed) {
        const clearBefore = speed * 0.62, clearAfter = speed * 0.68;
        for (const L of ALL) {
          if (!ivFree(L, D0 - clearBefore, D0 + clearAfter)) return 0;
          if (!ivFree(L, D0 - 2.5, D0 + 2.5)) return 0;
        }
        addBarrier('gantry', 0, D0);
        // reserva o pórtico e a janela de retomada de corrida nas 3 pistas
        for (const L of ALL) reserve(L, D0 - 2.5, D0 + clearAfter);
        coinLine(1, D0 - 6, 5, 1.8, 0.55);
        return speed * 0.5;
      },
    },
    { // 4: dois trens lado a lado — pista restante livre de TUDO por toda a extensão
      minT: 0.14, warm: false, w: (t) => 1.2 + t * 2.2,
      build(D0, speed, t) {
        const pairs = shuffle([[0, 1], [1, 2], [0, 2]]);
        const len = 15 + Math.random() * 10;
        for (const pair of pairs) {
          const freeLane = ALL.find((L) => !pair.includes(L));
          if (!pair.every((L) => ivFree(L, D0 - 4, D0 + len + 3))) continue;
          if (!ivFree(freeLane, D0 - 12, D0 + len + 18)) continue;
          for (const L of pair) {
            addTrain(L, D0 + len / 2, len);
            reserve(L, D0 - 3, D0 + len + 2);
          }
          if (Math.random() < 0.9) coinLine(freeLane, D0 + 2, 6, 2.2, 1.0);
          return len;
        }
        return 0;
      },
    },
    { // 5: trens escalonados — exige 1 troca ritmada com respiro entre elas
      minT: 0.24, warm: false, w: (t) => t * 2.4,
      build(D0, speed) {
        const l1 = (Math.random() * 3) | 0;
        const others = [0, 1, 2].filter((L) => L !== l1);
        const l2 = others[(Math.random() * others.length) | 0];
        const freeThird = ALL.find((L) => L !== l1 && L !== l2);
        const lenA = 16 + Math.random() * 7, lenB = 16 + Math.random() * 7;
        const stepGap = Math.max(13, speed * 0.72); // 0,72s de respiro entre os trens
        const sB = D0 + lenA + stepGap;
        if (!ivFree(l1, D0 - 4, D0 + lenA + 2)) return 0;
        if (!ivFree(l2, sB - 3, sB + lenB + 3)) return 0;
        if (!ivFree(freeThird, D0 - 10, sB + lenB + 14)) return 0;
        addTrain(l1, D0 + lenA / 2, lenA);
        addTrain(l2, sB + lenB / 2, lenB);
        reserve(l1, D0 - 3, D0 + lenA + 1);
        reserve(l2, sB - 3, sB + lenB + 2);
        coinLine(freeThird, D0 + 2, 5, 2.2, 1.0);
        return (sB + lenB) - D0;
      },
    },
    { // 6: pista de moedas em linha ou arco
      minT: 0, warm: true, w: (t, warm) => (warm ? 3.2 : 2.1),
      build(D0) {
        const lane = pickFreeLane(ALL, D0 - 2, D0 + 20);
        if (lane < 0) return 0;
        const span = 8 * 2.0 + 2;
        if (!ivFree(lane, D0 - 2, D0 + span + 2)) return 0;
        if (Math.random() < 0.5) coinArc(lane, D0, 7, 2.0, 1.75);
        else coinLine(lane, D0, 8, 2.0, 1.0);
        return span;
      },
    },
    { // 7: item de poder com trilha de moedas
      minT: 0, warm: true, w: () => 1.35,
      build(D0) {
        const lane = pickFreeLane(ALL, D0 - 2, D0 + 19);
        if (lane < 0) return 0;
        if (!ivFree(lane, D0 - 2, D0 + 19)) return 0;
        addPower(lane, D0 + 2, TYPES[(Math.random() * TYPES.length) | 0]);
        coinLine(lane, D0 + 6, 5, 2.0, 1.0);
        return 17;
      },
    },
  ];

  function findFreeSpan(lane, startAbs) {
    let end = Infinity;
    const arr = laneIv[lane];
    for (let i = 0; i < arr.length; i++) {
      const iv = arr[i];
      if (iv.e > startAbs && iv.s < end) end = iv.s;
    }
    return end === Infinity ? 40 : end - startAbs - 2;
  }

  function spawnGroup(speed) {
    const D0 = nextD;
    const warm = distance < CFG.warmUpDist || groupsSpawned < 3;
    const t = warm ? 0 : Math.min(1, (distance - CFG.warmUpDist) / 2800);

    // poda intervalos antigos para manter memória pequena
    for (const L of ALL) {
      const arr = laneIv[L];
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i].e < D0 - 90) arr.splice(i, 1);
    }

    let placed = 0;
    for (let attempt = 0; attempt < 14 && !placed; attempt++) {
      const pool = patterns.filter((p) => t >= p.minT && !(warm && !p.warm));
      const weights = pool.map((p) => p.w(t, warm));
      const total = weights.reduce((s, w) => s + w, 0);
      let r = Math.random() * total;
      let chosen = pool[0];
      for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { chosen = pool[i]; break; } }
      placed = chosen.build(D0, speed, t, warm);
    }
    if (!placed) placed = 12; // respiro garantido se todas falharem

    // espaçamento em tempo de reação (segundos): bem folgado no começo, mais ágil no fim
    const gapSec = warm ? 1.55 + Math.random() * 0.45 : (1.32 - t * 0.4) + Math.random() * 0.3;
    const gap = Math.max(16, speed * gapSec);
    nextD = D0 + placed + gap;
    groupsSpawned++;
  }

  function reset() {
    for (const e of ents) drop(e);
    ents.length = 0;
    distance = 0;
    nextD = 86;
    clock = 0;
    groupsSpawned = 0;
    laneIv[0].length = laneIv[1].length = laneIv[2].length = 0;
  }

  function update(dt, dist, speed) {
    distance = dist;
    clock += dt;
    beaconMat.emissiveIntensity = 0.45 + (Math.sin(clock * 11) * 0.5 + 0.5) * 1.2;
    const move = speed * dt;

    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      e.z += move;
      if (e.kind === 'coin') e.mesh.rotation.y += dt * 5.6;
      if (e.kind === 'power') {
        e.mesh.userData.core.rotation.y += dt * 2.4;
        e.mesh.userData.ring.rotation.z += dt * 1.6;
        e.mesh.position.y = e.y + Math.sin(clock * 4 + e.z) * 0.16;
      }
      if (e.dead || e.z > CFG.despawnZ) {
        drop(e);
        ents.splice(i, 1);
      }
    }

    while (distance + CFG.spawnAhead >= nextD) spawnGroup(speed);

    for (const e of ents) {
      e.mesh.position.x = e.x;
      e.mesh.position.z = e.z;
      if (e.y !== undefined && e.kind === 'coin') e.mesh.position.y = e.y;
    }
  }

  // ---------------- colisão com o corredor ----------------
  const OUT = {
    support: 0, crash: null, ramp: false, coins: 0, power: null, roof: false,
    underCover: false, near: 0, nearX: 0, nearPan: 0, magnetPts: 0, mx: 0, my: 0, mz: 0,
  };

  function check(player, dt) {
    const res = OUT;
    res.support = 0; res.crash = null; res.ramp = false; res.coins = 0; res.power = null;
    res.roof = false; res.underCover = false; res.near = 0; res.nearX = 0; res.nearPan = 0;
    res.magnetPts = 0;

    const px = player.x;
    const pBottom = player.y;
    const pTop = player.y + player.height;
    const magnet = (player.magnetT || 0) > 0;
    const mR = CFG.magnetRadius;

    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.dead) continue;

      if (e.kind === 'coin' || e.kind === 'power') {
        if (magnet && e.kind === 'coin' && e.z > -mR && e.z < 3.2) {
          const k = Math.min(1, dt * 11);
          e.x += (px - e.x) * k;
          e.y += (player.y + player.height * 0.5 - e.y) * k;
          e.z += dt * 10;
          if (res.magnetPts < 3 && Math.random() < 0.3) {
            res.magnetPts++;
            res.mx = e.x; res.my = e.y; res.mz = e.z;
          }
        }
        const zHit = Math.abs(e.z) < e.halfD + 0.55;
        if (!zHit) continue;
        const dx = Math.abs(e.x - px);
        const dy = Math.abs(e.y - (player.y + player.height * 0.5));
        if (e.kind === 'coin') {
          if (dx < 1.3 && dy < 1.5) { e.dead = true; res.coins++; }
        } else {
          if (dx < 1.2 && dy < 1.45) { e.dead = true; res.power = e.type; }
        }
        continue;
      }

      if (e.kind === 'ramp') {
        if (Math.abs(e.z) < 3.0 + player.halfD && Math.abs(e.x - px) < e.halfW + player.halfW * 0.85) {
          // sobe a encosta de verdade e lança do topo (crista)
          const frac = Math.max(0, Math.min(1, (3 + e.z) / 6));
          const rh = frac * 1.7;
          if ((player.grounded || pBottom < rh + 0.28) && player.vy <= 2.5) {
            if (rh > res.support) res.support = rh;
            if (!e.rampUsed && e.z >= 2.05 && e.z < 4.6 && rh >= 1.35) {
              e.rampUsed = true;
              res.ramp = true;
            }
          }
        }
        continue;
      }

      const cd = e.colHalfD !== undefined ? e.colHalfD : e.halfD;
      const zNear = Math.abs(e.z) < cd + player.halfD;
      const xNear = Math.abs(e.x - px) <= e.halfW + player.halfW;

      if (e.kind === 'gantry' && Math.abs(e.z) < cd + player.halfD + 0.22) {
        res.underCover = true;
      }

      // quase-batida: avalia proximidade durante a passagem e pontua 1 vez quando passa para trás
      if (!e.judged) {
        if (Math.abs(e.z) < e.halfD + 1.3) {
          if (e.kind === 'train' || e.kind === 'low') {
            const gapX = Math.abs(e.x - px) - (e.halfW + player.halfW);
            if (gapX >= -0.02 && gapX < 0.78) e.closeFlag = true;
          }
          if (e.kind === 'low' && pBottom >= e.top - 0.18) {
            const clear = pBottom - e.top;
            if (clear >= -0.18 && clear < 0.85) e.closeFlag = true;
          }
          if (e.kind === 'gantry' && player.rolling) e.closeFlag = true;
        }
        if (e.z - e.halfD > player.halfD + 0.35) {
          e.judged = true;
          if (e.closeFlag && !e.crashHit && res.near === 0) {
            res.near = 1;
            res.nearX = e.x;
            res.nearPan = e.kind === 'gantry' ? 0 : Math.max(-0.85, Math.min(0.85, (e.x - px) * 0.35));
          }
        }
      }

      if (!zNear || !xNear) continue;

      // pousar em cima / assistência de borda (passa raspando no lábio de cima = pousa, não morre)
      if (pBottom >= e.top - 0.42 && player.vy <= 2.5) {
        if (e.top > res.support) {
          res.support = e.top;
          res.roof = e.kind === 'train';
        }
        continue;
      }
      if (pBottom < e.top - 0.42 && pTop > e.bottom + 0.02) {
        if (!res.crash) res.crash = e;
        e.crashHit = true;
      }
    }
    return res;
  }

  return {
    update, check, reset,
    entities: ents,
    get nextDist() { return nextD; },
    get entityCount() { return ents.length; },
  };
}

// ==================================================================
// Geometrias e texturas procedurais
// ==================================================================
function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeTrainSideTex(colorHex, variant) {
  const base = '#' + colorHex.toString(16).padStart(6, '0');
  const t = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    // faixa clara metálica no topo e rodapé escuro
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(0, 0, w, 9);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, h - 18, w, 18);
    // faixa identificadora
    g.fillStyle = variant === 0 ? '#ffd23f' : '#f4f7ff';
    g.fillRect(0, 92, w, 9);

    // duas portas duplas e janelas entre elas (repete a cada textura)
    const door = (x) => {
      g.fillStyle = 'rgba(15,22,34,0.28)';
      g.fillRect(x - 18, 20, 36, 86);
      g.fillStyle = '#dce6f2';
      g.fillRect(x - 16, 22, 14, 82);
      g.fillRect(x + 2, 22, 14, 82);
      g.fillStyle = '#172436';
      g.fillRect(x - 13, 30, 9, 26);
      g.fillRect(x + 4, 30, 9, 26);
    };
    door(32);
    door(224);
    for (const x of [72, 112, 152]) {
      g.fillStyle = '#101c2c';
      g.fillRect(x - 3, 27, 38, 36);
      g.fillStyle = variant === 2 ? '#bfe8ff' : '#ffe9ad';
      g.fillRect(x, 30, 32, 30);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillRect(x + 2, 32, 8, 26);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function makeTrainEndTexture() {
  return canvasTex(192, 216, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // moldura do para-brisa traseiro
    g.fillStyle = '#151d2b';
    roundRect(g, 18, 26, w - 36, 78, 14);
    g.fill();
    g.fillStyle = '#2b3d55';
    roundRect(g, 26, 34, w - 52, 60, 10);
    g.fill();
    // placa LED âmbar
    g.fillStyle = '#0b0e14';
    g.fillRect(50, 40, w - 100, 22);
    g.fillStyle = '#ff9f1c';
    g.font = 'bold 15px sans-serif';
    g.textAlign = 'center';
    g.fillText('EXPRESS', w / 2, 56);

    // faixa divisória + luzes
    g.fillStyle = 'rgba(15,20,30,0.5)';
    g.fillRect(0, 116, w, 4);

    // lanternas vermelhas e luzes de apoio
    for (const x of [34, w - 34]) {
      g.fillStyle = '#1d2430';
      g.beginPath(); g.arc(x, 152, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff2e44';
      g.beginPath(); g.arc(x, 152, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffd6da';
      g.beginPath(); g.arc(x - 3, 149, 4, 0, Math.PI * 2); g.fill();

      g.fillStyle = '#1d2430';
      g.fillRect(x - 14, 120, 28, 12);
      g.fillStyle = '#fff3c4';
      g.fillRect(x - 10, 122, 20, 8);
    }
    // para-choque zebrado amarelo/preto
    g.fillStyle = '#f2c11e';
    g.fillRect(6, 184, w - 12, 22);
    g.fillStyle = '#1b1f28';
    for (let x = 6; x < w - 6; x += 24) {
      g.beginPath();
      g.moveTo(x, 206); g.lineTo(x + 12, 206); g.lineTo(x + 26, 184); g.lineTo(x + 14, 184);
      g.closePath(); g.fill();
    }
  });
}

function makeStripeTex() {
  return canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#fff3e2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ef2b3a';
    for (let i = -64; i < 192; i += 44) {
      g.beginPath();
      g.moveTo(i, h); g.lineTo(i + 22, h); g.lineTo(i + 58, 0); g.lineTo(i + 36, 0);
      g.closePath(); g.fill();
    }
    g.strokeStyle = '#8f1722';
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  });
}

function makeGantryTexture() {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#202838';
    g.fillRect(0, 0, w, h);
    // faixa superior de aviso
    g.fillStyle = '#f2c11e';
    g.fillRect(0, 0, w, 10);
    g.fillRect(0, h - 16, w, 16);
    g.fillStyle = '#161b26';
    for (let x = 0; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, h); g.lineTo(x + 14, h); g.lineTo(x + 24, h - 16); g.lineTo(x + 10, h - 16);
      g.closePath(); g.fill();
    }
    // 3 grandes setas amarelas para baixo, alinhadas às 3 pistas
    // posições x em mundo: -2.35, 0, 2.35 num beam de 9.4m (uv = (x+4.7)/9.4)
    for (const laneX of [-2.35, 0, 2.35]) {
      const cx = ((laneX + 4.7) / 9.4) * w;
      g.fillStyle = '#ffd21f';
      g.fillRect(cx - 10, 18, 20, 28);
      g.beginPath();
      g.moveTo(cx - 28, 42); g.lineTo(cx + 28, 42); g.lineTo(cx, 72);
      g.closePath(); g.fill();
      // contorno escuro para contraste extra
      g.strokeStyle = '#0f1420';
      g.lineWidth = 3;
      g.stroke();
    }
  });
}

function makeRampWedgeGeometry(width, length, height) {
  const hw = width / 2, hl = length / 2;
  // faces triangulares/quadrangulares não indexadas com cor de vértice
  const pos = [];
  const col = [];
  const tmp = new THREE.Color();
  const tri = (a, b, c, hex) => {
    tmp.set(hex);
    for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); col.push(tmp.r, tmp.g, tmp.b); }
  };
  const quad = (a, b, c, d, hex) => { tri(a, b, c, hex); tri(a, c, d, hex); };

  const A = [-hw, 0, hl], B = [hw, 0, hl];
  const C = [hw, height, -hl], D = [-hw, height, -hl];
  const E = [-hw, 0, -hl], F = [hw, 0, -hl];

  quad(A, D, C, B, 0x0f9d76);         // encosta (fica sob a textura de setas)
  quad(E, F, C, D, 0x0b7d5e);         // parede traseira
  tri(A, E, D, 0x18c796);             // lateral esquerda
  tri(B, C, F, 0x18c796);             // lateral direita
  quad(A, B, F, E, 0x084c3b);         // base

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function makeRampTexture() {
  return canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = '#0fb98a';
    g.fillRect(0, 0, w, h);
    // bordas laterais escuras
    g.fillStyle = '#095e48';
    g.fillRect(0, 0, 8, h);
    g.fillRect(w - 8, 0, 8, h);
    // setas grandes apontando para o topo do canvas (topo da rampa, -z)
    g.fillStyle = '#fff6c2';
    for (let y = 70; y < h; y += 140) {
      g.beginPath();
      g.moveTo(w / 2, y - 36);
      g.lineTo(w / 2 + 42, y + 8);
      g.lineTo(w / 2 + 20, y + 8);
      g.lineTo(w / 2 + 20, y + 40);
      g.lineTo(w / 2 - 20, y + 40);
      g.lineTo(w / 2 - 20, y + 8);
      g.lineTo(w / 2 - 42, y + 8);
      g.closePath();
      g.fill();
    }
  });
}

function makeCoinGeometry() {
  const outer = new THREE.CylinderGeometry(0.38, 0.38, 0.09, 18);
  outer.rotateX(Math.PI / 2);
  const inner = new THREE.CylinderGeometry(0.295, 0.295, 0.105, 18);
  inner.rotateX(Math.PI / 2);

  // estrela em alto relevo atravessando a moeda (aparece nos dois lados)
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.2 : 0.088;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) star.moveTo(x, y); else star.lineTo(x, y);
  }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.13, bevelEnabled: false });
  starGeo.translate(0, 0, -0.065);

  return mergeParts([
    part(outer, 0xffb400),
    part(inner, 0xffe169),
    part(starGeo, 0xf28c00),
  ]);
}

function buildPowerModels() {
  const out = {};

  // Ímã em ferradura
  const magGeo = mergeParts([
    part(new THREE.TorusGeometry(0.27, 0.095, 8, 16, Math.PI), 0xef3e4a, 0, 0.04, 0, 1, 1, 1, 0, 0, Math.PI),
    part(GEO.box, 0xe2e8f0, -0.27, 0.12, 0, 0.19, 0.2, 0.19),
    part(GEO.box, 0xe2e8f0, 0.27, 0.12, 0, 0.19, 0.2, 0.19),
    part(GEO.box, 0xb91c2c, 0, -0.2, 0, 0.26, 0.06, 0.2),
  ]);
  out.magnet = { geo: magGeo, mat: vcMat({ emissive: 0x0e7490, emissiveIntensity: 0.35 }) };

  // Escudo hexagonal com emblema
  const sShape = new THREE.Shape();
  sShape.moveTo(-0.36, 0.32); sShape.lineTo(0.36, 0.32); sShape.lineTo(0.34, -0.1);
  sShape.quadraticCurveTo(0.2, -0.32, 0, -0.46);
  sShape.quadraticCurveTo(-0.2, -0.32, -0.34, -0.1);
  sShape.closePath();
  const sGeo = new THREE.ExtrudeGeometry(sShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  sGeo.translate(0, 0, -0.06);
  const shieldGeo = mergeParts([
    part(sGeo, 0x22c55e),
    part(new THREE.OctahedronGeometry(0.2, 0), 0xdcfce7, 0, 0.02, 0, 1, 1.35, 0.9),
  ]);
  out.shield = { geo: shieldGeo, mat: vcMat({ emissive: 0x15803d, emissiveIntensity: 0.4 }) };

  // Pontos em dobro: estrela com medalha x2
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.5 : 0.23;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) star.moveTo(x, y); else star.lineTo(x, y);
  }
  star.closePath();
  const stGeo = new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: false });
  stGeo.translate(0, 0, -0.06);
  const x2Tex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffd23f';
    g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff9f1c';
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = '#3b1d00';
    g.font = '900 52px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('x2', 64, 68);
  });
  const x2Mat = new THREE.MeshBasicMaterial({ map: x2Tex, transparent: true });
  out.double = {
    geo: mergeParts([
      part(stGeo, 0xffd23f),
      part(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 18).rotateX(Math.PI / 2), 0xffd23f),
    ]),
    mat: vcMat({ emissive: 0xff9f00, emissiveIntensity: 0.35 }),
    badgeMat: x2Mat,
  };

  // Mochila a jato
  const jetGeo = mergeParts([
    part(GEO.cyl, 0xff6b1a, -0.18, 0.05, 0, 0.28, 0.62, 0.28),
    part(GEO.cyl, 0xff6b1a, 0.18, 0.05, 0, 0.28, 0.62, 0.28),
    part(GEO.sphere, 0xffd23f, -0.18, 0.36, 0, 0.28, 0.2, 0.28),
    part(GEO.sphere, 0xffd23f, 0.18, 0.36, 0, 0.28, 0.2, 0.28),
    part(GEO.box, 0x334155, 0, 0.05, -0.14, 0.2, 0.5, 0.1),
    part(GEO.cyl, 0x475569, -0.18, -0.3, 0, 0.2, 0.12, 0.2),
    part(GEO.cyl, 0x475569, 0.18, -0.3, 0, 0.2, 0.12, 0.2),
    part(new THREE.ConeGeometry(0.12, 0.34, 8).rotateX(Math.PI), 0x67e8f9, -0.18, -0.5, 0),
    part(new THREE.ConeGeometry(0.12, 0.34, 8).rotateX(Math.PI), 0x67e8f9, 0.18, -0.5, 0),
  ]);
  out.jet = { geo: jetGeo, mat: vcMat({ emissive: 0xff4500, emissiveIntensity: 0.2 }) };

  return out;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
