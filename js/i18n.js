// Textos em português e inglês + troca instantânea pela interface.
const DICT = {
  pt: {
    play: 'Correr', playAgain: 'Correr de novo', characters: 'Personagens', back: 'Voltar',
    home: 'Início', resume: 'Continuar', restart: 'Recomeçar', paused: 'Pausa',
    pauseHint: 'A cidade espera. Alongue o polegar.', score: 'Pontos', distance: 'Distância',
    coins: 'Moedas', best: 'Recorde', combo: 'Combo', missions: 'Missões', newRecord: 'Novo recorde!',
    gameover: 'Fim da linha', playAgainSub: 'A entrega falhou — tenta outra vez.',
    eyebrow: 'Rio → Nova York → Rio',
    tagline: 'Do pôr do sol do Rio à noite de Nova York: deslize, pule, role e entregue sem parar.',
    g_move: 'Trocar pista', g_jump: 'Pular', g_roll: 'Rolar',
    shopHint: 'Cada entregador tem um bônus próprio. Compre com as moedas das corridas.',
    buy: 'Comprar', select: 'Escolher', selected: 'Em uso', owned: 'Comprado',
    notEnough: 'Faltam {n} moedas', unlock: 'Desbloqueie por {n}',
    pause: 'Pausar', sound: 'Som',
    mission: 'Missão', missionDone: 'Missão cumprida', missionReward: '+{n} moedas',
    m_coins: 'Colete {n} moedas', m_distance: 'Corra {n} m', m_jumps: 'Pule {n} vezes',
    m_rolls: 'Role {n} vezes', m_powerups: 'Pegue {n} itens', m_ramps: 'Use {n} rampas',
    m_roof: 'Corra sobre {n} trem(ns)', m_combo: 'Chegue a um combo de {n}',
    m_nearMiss: 'Faça {n} quase-batidas', nearMiss: 'Por pouco!',
    m_runScore: 'Faça {n} pontos numa corrida',
    p_magnet: 'Ímã', p_shield: 'Escudo', p_double: 'Pontos x2', p_jet: 'Jato',
    cityRio: 'Rio de Janeiro', cityNy: 'Nova York',
    hint: 'Deslize ← → para trocar de pista · ↑ pular · ↓ rolar',
    tapStart: 'Toque para começar',
  },
  en: {
    play: 'Run', playAgain: 'Run again', characters: 'Couriers', back: 'Back',
    home: 'Home', resume: 'Resume', restart: 'Restart', paused: 'Paused',
    pauseHint: 'The city waits. Stretch that thumb.', score: 'Score', distance: 'Distance',
    coins: 'Coins', best: 'Best', combo: 'Combo', missions: 'Missions', newRecord: 'New record!',
    gameover: 'End of the line', playAgainSub: 'Delivery failed — go again.',
    eyebrow: 'Rio → New York → Rio',
    tagline: 'From a Rio sunset to a New York night: swipe, jump, roll and deliver nonstop.',
    g_move: 'Switch lane', g_jump: 'Jump', g_roll: 'Roll',
    shopHint: 'Every courier carries their own bonus. Buy them with coins from your runs.',
    buy: 'Buy', select: 'Select', selected: 'Equipped', owned: 'Owned',
    notEnough: '{n} coins short', unlock: 'Unlock for {n}',
    pause: 'Pause', sound: 'Sound',
    mission: 'Mission', missionDone: 'Mission complete', missionReward: '+{n} coins',
    m_coins: 'Collect {n} coins', m_distance: 'Run {n} m', m_jumps: 'Jump {n} times',
    m_rolls: 'Roll {n} times', m_powerups: 'Grab {n} items', m_ramps: 'Use {n} ramps',
    m_roof: 'Run along {n} train(s)', m_combo: 'Reach a combo of {n}',
    m_nearMiss: 'Score {n} close calls', nearMiss: 'Close call!',
    m_runScore: 'Score {n} in a single run',
    p_magnet: 'Magnet', p_shield: 'Shield', p_double: 'Double pts', p_jet: 'Jetpack',
    cityRio: 'Rio de Janeiro', cityNy: 'New York',
    hint: 'Swipe ← → to change lane · ↑ jump · ↓ roll',
    tapStart: 'Tap to start',
  },
};

let lang = 'pt';

export function getLang() { return lang; }

export function setLang(l) {
  lang = DICT[l] ? l : 'pt';
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  applyStatic();
}

export function t(key, vars) {
  let s = (DICT[lang] && DICT[lang][key]) ?? DICT.pt[key] ?? key;
  if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
  return s;
}

export function applyStatic() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-setlang]').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.setlang === lang);
    b.setAttribute('aria-pressed', b.dataset.setlang === lang ? 'true' : 'false');
  });
}
