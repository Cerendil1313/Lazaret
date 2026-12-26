// LAZARET — la voix des leçons : une bulle, et la lumière sur ce dont elle parle. La partie attend qu'on l'ait lue.
import { ech, sons } from './outils.js';
const CIBLES = { main: '.main', table: '.fosse[data-camp=moi]:has(.stele)', assaut: '.assaut', passer: '.passer', lanterne: '.lanterne', cadavre: '.fosse:has(.cadavre)', pouvoir: '.pouvoir', pioche: null, brume: '.rigole', mana: '[data-mana=moi]', glisser: '.fosse[data-camp=moi]:has(.stele)' };
/** d : le Duel ; rend une promesse tenue quand le joueur a compris */
export function bulle(d, { texte, montre }) {
  return new Promise(fin => {
    const R = d.d.getBoundingClientRect(), q = CIBLES[montre], c = q && [...d.d.querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width), z = document.createElement('div'); z.className = 'bulle';
    if (c?.length) { const g = Math.min(...c.map(r => r.left)) - R.left, h = Math.min(...c.map(r => r.top)) - R.top, dr = Math.max(...c.map(r => r.right)) - R.left, b = Math.min(R.height, Math.max(...c.map(r => r.bottom)) - R.top), l = document.createElement('i'); l.className = 'bulle__lumiere'; Object.assign(l.style, { left: g - 8 + 'px', top: h - 8 + 'px', width: dr - g + 16 + 'px', height: b - h + 16 + 'px' }); z.append(l); z.classList.add((h + b) / 2 > R.height / 2 ? 'est-haute' : 'est-basse'); } else z.classList.add('est-sombre');
    z.insertAdjacentHTML('beforeend', `<div class="panneau bulle__texte"><p>${ech(texte)}</p><button class="bouton bouton--flamme">Compris</button></div>`); d.d.append(z); sons.jouer('meche', { volume: .5 });
    for (const n of ['pointerdown', 'pointerup']) z.addEventListener(n, e => e.stopPropagation()); z.addEventListener('click', e => { e.stopPropagation(); z.remove(); fin(); }); z.querySelector('button').focus({ preventScroll: true });
  });
}
