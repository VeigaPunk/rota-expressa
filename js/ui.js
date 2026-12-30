// Interface: telas, HUD, barra da rota Rio↔NYC, ícones de poder, loja ilustrada,
// missões, avisos e idiomas.
import { t } from './i18n.js';
import { CHARACTERS, POWER_INFO } from './config.js';
import { ICONS, powerIcon, portraitSVG } from './icons.js';

const $ = (id) => document.getElementById(id);

const MISSION_ICONS = {
  coins: { bg: '#ffd23f', svg: ICONS.coin },
  distance: { bg: '#38d6ff', svg: ICONS.pin },
  jumps: { bg: '#ff8a1e', svg: ICONS.bolt },
  rolls: { bg: '#4ade80', svg: ICONS.bolt },
  powerups: { bg: '#4ade80', svg: ICONS.shield },
  ramps: { bg: '#14d2b8', svg: ICONS.jet },
  roof: { bg: '#38d6ff', svg: ICONS.helmet },
  combo: { bg: '#ff5d73', svg: ICONS.bolt },
  nearMiss: { bg: '#38d6ff', svg: ICONS.bolt },
  runScore: { bg: '#ffd23f', svg: ICONS.trophy },
};

function perkIcon(perk) {
  if (!perk) return ICONS.bolt;
  if (perk.type === 'startShield') return ICONS.shield;
  return powerIcon(perk.type);
}

export function createUI(app) {
  const el = {
    hud: $('hud'), score: $('hud-score'), dist: $('hud-dist'), coins: $('hud-coins'),
    city: $('hud-city'), cityLabel: document.querySelector('#hud-city .route-pill__city'),
    powers: $('hud-powers'), combo: $('hud-combo'), comboX: $('hud-combo-x'),
    routeDot: $('route-dot'), toasts: $('toasts'),
    bonus: $('bonus-pop'), flash: $('fx-flash'),
    start: $('screen-start'), shop: $('screen-shop'), pause: $('screen-pause'), over: $('screen-over'),
    startBest: $('start-best'), startCoins: $('start-coins'), shopCoins: $('shop-coins'),
    missionList: $('mission-list'), shopList: $('shop-list'),
    overScore: $('over-score'), overDist: $('over-dist'), overCoins: $('over-coins'),
    overBest: $('over-best'), overTitle: $('over-title'), overEyebrow: $('over-eyebrow'),
    btnSound: $('btn-sound'),
  };

  const screens = { start: el.start, shop: el.shop, pause: el.pause, over: el.over };
  const powerEls = new Map();

  const bind = (id, fn) => {
    const b = $(id);
    if (b) b.addEventListener('click', (e) => { e.preventDefault(); fn(); });
  };
  bind('btn-play', () => app.onPlay());
  bind('btn-shop', () => app.onShop());
  bind('btn-shop-back', () => app.onShopBack());
  bind('btn-pause', () => app.onPause());
  bind('btn-resume', () => app.onResume());
  bind('btn-restart', () => app.onRestart());
  bind('btn-home', () => app.onHome());
  bind('btn-again', () => app.onPlay());
  bind('btn-over-home', () => app.onHome());
  el.btnSound.addEventListener('click', () => app.onSound());

  document.querySelectorAll('[data-setlang]').forEach((b) => {
    b.addEventListener('click', () => app.onLang(b.dataset.setlang));
  });

  function showScreen(name) {
    for (const k in screens) screens[k].hidden = k !== name;
    el.hud.hidden = name !== null;
    if (name) screens[name].scrollTop = 0;
  }

  // ---------- HUD ----------
  const cache = { score: -1, dist: -1, coins: -1 };
  function updateHud(score, dist, coins) {
    const s = Math.floor(score);
    if (s !== cache.score) { cache.score = s; el.score.textContent = s.toLocaleString(); }
    const d = Math.floor(dist);
    if (d !== cache.dist) { cache.dist = d; el.dist.textContent = d + ' m'; }
    if (coins !== cache.coins) { cache.coins = coins; el.coins.textContent = coins; }
  }

  function setJourney(night) {
    if (!el.routeDot) return;
    el.routeDot.style.left = (Math.max(0, Math.min(1, night)) * 100).toFixed(1) + '%';
  }

  function updatePowers(list) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.type);
      let entry = powerEls.get(p.type);
      if (!entry) {
        const color = POWER_INFO[p.type].color;
        const div = document.createElement('div');
        div.className = 'power';
        div.style.setProperty('--pc', color);
        div.innerHTML = `<span class="power__ico">${powerIcon(p.type)}</span>
          <span class="power__name"></span>
          <span class="power__bar"><i></i></span>`;
        div.querySelector('.power__name').textContent = t('p_' + p.type);
        el.powers.appendChild(div);
        entry = { div, fill: div.querySelector('.power__bar i'), name: div.querySelector('.power__name') };
        powerEls.set(p.type, entry);
      }
      const pct = Math.max(0, Math.min(1, p.left / p.total)) * 100;
      entry.fill.style.width = pct.toFixed(1) + '%';
    }
    for (const [type, entry] of powerEls) {
      if (!seen.has(type)) { entry.div.remove(); powerEls.delete(type); }
    }
  }

  function clearPowers() {
    for (const [, entry] of powerEls) entry.div.remove();
    powerEls.clear();
  }

  let lastMult = 1;
  function setCombo(mult) {
    if (mult > 1) {
      el.combo.hidden = false;
      el.comboX.textContent = 'x' + mult;
      if (mult !== lastMult) {
        el.combo.classList.remove('is-pop');
        void el.combo.offsetWidth;
        el.combo.classList.add('is-pop');
      }
    } else {
      el.combo.hidden = true;
    }
    lastMult = mult;
  }

  let cityShown = '';
  function setCity(name) {
    if (name === cityShown) return;
    cityShown = name;
    const span = el.cityLabel || el.city.querySelector('span');
    el.city.classList.add('is-swap');
    setTimeout(() => {
      span.textContent = name;
      el.city.classList.remove('is-swap');
    }, 160);
  }

  let bonusTimer = null;
  function bonus(html) {
    if (!el.bonus) return;
    el.bonus.innerHTML = html;
    el.bonus.hidden = false;
    el.bonus.classList.remove('is-show');
    void el.bonus.offsetWidth;
    el.bonus.classList.add('is-show');
    clearTimeout(bonusTimer);
    bonusTimer = setTimeout(() => { el.bonus.hidden = true; }, 850);
  }

  let flashTimer = null;
  function flash(kind) {
    if (!el.flash) return;
    el.flash.dataset.kind = kind;
    el.flash.classList.remove('is-on');
    void el.flash.offsetWidth;
    el.flash.classList.add('is-on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => el.flash.classList.remove('is-on'), 260);
  }

  function toast(html, ms = 2200) {
    const div = document.createElement('div');
    div.className = 'toast';
    div.innerHTML = html;
    el.toasts.appendChild(div);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
    setTimeout(() => {
      div.classList.add('is-out');
      setTimeout(() => div.remove(), 320);
    }, ms);
  }

  // ---------- missões ----------
  function renderMissions(missions) {
    el.missionList.innerHTML = '';
    for (const m of missions) {
      const li = document.createElement('li');
      li.className = 'mission';
      const pct = Math.min(100, (m.progress / m.target) * 100);
      const mi = MISSION_ICONS[m.type] || MISSION_ICONS.runScore;
      li.innerHTML = `
        <span class="mission__ico">${mi.svg}</span>
        <span class="mission__text"></span>
        <span class="mission__count"></span>
        <span class="mission__bar"><i style="width:${pct.toFixed(0)}%"></i></span>`;
      li.querySelector('.mission__text').textContent = t('m_' + m.type, { n: m.target.toLocaleString() });
      li.querySelector('.mission__count').textContent =
        Math.min(Math.floor(m.progress), m.target).toLocaleString() + '/' + m.target.toLocaleString();
      el.missionList.appendChild(li);
    }
  }

  // ---------- loja ----------
  function renderShop(save) {
    el.shopCoins.textContent = save.coins.toLocaleString();
    el.shopList.innerHTML = '';
    for (const c of CHARACTERS) {
      const owned = save.owned.includes(c.id);
      const selected = save.character === c.id;
      const li = document.createElement('li');
      li.className = 'courier' + (selected ? ' is-active' : '');
      li.innerHTML = `
        <span class="courier__art" style="background:${hexA(c.colors.shirt, 0.24)}">${portraitSVG(c)}</span>
        <span class="courier__info">
          <p class="courier__name"></p>
          <p class="courier__perk"><span class="courier__perk-ico">${perkIcon(c.perk)}</span><span class="courier__perk-txt"></span></p>
        </span>
        <button class="courier__btn" type="button"></button>`;
      li.querySelector('.courier__name').textContent = courierName(c, app.lang());
      li.querySelector('.courier__perk-txt').textContent = c.perkText[app.lang()];
      const btn = li.querySelector('.courier__btn');
      if (selected) {
        btn.dataset.state = 'selected';
        btn.innerHTML = `${ICONS.check}<span></span>`;
        btn.querySelector('span').textContent = t('selected');
        btn.disabled = true;
      } else if (owned) {
        btn.dataset.state = 'owned';
        btn.textContent = t('select');
        btn.addEventListener('click', () => app.onSelect(c.id));
      } else if (save.coins >= c.price) {
        btn.dataset.state = 'buy';
        btn.innerHTML = `${ICONS.coin}<span></span>`;
        btn.querySelector('span').textContent = c.price;
        btn.setAttribute('aria-label', `${t('buy')} ${c.price}`);
        btn.addEventListener('click', () => app.onBuy(c.id));
      } else {
        btn.dataset.state = 'locked';
        btn.innerHTML = `${ICONS.lock}<span></span>`;
        btn.querySelector('span').textContent = c.price;
        btn.setAttribute('aria-label', t('notEnough', { n: c.price - save.coins }));
        btn.addEventListener('click', () => toast(t('notEnough', { n: c.price - save.coins })));
      }
      el.shopList.appendChild(li);
    }
  }

  function setStartStats(best, coins) {
    el.startBest.textContent = best.toLocaleString();
    el.startCoins.textContent = coins.toLocaleString();
  }

  let lastOverData = null;
  function showOver(data) {
    lastOverData = data;
    el.overScore.textContent = Math.floor(data.score).toLocaleString();
    el.overDist.textContent = Math.floor(data.distance).toLocaleString() + ' m';
    el.overCoins.textContent = data.coins.toLocaleString();
    el.overBest.textContent = Math.floor(data.best).toLocaleString();
    el.overTitle.textContent = data.record ? t('newRecord') : t('gameover');
    el.overTitle.classList.toggle('is-record', data.record);
    el.overEyebrow.textContent = data.record ? t('gameover') : t('playAgainSub');
    showScreen('over');
  }

  function refreshTexts(save) {
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    cityShown = '';
    if (lastOverData && !el.over.hidden) {
      el.overTitle.textContent = lastOverData.record ? t('newRecord') : t('gameover');
      el.overEyebrow.textContent = lastOverData.record ? t('gameover') : t('playAgainSub');
      el.overTitle.classList.toggle('is-record', lastOverData.record);
    }
    clearPowers();
    if (save) {
      renderMissions(save.missions);
      renderShop(save);
    }
  }

  function setMutedIcon(m) { el.btnSound.classList.toggle('is-muted', !!m); }

  return {
    showScreen, updateHud, updatePowers, clearPowers, setCombo, setCity, setJourney, toast, bonus, flash,
    renderMissions, renderShop, setStartStats, showOver, refreshTexts, setMutedIcon,
  };
}

function courierName(c, lang) {
  return c.name[lang] || c.name.pt;
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
