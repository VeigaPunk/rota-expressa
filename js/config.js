// Ajustes centrais do jogo: pistas, física, economia e personagens.
export const CFG = {
  lanes: [-2.35, 0, 2.35],
  baseSpeed: 15.5,
  maxSpeed: 34,
  speedRampDist: 2100,   // escala da curva de velocidade (m)
  gravityUp: 78,
  gravityDown: 118,      // queda mais rápida que a subida = peso
  gravity: 78,           // compatível com cálculos auxiliares
  jumpV: 17.6,           // ápice ~1,99 m (pula barreiras, não pula de chão no teto de trem)
  rampV: 20.8,           // impulso da rampa a partir do topo (y ~1,6 m)
  diveV: -38,
  laneSwitchTime: 0.135, // troca de pista rápida com curva ease-out
  coyoteTime: 0.095,     // tolerância para pular logo após sair da borda
  jumpBuffer: 0.14,      // pula guardado para o instante do pouso
  rollTime: 0.52,
  warmUpDist: 240,       // começo tranquilo com padrões simples
  spawnAhead: 135,
  despawnZ: 18,
  cycle: 2400,           // metros para ir do Rio a NY e voltar
  magnetRadius: 14,
  power: { magnet: 8, shield: 11, double: 10, jet: 6 },
  coinScore: 10,
  nearMissScore: 45,
  nearMissCombo: 5,
  nearMissCooldown: 0.4,
  comboStep: 8,
  comboMax: 5,
  startShieldTime: 9,
};

// Bônus e visual de cada entregador. `null` = equilibrado.
export const CHARACTERS = [
  {
    id: 'kiko', style: 'cap', price: 0, perk: null,
    name: { pt: 'Kiko', en: 'Kiko' },
    perkText: { pt: 'Equilibrado, sem manha', en: 'Balanced, no tricks' },
    colors: { skin: '#b87a52', shirt: '#ff6b1a', pants: '#1d2d4a', pack: '#ffb627', accent: '#ffd23f', shoe: '#fff5e4', hair: '#2b1a12' },
  },
  {
    id: 'marina', style: 'ponytail', price: 350, perk: { type: 'magnet', value: 3 },
    name: { pt: 'Marina', en: 'Marina' },
    perkText: { pt: 'Ímã dura +3s', en: 'Magnet lasts +3s' },
    colors: { skin: '#e0a67e', shirt: '#14c8b8', pants: '#273059', pack: '#ff4f6d', accent: '#fff1d6', shoe: '#ffffff', hair: '#4a2517' },
  },
  {
    id: 'faisca', style: 'helmet', price: 900, perk: { type: 'startShield', value: 1 },
    name: { pt: 'Zé Faísca', en: 'Zé Faísca' },
    perkText: { pt: 'Começa a corrida com escudo', en: 'Starts every run shielded' },
    colors: { skin: '#7a4c33', shirt: '#ffd016', pants: '#252633', pack: '#ff5722', accent: '#ff3d2e', shoe: '#1e1e28', hair: '#191919' },
  },
  {
    id: 'lua', style: 'bun', price: 1600, perk: { type: 'double', value: 3 },
    name: { pt: 'Lua', en: 'Lua' },
    perkText: { pt: 'Pontos em dobro duram +3s', en: 'Double points last +3s' },
    colors: { skin: '#8f5c3b', shirt: '#f7f3ea', pants: '#3b2f63', pack: '#ff3d5a', accent: '#ff3d5a', shoe: '#ff3d5a', hair: '#1d1424' },
  },
  {
    id: 'tico9', style: 'robot', price: 2600, perk: { type: 'jet', value: 2.5 },
    name: { pt: 'Tico 9', en: 'Tico 9' },
    perkText: { pt: 'Mochila a jato dura +2,5s', en: 'Jetpack lasts +2,5s' },
    colors: { skin: '#c3d0e0', shirt: '#52627a', pants: '#2e3a4f', pack: '#22d3ee', accent: '#38f2ff', shoe: '#182230', hair: '#52627a' },
  },
];

// Modelos de missão. `tiers` define alvo e prêmio em 3 níveis.
export const MISSIONS = [
  { type: 'coins',    tiers: [[50, 80], [130, 170], [280, 330]] },
  { type: 'distance', tiers: [[800, 80], [2000, 170], [4200, 330]] },
  { type: 'jumps',    tiers: [[15, 60], [38, 130], [75, 260]] },
  { type: 'rolls',    tiers: [[8, 60], [22, 130], [45, 260]] },
  { type: 'powerups', tiers: [[2, 110], [6, 220], [12, 420]] },
  { type: 'ramps',    tiers: [[2, 110], [6, 220], [11, 420]] },
  { type: 'roof',     tiers: [[1, 100], [4, 200], [9, 380]] },
  { type: 'combo',    tiers: [[16, 90], [32, 180], [64, 340]] },
  { type: 'nearMiss', tiers: [[6, 100], [16, 220], [32, 420]] },
  { type: 'runScore', tiers: [[1500, 130], [4200, 260], [9000, 480]] },
];

export const POWER_INFO = {
  magnet: { color: '#22d3ee', name: { pt: 'Ímã', en: 'Magnet' } },
  shield: { color: '#4ade80', name: { pt: 'Escudo', en: 'Shield' } },
  double: { color: '#ffd23f', name: { pt: 'Pontos x2', en: 'Double pts' } },
  jet:    { color: '#ff6b1a', name: { pt: 'Jato', en: 'Jetpack' } },
};

export function characterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
