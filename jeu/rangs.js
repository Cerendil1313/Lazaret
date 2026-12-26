// LAZARET — dire un rang avec des mots. Les calculs sont dans reseau/commun.js.
import { rang, LP_DIVISION } from './reseau/commun.js';
import { RANGS } from '../da/carte.js';
const CHIFFRES = ['', ' I', ' II', ' III'];
export const nomRang = lp => { const r = rang(lp); return RANGS[r.palier] + CHIFFRES[r.division]; };
export const imageRang = lp => 'rang-' + (rang(lp).palier + 1);
export const palier = lp => rang(lp).palier + 1;
/** « Encore 36 avant Chandelle III. » */
export function suiteRang(lp) { const r = rang(lp); return r.sommet ? 'Le plus haut rang du Lazaret.' : `Encore ${LP_DIVISION - r.points} avant ${nomRang(lp - r.points + LP_DIVISION)}.`; }
export const pointsRang = lp => { const r = rang(lp); return r.sommet ? 100 : r.points; };
