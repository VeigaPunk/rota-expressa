// Ícones vetoriais próprios do jogo (SVG inline, cores fortes e silhuetas claras).
export const ICONS = {
  coin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffb400" stroke="#7a3e00" stroke-width="1.8"/><circle cx="12" cy="12" r="7.3" fill="#ffe169"/><path d="M12 6.6l1.5 3.2 3.5.4-2.6 2.4.7 3.5L12 14.4l-3.1 1.7.7-3.5-2.6-2.4 3.5-.4z" fill="#e07a00"/></svg>`,
  trophy: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="#ffd23f" stroke="#6b3b00" stroke-width="1.7"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" fill="none" stroke="#6b3b00" stroke-width="1.7" stroke-linecap="round"/><path d="M12 14v4M8.5 20h7" stroke="#6b3b00" stroke-width="2" stroke-linecap="round"/><path d="M9 20h6" stroke="#ffd23f" stroke-width="2" stroke-linecap="round"/></svg>`,
  play: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l10.8-7.2c.6-.4.6-1.2 0-1.6L8.6 4c-.7-.5-1.6 0-1.6.8z" fill="currentColor"/></svg>`,
  magnet: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h4v7a3 3 0 0 0 6 0V5h4v7a7 7 0 0 1-14 0V5z" fill="#ff4757"/><path d="M5 5h4v3.5H5zM15 5h4v3.5h-4z" fill="#e8eef7"/></svg>`,
  shield: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l7.5 2.8v5.6c0 4.6-3.1 8-7.5 10-4.4-2-7.5-5.4-7.5-10V5.6L12 2.8z" fill="#4ade80" stroke="#0d5c2e" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 12l2.1 2.1L15.4 10" fill="none" stroke="#083820" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  double: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.8 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17l-5.7 2.8 1.2-6.3-4.6-4.4 6.3-.8z" fill="#ffd23f" stroke="#8a4b00" stroke-width="1.4" stroke-linejoin="round"/><text x="12" y="14.6" text-anchor="middle" font-size="8.5" font-weight="900" fill="#5c2d00">2</text></svg>`,
  jet: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v3l2 3v6H6V10l2-3V4z" fill="#ff6b1a" stroke="#5c1d00" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 16l3 5.5 3-5.5z" fill="#ffd23f"/><path d="M6 11H4v4h2M18 11h2v4h-2" fill="#9fb2c8"/></svg>`,
  check: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  lock: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10.5" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`,
  helmet: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 14a8.5 8.5 0 0 1 17 0v3.5H12l-3-3.5H3.5V14z" fill="currentColor"/><rect x="3" y="17.5" width="17.5" height="2.6" rx="1.3" fill="currentColor" opacity=".7"/></svg>`,
  pin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a6.5 6.5 0 0 1 6.5 6.5c0 4.8-6.5 11.9-6.5 11.9S5.5 14.1 5.5 9.3A6.5 6.5 0 0 1 12 2.8z" fill="currentColor"/><circle cx="12" cy="9.3" r="2.3" fill="#151024"/></svg>`,
  bolt: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L4.5 13.5H11l-1 8.5 9.5-11.5H13l.5-8.5z" fill="currentColor"/></svg>`,
};

export function powerIcon(type) {
  return ICONS[type] || ICONS.bolt;
}

// Retratos ilustrados de cada entregador para a loja.
export function portraitSVG(c) {
  const col = c.colors;
  const st = c.style || 'cap';
  let headgear = '';
  if (st === 'cap') {
    headgear = `<path d="M19 20a13 13 0 0 1 26 0z" fill="${col.accent}" stroke="#160f24" stroke-width="2.4"/><path d="M18 20h31l-3 4H18z" fill="${col.accent}" stroke="#160f24" stroke-width="2.2" stroke-linejoin="round"/><rect x="28" y="11" width="8" height="5" rx="1.5" fill="#fff6e5"/>`;
  } else if (st === 'helmet') {
    headgear = `<path d="M17 24a15 15 0 0 1 30 0v3H17z" fill="${col.accent}" stroke="#160f24" stroke-width="2.5"/><path d="M29 9h6l2 16h-10z" fill="${col.shirt}"/><rect x="20" y="23" width="26" height="8" rx="4" fill="#141824" stroke="#160f24" stroke-width="1.5"/>`;
  } else if (st === 'ponytail') {
    headgear = `<circle cx="47" cy="28" r="8.5" fill="${col.hair}" stroke="#160f24" stroke-width="2.2"/><path d="M18 25a14 14 0 0 1 28 0c-5-5-20-5-28 0z" fill="${col.hair}"/><path d="M20 16a13 13 0 0 1 23 2l-24 2z" fill="${col.shirt}" stroke="#160f24" stroke-width="2.2"/>`;
  } else if (st === 'bun') {
    headgear = `<circle cx="33" cy="9" r="8" fill="${col.hair}" stroke="#160f24" stroke-width="2.3"/><path d="M18 26a14 14 0 0 1 28 0c-7-6-21-6-28 0z" fill="${col.hair}"/>`;
  }

  const face = st === 'robot'
    ? `<rect x="19" y="13" width="26" height="25" rx="7" fill="${col.skin}" stroke="#160f24" stroke-width="2.5"/><rect x="22" y="21" width="20" height="7" rx="3" fill="#16202e"/><rect x="24" y="23" width="16" height="3" rx="1.5" fill="${col.accent}"/><rect x="29" y="9" width="6" height="5" fill="#7c8ea6"/><circle cx="32" cy="7" r="3.2" fill="${col.accent}"/>`
    : `<rect x="19.5" y="15" width="25" height="23" rx="11" fill="${col.skin}" stroke="#160f24" stroke-width="2.4"/><circle cx="27" cy="26" r="2.1" fill="#1a1324"/><circle cx="37" cy="26" r="2.1" fill="#1a1324"/><path d="M28 32q4 3 8 0" fill="none" stroke="#3c1d14" stroke-width="2" stroke-linecap="round"/>`;

  const phones = (st === 'ponytail' || st === 'bun')
    ? `<circle cx="18.5" cy="26" r="4.5" fill="${col.accent}" stroke="#160f24" stroke-width="2"/><circle cx="45.5" cy="26" r="4.5" fill="${col.accent}" stroke="#160f24" stroke-width="2"/>`
    : '';

  return `<svg viewBox="0 0 64 64" width="62" height="62" aria-hidden="true">
    <rect x="8" y="38" width="15" height="22" rx="4" fill="${col.pack}" stroke="#160f24" stroke-width="2.3"/>
    <path d="M16 40h26l5 20H17z" fill="${col.shirt}" stroke="#160f24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M21 41v16M37 41v16" stroke="#1d2233" stroke-width="3.2" stroke-linecap="round"/>
    ${face}${headgear}${phones}
  </svg>`;
}
