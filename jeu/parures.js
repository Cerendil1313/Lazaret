// LAZARET — dos de cartes, lanternes et portraits. Dès que art/<id>.webp est livrée (construire.mjs le voit), elle sert telle quelle ; sinon l'image commune est teintée.
// Dos : 512 × 717, plein cadre, sans bordure (le cadre se pose dessus). Lanterne : 300 × 412, fond transparent, allumée, anneau en haut au milieu (elle se balance par là).
import { IMAGES } from './donnees.js';
import { ART, MAT, carteHTML } from './outils.js';
const TEINTES = {
  'dos-bure': '', 'dos-absinthe': 'hue-rotate(48deg) saturate(.85)', 'dos-ardoise': 'hue-rotate(172deg) saturate(.42) brightness(1.02)', 'dos-ossuaire': 'saturate(.16) brightness(1.2)', 'dos-velours': 'hue-rotate(-34deg) saturate(1.45) brightness(.86)', 'dos-braise': 'hue-rotate(-13deg) saturate(1.7) contrast(1.08)', 'dos-catalogue': 'sepia(.7) saturate(.75) brightness(1.08)', 'dos-saison': 'hue-rotate(205deg) saturate(.62) brightness(1.12)',
  'lanterne-laiton': '', 'lanterne-sourde': 'saturate(.42) brightness(.88)', 'lanterne-crane': 'saturate(.2) brightness(1.16)', 'lanterne-cristal': 'hue-rotate(156deg) saturate(.85)', 'lanterne-brasero': 'hue-rotate(-20deg) saturate(1.8)', 'lanterne-aube': 'hue-rotate(-34deg) saturate(.72) brightness(1.2)',
};
const propre = id => IMAGES[id] !== undefined;
/** style à poser sur un élément nu pour montrer un dos de carte */
export const dosDe = (id = 'dos-bure') => `background:${propre(id) ? `url('${ART + id}.webp') center / cover,` : ''}url('${MAT}dos.webp') center / cover;${propre(id) || !TEINTES[id] ? '' : `filter:${TEINTES[id]};`}`;
/** une carte retournée, avec le dos choisi */
export const carteDos = (id, o = {}) => carteHTML(null, { taille: 'dos', ...o }).replace('class="carte__fond"', `class="carte__fond" style="${propre(id) ? `background-image:url('${ART + id}.webp'),url('${MAT}dos.webp')` : TEINTES[id] ? 'filter:' + TEINTES[id] : ''}"`);
export const imageLanterne = id => propre(id) ? ART + id + '.webp' : MAT + 'lanterne-allumee.webp';
export const teinteLanterne = id => propre(id) ? '' : TEINTES[id] || '';
/** habille la Lanterne d'un duel */
export function lanterneDe(el, id) { const im = el.querySelector('.lanterne img'); if (!im || !id) return; im.onerror = () => { im.onerror = null; im.src = MAT + 'lanterne-allumee.webp'; im.style.filter = TEINTES[id] || ''; }; im.src = imageLanterne(id); im.style.filter = teinteLanterne(id); }
