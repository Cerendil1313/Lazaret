// LAZARET — aides pures pour les decks : regrouper, compter, contrôler ce qu'on possède, compléter, partager par un code.
import { CARTES, CLASSES, definition, lireListe } from '../moteur/cartes.js';
import { problemesDeck } from '../moteur/moteur.js';
import { exemplaires, maxCopies, alterations } from './economie.js';

export const parCout = (a, b) => CARTES[a].cout - CARTES[b].cout || CARTES[a].nom.localeCompare(CARTES[b].nom, 'fr');
/** [{ id, alt }…] → [{ id, n, alt }…], par coût puis par nom */
export function grouper(cartes) { const m = new Map(); for (const k of cartes) { const x = m.get(k.id) || { id: k.id, n: 0, alt: null }; x.n++; x.alt ||= k.alt || null; m.set(k.id, x); } return [...m.values()].sort((a, b) => parCout(a.id, b.id)); }
export const degrouper = l => l.flatMap(x => Array.from({ length: x.n }, () => ({ id: x.id, alt: x.alt || null })));
/** courbe : sept colonnes, de « 0-1 » à « 7 et plus » */
export function resume(l) { const courbe = [0, 0, 0, 0, 0, 0, 0]; let total = 0, legendaires = 0, alterees = 0; for (const x of l) { total += x.n; courbe[Math.min(6, Math.max(0, definition(x.id, x.alt).cout - 1))] += x.n; if (CARTES[x.id].rarete === 'legendaire') legendaires += x.n; if (x.alt) alterees++; } return { total, legendaires, alterees, courbe }; }
/** peut-on ajouter une carte ? rend la raison du refus, ou null */
export function refusAjout(S, l, id) {
  const x = l.find(y => y.id === id), R = resume(l), C = CARTES[id], n = x?.n || 0;
  if (!exemplaires(S, id)) return "Tu n'as pas cette carte"; if (n >= maxCopies(id)) return C.rarete === 'legendaire' ? "Un seul exemplaire d'une légendaire" : 'Deux exemplaires au plus';
  if (n >= exemplaires(S, id)) return "Tu n'en as qu'un exemplaire"; if (C.rarete === 'legendaire' && R.legendaires >= 3) return 'Trois légendaires au plus'; if (R.total >= 30) return 'Le deck est plein : retire une carte'; return null;
}
/** tout ce qui empêche de jouer ce deck : les règles du moteur, plus ce qu'on ne possède pas */
export function problemes(S, d) {
  const r = problemesDeck(d.classe, d.cartes); for (const x of grouper(d.cartes)) { if (!CARTES[x.id]) continue; if (x.n > exemplaires(S, x.id)) r.push(`${CARTES[x.id].nom.split(',')[0]} : il t'en manque ${x.n - exemplaires(S, x.id)}.`); if (x.alt && !alterations(S, x.id).includes(x.alt)) r.push(`${CARTES[x.id].nom.split(',')[0]} : altération pas encore débloquée.`); } return r;
}
/** complète jusqu'à 30 cartes avec ce qu'on possède, en visant une courbe jouable */
const CIBLE = [4, 6, 7, 5, 4, 2, 2];
export function completer(S, classe, l) {
  const r = l.map(x => ({ ...x })), puissance = { commune: 0, rare: .5, epique: .9, legendaire: 1.6 };
  for (let i = 0; i < 60 && resume(r).total < 30; i++) {
    const { courbe } = resume(r), rituels = r.reduce((t, x) => t + (CARTES[x.id].type !== 'creature' ? x.n : 0), 0); let mieux = null, note = -99;
    for (const id in CARTES) { const C = CARTES[id]; if (C.classe !== classe && C.classe !== 'neutre' || refusAjout(S, r, id)) continue; const c = Math.min(6, Math.max(0, C.cout - 1)), v = (CIBLE[c] - courbe[c]) * 1.1 + puissance[C.rarete] + (C.classe === classe ? 1.2 : 0) + (r.some(x => x.id === id) ? .6 : 0) - (C.type !== 'creature' && rituels >= 9 ? 4 : 0); if (v > note) { note = v; mieux = id; } }
    if (!mieux) break; const x = r.find(y => y.id === mieux); if (x) x.n++; else r.push({ id: mieux, n: 1, alt: null });
  } return r.sort((a, b) => parCout(a.id, b.id));
}

// ————— code à partager : lisible, et solide si le catalogue change —————
export const versCode = d => `${d.nom} (LAZARET)\n${d.classe} : ${grouper(d.cartes).map(x => x.id + (x.alt ? ':' + x.alt : '') + (x.n > 1 ? ' x' + x.n : '')).join(', ')}`;
/** rend { classe, nom, cartes }, ou null si le texte n'est pas un deck */
export function lireCode(texte) {
  const t = String(texte || ''), m = /\b(medecins|pegre|fossoyeurs|lignee|bucher)\s*:\s*([a-z0-9:AB,\s-]+)/.exec(t); if (!m || !CLASSES[m[1]]) return null;
  try { const cartes = lireListe(m[2].replace(/\s+/g, ' ').trim().replace(/,\s*$/, '')).filter(k => CARTES[k.id]).slice(0, 30); if (!cartes.length) return null; return { classe: m[1], nom: (t.slice(0, m.index).split('\n').find(x => x.trim()) || 'Deck reçu').replace(/\(LAZARET\)/, '').trim().slice(0, 28) || 'Deck reçu', cartes }; } catch { return null; }
}
