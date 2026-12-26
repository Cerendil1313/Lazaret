// LAZARET — aides partagées par tous les écrans : images et leurs secours, couches, annonces, mise en forme.
import { icone } from '../da/icones.js';
import { configurerCartes, carteHTML, couperNom, FINITIONS } from '../da/carte.js';
import { sons } from '../da/sons.js';
import { CARTES, CLASSES, HEROS, espaces } from '../moteur/cartes.js';
import { fiche } from './duel/cartes-ui.js';
import { IMAGES, PROVISOIRES } from './donnees.js';
import { surRetour } from './routeur.js';
export { sons, carteHTML, couperNom, fiche, FINITIONS };

const BASE = new URL('../', import.meta.url).href;
export const ART = BASE + 'art/', MAT = BASE + 'da/matieres/', PROV = BASE + 'da/provisoire/';
configurerCartes({ art: ART });

export const ech = s => espaces(String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
export const ico = (n, o) => { try { return icone(n, o) || ''; } catch { return ''; } };
export const nombre = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
export const pluriel = (n, un, des = un + 's') => `${nombre(n)}\u00a0${Math.abs(n) > 1 ? des : un}`;
export const calme = () => document.documentElement.classList.contains('est-calme') || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const attendre = ms => new Promise(f => setTimeout(f, ms));

// ————————————————— images : jamais de trou, jamais d'erreur —————————————————
const heros = id => { const c = CARTES[id]?.classe || HEROS[id]?.classe; return c && IMAGES['heros-' + c] !== undefined ? 'heros-' + c : null; };
/** adresse d'une illustration ; si elle n'est pas livrée : le héros de sa classe, sinon le dos de carte */
export function image(id, finition) {
  const qui = IMAGES[id] !== undefined ? id : heros(id); if (!qui) return MAT + 'dos.webp';
  return ART + qui + (finition === 'maudite' && IMAGES[qui].includes('m') ? '.m' : '') + '.webp';
}
/** À appeler juste après avoir écrit du HTML : remplace les images absentes avant même que le navigateur ne les demande. */
export function habiller(el = document) {
  for (const im of el.querySelectorAll('img')) {
    const m = /\/art\/([a-z0-9-]+)(\.m)?\.webp$/.exec(im.getAttribute('src') || ''); if (!m) continue;
    const id = m[1], url = image(id, m[2] ? 'maudite' : null), carte = im.closest('.carte');
    if (url !== im.getAttribute('src')) im.src = url;
    if (carte) { const qui = IMAGES[id] !== undefined ? id : heros(id); carte.dataset.profondeur = qui && IMAGES[qui].includes('p') ? 'prof:' + qui : PROV + 'essai.p.webp'; }
    im.addEventListener('error', () => { im.src = MAT + (id.startsWith('lanterne-') ? 'lanterne-allumee' : 'dos') + '.webp'; }, { once: true });
  }
  return el;
}
export function poser(el, html) { el.innerHTML = html; return habiller(el); }
export const adresseDecor = id => IMAGES[id] !== undefined ? ART + id + '.webp' : PROVISOIRES.includes(id) ? PROV + id + '.webp' : null;
/** fond d'un écran ; `id` peut exister en deux versions (-portrait, -paysage) : la bonne suit l'orientation */
export function decor(el, id) {
  const p = matchMedia('(min-aspect-ratio: 1/1)'), mettre = () => { const u = adresseDecor(id) || adresseDecor(id + (p.matches ? '-paysage' : '-portrait')); el.style.backgroundImage = u ? `url("${u}")` : ''; };
  mettre(); p.addEventListener('change', mettre); return () => p.removeEventListener('change', mettre);
}
/** même chose pour le duel, qui fabrique lui-même l'adresse de son fond */
export const decorDuel = id => (IMAGES[id + '-portrait'] !== undefined ? id : '../da/provisoire/' + (PROVISOIRES.includes(id + '-portrait') ? id : 'decor-plateau'));

// ————————————————— couches : fiches, menus, confirmations —————————————————
/** ouvre un panneau par-dessus l'écran ; le retour du téléphone le ferme. Rend { el, fermer }. */
export function couche(html, { classe = '', fermable = true, surFermer, titre = '' } = {}) {
  const v = document.createElement('div'), avant = document.activeElement; v.className = 'voile-ecran couche-app ' + classe; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); if (titre) v.setAttribute('aria-label', titre);
  poser(v, html); document.body.append(v); let ouvert = true; const rendre = surRetour(() => { if (fermable) fermer(); });
  function fermer(r) { if (!ouvert) return; ouvert = false; rendre(); v.classList.add('s-en-va'); setTimeout(() => v.remove(), calme() ? 0 : 150); surFermer?.(r); try { avant?.focus?.({ preventScroll: true }); } catch { /* élément parti */ } }
  if (fermable) v.addEventListener('click', e => { if (e.target === v || e.target.closest('[data-fermer]')) fermer(); });
  v.tabIndex = -1; v.focus({ preventScroll: true }); return { el: v, fermer };
}
/** question fermée : promesse de vrai ou faux */
export const demander = ({ titre, texte = '', oui = 'Oui', non = 'Non', grave = false }) => new Promise(rep => {
  let r = false; const c = couche(`<div class="panneau question"><h2 class="titre-3">${ech(titre)}</h2>${texte ? `<p>${ech(texte)}</p>` : ''}<button class="bouton ${grave ? 'bouton--cire' : 'bouton--flamme'}" data-oui>${ech(oui)}</button><button class="lien" data-fermer>${ech(non)}</button></div>`, { titre, surFermer: () => rep(r) });
  c.el.querySelector('[data-oui]').onclick = () => { r = true; c.fermer(); };
});
/** petite annonce en bas de l'écran, qui s'efface seule */
export function dire(texte, { icone: ic, dure = 2600, grave = false } = {}) {
  let z = document.querySelector('.annonces'); if (!z) { z = document.createElement('div'); z.className = 'annonces'; z.setAttribute('role', 'status'); document.body.append(z); }
  const p = document.createElement('p'); if (grave) p.className = 'est-grave'; p.innerHTML = (ic ? ico(ic) : '') + `<span>${ech(texte)}</span>`; z.append(p); while (z.children.length > 3) z.firstChild.remove(); setTimeout(() => { p.classList.add('s-en-va'); setTimeout(() => p.remove(), 260); }, dure);
}

// ————————————————— morceaux d'écran communs —————————————————
export const barre = (titre, droite = '') => `<header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">${ech(titre)}</h1>${droite}</header>`;
export const avoir = (quoi, n) => `<span class="avoir" title="${quoi === 'obole' ? 'Oboles' : quoi === 'cendres' ? 'Cendres' : 'Cercueils'}"><img src="${MAT}${quoi}.webp" alt="${quoi === 'obole' ? 'Oboles' : quoi === 'cendres' ? 'Cendres' : 'Cercueils'}"><span>${nombre(n)}</span></span>`;
export const portrait = (classe, S) => S?.cosmetiques?.portraits?.[classe] || 'heros-' + classe;
/** un portrait peut être la version Maudite du héros : 'heros-medecins.m' */
export const srcPortrait = id => /\.m$/.test(id || '') ? image(id.slice(0, -2), 'maudite') : image(id || 'dos');
export const NIVEAUX = [        // les quatre niveaux de moteur/robots.js
  { id: 0, nom: 'Novice', texte: 'Il compte les vies et il hésite. Pour découvrir.' },
  { id: 1, nom: 'Adepte', texte: 'Il juge bien une table, mais ne voit qu\'un coup.' },
  { id: 2, nom: 'Expert', texte: 'Il prévoit ta réponse avant de jouer.' },
  { id: 3, nom: 'Maître', texte: 'Il imagine même les cartes que tu caches.' },
];
export const CLASSE = c => CLASSES[c] || CLASSES.neutre;
/** « de » devant un nom propre : du Portier, de la Meute, des Sœurs, d'Ombeline, de Gaspard */
export const deNom = n => /^Le /.test(n) ? 'du ' + n.slice(3) : /^Les /.test(n) ? 'des ' + n.slice(4) : /^La /.test(n) ? 'de la ' + n.slice(3) : /^L'/.test(n) ? "de l'" + n.slice(2) : (/^[aeiouyàâéèêëîïôûh]/i.test(n) ? "d'" : 'de ') + n;
