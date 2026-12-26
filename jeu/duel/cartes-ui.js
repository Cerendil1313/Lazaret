// LAZARET — du moteur vers le kit de cartes : transforme cartes et pièces en données affichables.
import { definition, texteDefinition, motsClesDe, espaces, MOTS_CLES, CLASSES } from '../../moteur/cartes.js';
import { coutDe, forceDe, entravee } from '../../moteur/moteur.js';
import { aSoif, aGarde, aPreste, aPercee, cuirasseDe } from '../../moteur/noyau.js';
import { carteHTML, cadavreHTML, configurerCartes } from '../../da/carte.js';
export { carteHTML, cadavreHTML, configurerCartes, definition, MOTS_CLES };

/** données d'affichage d'une carte du catalogue */
export function fiche(id, alt = null, plus = {}) {
  const d = definition(id, alt);
  return { id: d.id, nom: d.nom, type: d.type, classe: CLASSES[d.classe] ? d.classe : 'neutre', rarete: d.rarete, cout: d.cout, force: d.creature ? d.force : null, vie: d.creature ? d.vie : null, mots: [], texte: texteDefinition(d), ambiance: espaces(d.ambiance), alt: d.alt, altNom: d.nomAlteration, ...plus };
}
export const motsDe = (id, alt) => motsClesDe(definition(id, alt)).map(m => ({ id: m, ...MOTS_CLES[m] }));
/** carte complète (zoom, choix) */
export const complete = (k, o = {}) => carteHTML(fiche(k.id, k.alt, { ...(o.plus || {}) }), { taille: 'complete', finition: k.fin || 'normale', presse: true, ...o });

/** carte de la main : coût et valeurs du moment */
export function enMain(V, j, k, o = {}) {
  const d = definition(k.id, k.alt), cout = coutDe(V, j, k), f = fiche(k.id, k.alt, { cout });
  if (d.creature) { f.force = d.force + (k.bf || 0); f.vie = d.vie + (k.bv || 0); }
  return carteHTML(f, { taille: 'main', finition: k.fin || 'normale', presse: true, coutBase: d.cout, forceBase: d.force, vieBase: d.vie, ...o, attrs: `data-n="${k.n}" role="button" tabindex="0"` });
}

/** pièce de la table : créature, piège, carte masquée ou cadavre */
export function enTable(V, j, i, moi, o = {}) {
  const c = V.j[j].table[i]; if (!c) return '';
  if (c.t === 'x') return cadavreHTML({ id: c.id, nom: definition(c.id, c.alt).nom }, { attrs: `data-n="${c.n}"`, etats: o.etats });
  if (c.id === '?') return carteHTML({ cout: c.k, nom: '', id: '' }, { taille: 'table', etats: ['voilee', ...(o.etats || [])], attrs: `data-n="${c.n}"` });
  const d = definition(c.id, c.alt), f = fiche(c.id, c.alt), aides = [], maux = [], etats = [...(o.etats || [])];
  if (c.t === 'c') {
    f.force = forceDe(V, j, i); f.vie = c.vie;
    if (aGarde(c)) aides.push({ icone: 'garde', nom: 'Garde' }); if (cuirasseDe(c)) aides.push({ icone: 'cuirasse', n: cuirasseDe(c), nom: 'Cuirasse' });
    if (aPreste(c)) aides.push({ icone: 'preste', nom: 'Preste' }); if (aSoif(c)) aides.push({ icone: 'soif', nom: 'Soif' }); if (aPercee(V, j, c)) aides.push({ icone: 'percee', nom: 'Percée' });
    if (d.e && d.e.trepas) aides.push({ icone: 'trepas', nom: 'Trépas' });
    if (c.peste) maux.push({ icone: 'peste', n: c.peste, nom: 'Peste' }); if (c.contrat) maux.push({ icone: 'contrat', nom: c.contrat - 1 === moi ? 'Ton Contrat' : 'Contrat adverse' }); if (entravee(V, c)) { maux.push({ icone: 'entrave', nom: 'Entravée' }); etats.push('entravee'); }
  }
  if (c.m) etats.push('masquee');
  return carteHTML(f, { taille: 'table', finition: c.fin || 'normale', presse: true, forceBase: d.force, vieBase: d.vie, vieMax: c.vm, aides, maux, ...o, etats, attrs: `data-n="${c.n}"` });
}
