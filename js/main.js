// Rota Expressa — loop principal, estado do jogo e costura entre os módulos.
import * as THREE from 'three';
import { CFG, MISSIONS, POWER_INFO, characterById } from './config.js';
import { t, setLang, getLang, applyStatic } from './i18n.js';
import { AudioEngine } from './audio.js';
import { createEnvironment } from './env.js';
import { createPlayer } from './player.js';
import { createTrack } from './track.js';
import { createUI } from './ui.js';
import { createParticles } from './particles.js';

const canvas = document.getElementById('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance',
  });
} catch (err) {
  document.body.insertAdjacentHTML('afterbegin',
    '<p style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;z-index:99;background:#0d0a16">Seu navegador não abriu o WebGL. Tente outro navegador para rodar o jogo.</p>');
  throw err;
}

const quality = {
  dpr: Math.min(window.devicePixelRatio || 1, 1.75),
  shadows: true,
};
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 4.6, 9.2);

const env = createEnvironment(scene);
const player = createPlayer(scene);
const track = createTrack(scene);
const particles = createParticles(scene, camera);
const audio = new AudioEngine();

const C_GOLD = [1, 0.8, 0.35];
const C_HIT = [1, 0.4, 0.28];
const tmpCol = new THREE.Color();
function rgbOf(hex) {
  tmpCol.set(hex);
  return [tmpCol.r, tmpCol.g, tmpCol.b];
}
player.magnetT = 0;
player.doubleT = 0;

// ---------------------------------------------------------------- save
const SAVE_KEY = 'rota-expressa-v1';
const DEFAULT_SAVE = {
  coins: 0, best: 0, character: 'kiko', owned: ['kiko'], lang: null, muted: false,
  missions: [], missionCounts: {},
};
let save = loadSave();
let dirty = false;
let lastPersist = 0;

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw);
    return Object.assign({}, DEFAULT_SAVE, parsed, {
      owned: Array.isArray(parsed.owned) && parsed.owned.length ? parsed.owned : ['kiko'],
      missions: Array.isArray(parsed.missions) ? parsed.missions : [],
      missionCounts: parsed.missionCounts || {},
    });
  } catch (e) {
    return { ...DEFAULT_SAVE };
  }
}

function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* modo privado */ }
  dirty = false;
  lastPersist = performance.now();
}

// ---------------------------------------------------------------- missões
function makeMission(type, tier) {
  const def = MISSIONS.find((m) => m.type === type) || MISSIONS[0];
  const [target, reward] = def.tiers[Math.min(tier, 2)];
  return { type: def.type, tier: Math.min(tier, 2), target, reward, progress: 0 };
}

function ensureMissions() {
  const active = save.missions.map((m) => m.type);
  let guard = 0;
  while (save.missions.length < 3 && guard++ < 20) {
    const pool = MISSIONS.filter((m) => !active.includes(m.type));
    if (!pool.length) break;
    const def = pool[(Math.random() * pool.length) | 0];
    save.missions.push(makeMission(def.type, Math.min(2, save.missionCounts[def.type] || 0)));
    active.push(def.type);
  }
}

function bump(type, amount = 1) {
  let changed = false;
  const done = [];
  for (const m of save.missions) {
    if (m.type !== type) continue;
    m.progress += amount;
    changed = true;
    if (m.progress >= m.target) done.push(m);
  }
  if (!changed) return;
  if (done.length) done.forEach(completeMission);
  else dirty = true;
}

function bumpMax(type, value) {
  let changed = false;
  const done = [];
  for (const m of save.missions) {
    if (m.type !== type) continue;
    if (value > m.progress) { m.progress = value; changed = true; }
    if (m.progress >= m.target) done.push(m);
  }
  if (!changed) return;
  if (done.length) done.forEach(completeMission);
  else dirty = true;
}

function completeMission(m) {
  save.coins += m.reward;
  save.missionCounts[m.type] = (save.missionCounts[m.type] || 0) + 1;
  audio.sfxWin();
  ui.toast(`<b>${t('missionDone')}</b> · ${t('m_' + m.type, { n: m.target.toLocaleString() })}<br>+${m.reward}`, 3200);
  const i = save.missions.indexOf(m);
  if (i >= 0) save.missions.splice(i, 1);
  const active = save.missions.map((x) => x.type);
  const pool = MISSIONS.filter((x) => !active.includes(x.type));
  const def = pool[(Math.random() * pool.length) | 0] || MISSIONS[0];
  save.missions.push(makeMission(def.type, Math.min(2, save.missionCounts[def.type] || 0)));
  persist();
  const confetti = [[1, 0.82, 0.25], [0.08, 0.82, 0.72], [1, 0.24, 0.54]];
  for (let i = 0; i < 3; i++) {
    particles.burst(player.x, player.y + 2.2 + i * 0.2, 0, 9, confetti[i], 2.2, 4.5, 0.55);
  }
  if (G.state !== 'playing') ui.renderMissions(save.missions);
}

// ---------------------------------------------------------------- estado
const G = {
  state: 'menu',
  speed: CFG.baseSpeed,
  distance: 0,
  score: 0,
  runCoins: 0,
  combo: 0,
  mult: 1,
  menuDist: 0,
  powerTotal: {},
  hintShown: false,
  trauma: 0,
  fovKick: 0,
  landDip: 0,
  bank: 0,
  nearNudgeX: 0,
  nearCooldown: 0,
  coinChain: 0,
  coinChainT: 0,
  hitStop: 0,
  slowT: 0,
  dyingT: 0,
  overData: null,
  jetLoop: false,
};

const ui = createUI({
  lang: getLang,
  onPlay: () => startRun(),
  onPause: () => pause(),
  onResume: () => resume(),
  onRestart: () => startRun(),
  onHome: () => goHome(),
  onShop: () => { audio.sfxUi(); ui.showScreen('shop'); ui.renderShop(save); },
  onShopBack: () => { audio.sfxUi(); ui.showScreen('start'); ui.setStartStats(save.best, save.coins); },
  onBuy: (id) => buyCharacter(id),
  onSelect: (id) => selectCharacter(id),
  onLang: (l) => changeLang(l),
  onSound: () => toggleSound(),
});

// ---------------------------------------------------------------- fluxo
function startRun() {
  G.state = 'playing';
  G.speed = CFG.baseSpeed;
  G.distance = 0;
  G.score = 0;
  G.runCoins = 0;
  G.combo = 0;
  G.mult = 1;
  G.trauma = 0;
  G.fovKick = 0;
  G.landDip = 0;
  G.bank = 0;
  G.nearNudgeX = 0;
  G.nearCooldown = 0;
  G.coinChain = 0;
  G.coinChainT = 0;
  G.hitStop = 0;
  G.slowT = 0;
  G.dyingT = 0;
  G.overData = null;
  G.powerTotal = {};
  ptr = null;

  track.reset();
  player.reset();
  player.magnetT = 0;
  player.doubleT = 0;
  player.setCharacter(characterById(save.character));

  const ch = characterById(save.character);
  if (ch.perk && ch.perk.type === 'startShield') {
    player.shieldT = CFG.startShieldTime;
    G.powerTotal.shield = CFG.startShieldTime;
  }
  for (const m of save.missions) if (m.type === 'runScore') m.progress = 0;

  ui.clearPowers();
  ui.setCombo(1);
  ui.setCity(t('cityRio'));
  ui.showScreen(null);

  // câmera começa imediatamente atrás do entregador
  camera.position.set(0, 4.35, 9.1);
  camLook.set(0, 1.35, -9.5);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  camera.lookAt(camLook);

  audio.resume();
  audio.sfxJetLoop(false);
  G.jetLoop = false;
  audio.setTheme(0);
  if (audio) audio.themeCur = 0;
  audio.startMusic();
  audio.setIntensity(0);
  persist();
  if (!G.hintShown) {
    G.hintShown = true;
    ui.toast(t('hint'), 3800);
  }
}

function pause() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  G.hitStop = 0;
  G.slowT = 0;
  ptr = null;
  audio.stopMusic();
  audio.sfxJetLoop(false);
  G.jetLoop = false;
  ui.showScreen('pause');
  persist();
}

function resume() {
  if (G.state !== 'paused') return;
  G.state = 'playing';
  G.slowT = 0;
  ui.showScreen(null);
  audio.resume();
  audio.startMusic();
  if (player.jetT > 0) { audio.sfxJetLoop(true); G.jetLoop = true; }
}

function goHome() {
  G.state = 'menu';
  G.menuDist = 0;
  G.hitStop = 0;
  G.slowT = 0;
  G.trauma = 0;
  G.fovKick = 0;
  ptr = null;
  track.reset();
  player.reset();
  env.update(0, 0, 0);
  ui.setJourney(0);
  audio.stopMusic();
  audio.sfxJetLoop(false);
  G.jetLoop = false;
  audio.setIntensity(0);
  persist();
  ensureMissions();
  ui.showScreen('start');
  ui.setStartStats(save.best, save.coins);
  ui.renderMissions(save.missions);
}

function startDying() {
  if (G.state !== 'playing') return;
  G.state = 'dying';
  G.dyingT = 0;
  G.hitStop = 0;
  G.slowT = 0;
  ptr = null;

  // salva recorde e prepara os dados ANTES de qualquer efeito — tela de fim nunca pode faltar
  const record = Math.floor(G.score) > save.best;
  if (record) save.best = Math.floor(G.score);
  G.overData = {
    score: G.score, distance: G.distance, coins: G.runCoins, best: save.best, record,
  };
  persist();

  player.kill();
  G.trauma = 1.0;
  G.fovKick = 10;
  G.hitStop = 0.11; // micro congelamento de impacto antes da câmera lenta
  G.slowT = 0.95;

  audio.stopMusic(true);
  audio.sfxJetLoop(false);
  G.jetLoop = false;
  audio.sfxHit();
  audio.setIntensity(0);

  ui.flash('hit');
  ui.clearPowers();
  ui.setCombo(1);

  const py = Math.max(0.8, player.y + 1);
  particles.burst(player.x, py, -0.4, 44, C_HIT, 2.2, 5, 0.6);
  particles.burst(player.x, py, 0, 24, C_GOLD, 2.6, 6, 0.5);
  particles.ring(player.x, py, 0, 0xff6b1a, 5.2, false, 0.48);
  particles.debris(player.x, py, -0.8, 16, [0xff6b1a, 0xffffff, 0x2f7fb5, 0xffd166, 0x243247]);
}

function finishGameOver() {
  if (G.state !== 'dying') return;
  G.state = 'over';
  if (!G.overData) {
    G.overData = { score: G.score, distance: G.distance, coins: G.runCoins, best: save.best, record: false };
  }
  persist();
  ui.showOver(G.overData);
}

function changeLang(l) {
  setLang(l);
  save.lang = l;
  persist();
  applyStatic();
  ui.refreshTexts(save);
  ui.setStartStats(save.best, save.coins);
}

function toggleSound() {
  save.muted = !save.muted;
  audio.resume();
  audio.setMuted(save.muted);
  ui.setMutedIcon(save.muted);
  if (save.muted) { audio.sfxJetLoop(false); G.jetLoop = false; }
  else if (G.state === 'playing' && player.jetT > 0) { audio.sfxJetLoop(true); G.jetLoop = true; }
  persist();
}

function buyCharacter(id) {
  const c = characterById(id);
  if (save.owned.includes(id)) return;
  if (save.coins < c.price) {
    ui.toast(t('notEnough', { n: c.price - save.coins }));
    return;
  }
  save.coins -= c.price;
  save.owned.push(id);
  save.character = id;
  player.setCharacter(c);
  audio.sfxWin();
  persist();
  ui.renderShop(save);
  ui.setStartStats(save.best, save.coins);
  ui.toast(`${t('unlock', { n: c.price })}`, 1600);
}

function selectCharacter(id) {
  if (!save.owned.includes(id)) return;
  save.character = id;
  player.setCharacter(characterById(id));
  audio.sfxUi();
  persist();
  ui.renderShop(save);
}

// ---------------------------------------------------------------- poderes
function grantPower(type) {
  const ch = characterById(save.character);
  let dur = CFG.power[type];
  if (ch.perk && ch.perk.type === type) dur += ch.perk.value;

  if (type === 'shield') player.shieldT = dur;
  else if (type === 'magnet') player.magnetT = dur;
  else if (type === 'double') player.doubleT = dur;
  else if (type === 'jet') { player.jetT = dur; player.rolling = false; player.rollT = 0; }

  G.powerTotal[type] = dur;
  const colHex = parseInt(POWER_INFO[type].color.slice(1), 16);
  const colRgb = rgbOf(POWER_INFO[type].color);
  audio.sfxPower(type);
  particles.burst(player.x, player.y + 1, 0, 26, colRgb, 1.4, 3.6, 0.45);
  particles.ring(player.x, player.y + 1, 0, colHex, 4.4, false, 0.46);
  G.fovKick += 4.5;
  G.trauma = Math.min(1, G.trauma + 0.14);
  ui.bonus(`${t('p_' + type).toUpperCase()} <b>!</b>`);
  ui.toast(t('p_' + type).toUpperCase(), 1500);
  bump('powerups');
}

function addCombo(amount) {
  G.combo += amount;
  const mult = Math.min(CFG.comboMax, 1 + Math.floor(G.combo / CFG.comboStep));
  if (mult !== G.mult) {
    G.mult = mult;
    ui.setCombo(mult);
    audio.sfxTick();
  }
  bumpMax('combo', G.combo);
}

// ---------------------------------------------------------------- ações e toque
function doShift(dir) {
  if (player.shift(dir)) {
    audio.sfxSwipe(dir);
    particles.burst(player.x, player.groundY + 0.08, 0.3, 3, [1, 0.85, 0.6], 0.4, 1.0, 0.2);
  }
}
function doJump() {
  if (player.jump()) {
    audio.sfxJump();
    particles.burst(player.x, player.groundY + 0.1, 0.2, 6, [1, 0.86, 0.65], 0.6, 1.5, 0.26);
    bump('jumps');
  }
}
function doRoll() {
  const r = player.roll();
  if (r === true) {
    audio.sfxRoll();
    particles.burst(player.x, player.groundY + 0.2, 0.3, 8, [1, 0.85, 0.6], 0.8, 1.4, 0.28);
    bump('rolls');
  } else if (r === 'dive') {
    audio.sfxDive();
  }
}

let ptr = null;
canvas.addEventListener('pointerdown', (e) => {
  audio.resume();
  if (ptr && e.pointerId !== ptr.id) return; // ignora segundo dedo
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, fired: false };
});
canvas.addEventListener('pointermove', (e) => {
  // dispara o gesto assim que o dedo passa do limiar (sem esperar soltar)
  if (!ptr || ptr.fired || e.pointerId !== ptr.id || G.state !== 'playing') return;
  const dx = e.clientX - ptr.x;
  const dy = e.clientY - ptr.y;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < 24 && ay < 24) return;
  ptr.fired = true;
  if (ax > ay) doShift(dx > 0 ? 1 : -1);
  else if (dy < 0) doJump();
  else doRoll();
});
canvas.addEventListener('pointerup', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const wasFired = ptr.fired;
  ptr = null;
  if (!wasFired && G.state === 'playing') doJump(); // toque rápido = pular
});
canvas.addEventListener('pointercancel', () => { ptr = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'Escape' || k === 'p' || k === 'P') {
    if (G.state === 'playing') pause();
    else if (G.state === 'paused') resume();
    else if (k === 'Escape' && !document.getElementById('screen-shop').hidden) {
      const back = document.getElementById('btn-shop-back');
      if (back) back.click();
    }
    return;
  }
  if (G.state !== 'playing') {
    if (k === 'Enter' || k === ' ') {
      if (G.state === 'menu' && !document.getElementById('screen-shop').hidden) return;
      if (G.state === 'menu' || G.state === 'over') { e.preventDefault(); startRun(); }
    }
    return;
  }
  if (e.repeat) { e.preventDefault(); return; }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') doShift(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') doShift(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') doJump();
  else if (k === 'ArrowDown' || k === 's' || k === 'S') doRoll();
  else return;
  e.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  ptr = null;
  if (document.hidden && G.state === 'playing') pause();
});
window.addEventListener('blur', () => {
  ptr = null;
  if (G.state === 'playing') pause();
});

// ---------------------------------------------------------------- loop e câmera viva
const camLook = new THREE.Vector3(0, 1.35, -9.5);
let dustT = 0;
let prevShieldT = 0;
let prevJetT = 0;
const DUST_COL = [0.95, 0.8, 0.62];
const WARM_DUST = [1, 0.76, 0.5];
const C_CYAN = [0.3, 0.88, 1];
const C_GREEN = [0.35, 0.96, 0.6];

// lista de poderes pré-alocada (zero alocação por quadro na HUD)
const hudPowerPool = {
  magnet: { type: 'magnet', left: 0, total: 1 },
  shield: { type: 'shield', left: 0, total: 1 },
  double: { type: 'double', left: 0, total: 1 },
  jet: { type: 'jet', left: 0, total: 1 },
};
const hudPowerList = [];
function pushPower(type, left) {
  if (left > 0) {
    const o = hudPowerPool[type];
    o.left = left;
    o.total = G.powerTotal[type] || CFG.power[type];
    hudPowerList.push(o);
  }
}

function updateCamera(dt, dying = false) {
  const laneX = CFG.lanes[player.targetLane];
  G.nearNudgeX *= Math.max(0, 1 - dt * 9);
  const targetX = dying ? player.x * 0.3 : (player.x * 0.5 + laneX * 0.2 + G.nearNudgeX);
  const targetY = (dying ? 5.3 : 4.35) + player.y * (dying ? 0.15 : 0.44) - G.landDip + (player.jetT > 0 && !dying ? 0.35 : 0);
  const targetZ = (dying ? 11.2 : 9.1) - (G.speed - CFG.baseSpeed) * 0.055 + (player.jetT > 0 && !dying ? 1.7 : 0);

  G.landDip *= Math.max(0, 1 - dt * 12);
  const kx = Math.min(1, dt * (dying ? 5 : 12));
  const ky = Math.min(1, dt * (dying ? 5 : 9));
  camera.position.x += (targetX - camera.position.x) * kx;
  camera.position.y += (targetY - camera.position.y) * ky;
  camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 7);

  camLook.set(dying ? player.x * 0.4 : (player.x * 0.52 + laneX * 0.14 + player.vx * 0.014), 1.35 + (dying ? 0.4 : player.y * 0.58), -9.5);
  camera.lookAt(camLook);

  // inclinação lateral (bank) nas trocas de pista
  const bankTarget = dying ? 0 : Math.max(-0.075, Math.min(0.075, -player.vx * 0.0048));
  G.bank += (bankTarget - G.bank) * Math.min(1, dt * 12);

  // tremor por energia (trauma^2): começo forte, decaimento suave e sem picos infinitos
  G.trauma = Math.max(0, G.trauma - dt * 2.2);
  const sh = G.trauma * G.trauma;
  let rollShake = 0;
  if (sh > 0.0005) {
    camera.position.x += (Math.random() - 0.5) * sh * 0.95;
    camera.position.y += (Math.random() - 0.5) * sh * 0.75;
    rollShake = (Math.random() - 0.5) * sh * 0.13;
  }
  camera.rotateZ(G.bank + rollShake);

  G.fovKick *= Math.max(0, 1 - dt * 6.5);
  const fovTarget = (dying ? 56 : 60 + (G.speed - CFG.baseSpeed) * 0.52 + (player.jetT > 0 ? 6 : 0)) + G.fovKick;
  if (Math.abs(camera.fov - fovTarget) > 0.03) {
    camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 11);
    camera.updateProjectionMatrix();
  }
}

const menuLookTarget = new THREE.Vector3();
function updateCameraMenu(dt) {
  // retrato hero calibrado: entregador de corpo inteiro à direita (cabeça ~25% da
  // altura, pés ~56%), abaixo do logo e acima do painel de botões/missões.
  const fov = 42.2;
  const d = 7.6;
  const H_vis = 2 * d * Math.tan((fov * Math.PI) / 360);
  const W_vis = H_vis * (window.innerWidth / window.innerHeight);
  const lookY = 0.065 * H_vis;
  const lookX = -0.235 * W_vis;
  menuLookTarget.set(lookX, lookY, 0);

  const k = dt <= 0 ? 1 : Math.min(1, dt * 5);
  camera.position.x += (lookX - camera.position.x) * k;
  camera.position.y += (lookY + 0.45 - camera.position.y) * k;
  camera.position.z += (d - camera.position.z) * k;
  camLook.lerp(menuLookTarget, k);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov += (fov - camera.fov) * Math.max(k, 0.08);
    if (Math.abs(camera.fov - fov) < 0.1) camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function update(dt, realDt) {
  // velocidade em curva: começo confortável e crescimento contínuo (mais jato em voo)
  const baseCurve = CFG.baseSpeed + (CFG.maxSpeed - CFG.baseSpeed) * (1 - Math.exp(-G.distance / CFG.speedRampDist));
  const targetSpeed = baseCurve + (player.jetT > 0 ? 3.5 : 0);
  G.speed += (targetSpeed - G.speed) * Math.min(1, dt * 4.5);
  G.distance += G.speed * dt;

  env.update(dt, G.distance, G.speed);
  track.update(dt, G.distance, G.speed);

  player.integrate(dt);
  const res = track.check(player, dt);

  if (G.nearCooldown > 0) G.nearCooldown = Math.max(0, G.nearCooldown - dt);
  if (G.coinChainT > 0) {
    G.coinChainT -= dt;
    if (G.coinChainT <= 0) G.coinChain = 0;
  }

  // moedas com escala musical que sobe na sequência + combo
  if (res.coins > 0) {
    G.coinChain = G.coinChainT > 0 ? G.coinChain + res.coins : res.coins;
    G.coinChainT = 1.15;
    addCombo(res.coins);
    G.runCoins += res.coins;
    save.coins += res.coins;
    G.score += res.coins * CFG.coinScore * G.mult * (player.doubleT > 0 ? 2 : 1);
    audio.sfxCoin(G.coinChain - res.coins);
    particles.burst(player.x, player.y + player.height * 0.5, 0, Math.min(4, res.coins) * 3, C_GOLD, 0.75, 2.5);
    if (res.coins >= 3) particles.ring(player.x, player.y + player.height * 0.5, 0, 0xffd23f, 1.8, false, 0.3);
    bump('coins', res.coins);
    dirty = true;
  }

  // brilho ciano das moedas atraídas pelo ímã
  if (res.magnetPts > 0) {
    particles.burst(res.mx, res.my, res.mz, 2, C_CYAN, 0.35, 0.5, 0.2);
  }

  // quase-batida: pontua, dá combo, dá som estéreo e pulso de câmera
  if (res.near > 0 && G.nearCooldown <= 0) {
    G.nearCooldown = CFG.nearMissCooldown;
    addCombo(CFG.nearMissCombo);
    const pts = CFG.nearMissScore * G.mult * (player.doubleT > 0 ? 2 : 1);
    G.score += pts;
    audio.sfxNearMiss(res.nearPan);
    ui.bonus(`${t('nearMiss')} <b>+${pts}</b>`);
    ui.flash('near');
    G.trauma = Math.min(1, G.trauma + 0.15);
    G.fovKick += 2.8;
    G.nearNudgeX = -res.nearPan * 0.55;
    particles.burst((player.x + res.nearX) * 0.5, player.y + 1.1, -0.4, 14, C_CYAN, 1.2, 2.4, 0.3);
    particles.ring(player.x, player.y + 1, 0, 0x38d6ff, 2.6, false, 0.32);
    bump('nearMiss', 1);
    dirty = true;
  }

  if (res.power) grantPower(res.power);

  // timers de poder e aviso de fim próximo
  prevShieldT = player.shieldT;
  prevJetT = player.jetT;
  if (player.magnetT > 0) player.magnetT -= dt;
  if (player.doubleT > 0) player.doubleT -= dt;

  // rampa: efeitos disparam uma vez no lançamento (player.apply decide)
  const willLaunch = res.ramp && (player.grounded === true || player.grounded === 'roof') && !player.diving && player.jetT <= 0;
  const wasOnRoof = player.onRoof;

  player.apply(res, dt);

  if (willLaunch) {
    audio.sfxRamp();
    particles.burst(player.x, player.groundY + 0.2, -1, 18, [0.35, 1, 0.65], 1.4, 3.5, 0.35);
    particles.ring(player.x, 0.2, -1, 0x14d2b8, 2.8, true, 0.35);
    G.fovKick += 6.5;
    G.trauma = Math.min(1, G.trauma + 0.16);
    bump('ramps');
  }

  // pouso com peso: anel de poeira, squashing, dip de câmera e som conforme altura
  const impact = player.consumeLandImpact();
  if (impact > 2) {
    const gy = player.groundY;
    particles.ring(player.x, gy + 0.06, 0, player.onRoof ? 0xbfe4ff : 0xffd7a8, 2.1, true, 0.3);
    particles.burst(player.x, gy + 0.12, 0.2, Math.min(16, 6 + Math.round(impact * 0.4)), DUST_COL, 1.0, 1.8, 0.3);
    G.landDip = Math.min(0.26, impact * 0.007);
    G.trauma = Math.min(1, G.trauma + Math.min(0.13, impact * 0.0035));
    if (player.onRoof) {
      audio.sfxLand(impact * 0.05 + 0.5, true);
      if (!wasOnRoof) bump('roof', 1);
    } else {
      audio.sfxLand(impact / 16, false);
    }
  }
  if (player.consumeAutoJump()) {
    audio.sfxJump();
    particles.burst(player.x, player.groundY + 0.1, 0.2, 6, DUST_COL, 0.6, 1.5, 0.26);
    bump('jumps');
  }
  if (player.consumeAutoRoll()) {
    audio.sfxRoll();
    bump('rolls');
  }

  // chamas e rastro do jato + loop de som
  const jetOn = player.jetT > 0;
  if (jetOn !== G.jetLoop) {
    audio.sfxJetLoop(jetOn);
    G.jetLoop = jetOn;
  }
  if (jetOn) {
    particles.burst(player.x, player.y + 0.55, 0.65, 2, [1, 0.6, 0.25], 0.55, 0.8, 0.24);
  } else {
    // poeira dos tênis correndo
    dustT -= dt;
    if (dustT <= 0 && (player.grounded === true || player.grounded === 'roof')) {
      dustT = 0.1;
      particles.burst(player.x + (Math.random() - 0.5) * 0.3, player.groundY + 0.08, 0.35, 2, player.onRoof ? DUST_COL : WARM_DUST, 0.35, 0.9, 0.22);
    }
  }

  // aviso sonoro curto quando escudo ou jato está acabando
  if ((prevShieldT > 1.5 && player.shieldT > 0 && player.shieldT <= 1.5) ||
      (prevJetT > 1.5 && player.jetT > 0 && player.jetT <= 1.5)) {
    audio.sfxTick();
  }

  // colisão: escudo salva com estouro de energia; sem escudo -> sequência de batida
  if (res.crash && player.invuln <= 0 && player.landGrace <= 0) {
    if (player.shieldT > 0) {
      player.shieldT = 0;
      player.invuln = 2.4;
      player.landGrace = Math.max(player.landGrace, 0.6);
      if (res.crash.kind === 'low') {
        // arrebenta a barreira baixa no embalo!
        res.crash.dead = true;
        particles.debris(res.crash.x, 0.7, res.crash.z, 9, [0xef2b3a, 0xffffff, 0xffc400]);
      }
      G.trauma = 0.68;
      G.fovKick += 6;
      G.hitStop = Math.max(G.hitStop, 0.04);
      G.slowT = Math.max(G.slowT, 0.26);
      G.combo = 0; G.mult = 1; G.coinChain = 0; ui.setCombo(1); // bateu e se salvou perde o combo
      audio.sfxShieldBreak();
      ui.flash('save');
      ui.bonus(`${t('p_shield')} <b>!</b>`);
      particles.burst(player.x, player.y + 1, 0, 34, C_GREEN, 1.8, 4, 0.45);
      particles.ring(player.x, player.y + 1, 0, 0x4ade80, 5.2, false, 0.45);
      particles.debris(player.x, player.y + 1, 0, 8, [0x4ade80, 0xdcfce7, 0x22c55e]);
    } else {
      startDying();
      return;
    }
  }

  // pontos por distância
  G.score += G.speed * dt * 0.9 * G.mult * (player.doubleT > 0 ? 2 : 1);

  // missões de acúmulo
  bump('distance', G.speed * dt);
  bumpMax('runScore', Math.floor(G.score));

  // HUD
  ui.updateHud(G.score, G.distance, save.coins);
  ui.setCity(env.getNight() > 0.5 ? t('cityNy') : t('cityRio'));
  ui.setJourney(env.getNight());
  hudPowerList.length = 0;
  pushPower('magnet', player.magnetT);
  pushPower('shield', player.shieldT);
  pushPower('double', player.doubleT);
  pushPower('jet', player.jetT);
  ui.updatePowers(hudPowerList);

  audio.setIntensity((G.speed - CFG.baseSpeed) / (CFG.maxSpeed - CFG.baseSpeed));
  audio.setTheme(env.getNight());

  player.animate(dt, G.speed);
  particles.update(dt, G.speed);
  updateCamera(realDt);

  if (dirty && performance.now() - lastPersist > 1200) persist();
}

function dyingUpdate(dt, realDt) {
  G.dyingT += realDt;
  G.speed *= Math.max(0, 1 - realDt * 3.5);
  G.distance += G.speed * dt;
  env.update(dt, G.distance, G.speed);
  track.update(dt, G.distance, G.speed);
  player.animate(Math.max(dt, realDt * 0.5), 0);
  particles.update(Math.max(dt, realDt * 0.4), G.speed * 0.25);
  updateCamera(realDt, true);
  if (G.dyingT >= 0.85) finishGameOver();
}

function menuUpdate(dt) {
  G.menuDist += dt * 12;
  env.update(dt, G.menuDist, 12);
  player.group.rotation.y = Math.PI; // de frente para o jogador na vitrine
  player.animate(dt, 12);
  particles.update(dt, 12);
  updateCameraMenu(dt);
}

let last = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let realDt = (now - last) / 1000;
  last = now;
  if (realDt > 0.05) realDt = 0.05;
  if (realDt < 0) realDt = 0;

  let dt = realDt;
  if (G.hitStop > 0) {
    G.hitStop = Math.max(0, G.hitStop - realDt);
    dt = realDt * 0.03; // hit-stop: impacto quase congelado
  } else if (G.slowT > 0) {
    G.slowT = Math.max(0, G.slowT - realDt);
    dt = realDt * 0.38; // câmera lenta estilizada na batida / salvamento
  }

  if (G.state === 'playing') update(dt, realDt);
  else if (G.state === 'dying') dyingUpdate(dt, realDt);
  else if (G.state === 'menu') menuUpdate(realDt);
  else if (G.state === 'over') {
    particles.update(realDt, 0);
    updateCamera(realDt, true);
  }

  renderer.render(scene, camera);

  // qualidade adaptativa
  fpsAcc += realDt;
  fpsFrames++;
  if (fpsAcc > 2.5) {
    const fps = fpsFrames / fpsAcc;
    fpsAcc = 0;
    fpsFrames = 0;
    if (fps < 42) {
      if (quality.dpr > 1.01) {
        quality.dpr = Math.max(1, quality.dpr - 0.4);
        resize();
      } else if (quality.shadows) {
        quality.shadows = false;
        renderer.shadowMap.enabled = false;
        env.sun.castShadow = false;
        scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
      }
    }
  }
}

// ---------------------------------------------------------------- arranque
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(quality.dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

function init() {
  resize();
  const detected = (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
  const lang = save.lang || detected;
  save.lang = lang;
  setLang(lang);
  applyStatic();
  audio.setMuted(save.muted);
  ui.setMutedIcon(save.muted);
  ensureMissions();
  persist();

  player.reset();
  player.setCharacter(characterById(save.character));
  env.update(0, 0, 0);
  updateCameraMenu(0);
  ui.setStartStats(save.best, save.coins);
  ui.renderMissions(save.missions);
  ui.renderShop(save);
  ui.showScreen('start');
  requestAnimationFrame(frame);
}

init();
