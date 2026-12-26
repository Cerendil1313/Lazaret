// Les quêtes du jour et de la semaine. S'ouvrent par-dessus l'accueil.
import { ech, ico, couche, poser, dire, sons, MAT } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import { aujourdhui, jusquaMinuit, jusquaLundi } from '../temps.js';

const NOMS = { bois: 'Cercueil de bois', fer: 'Cercueil de fer', plomb: 'Cercueil de plomb' };
export const nomCercueil = t => NOMS[t];
/** ce qu'un gain contient, en images : { oboles, cercueil, cercueils, cendres, cosmetique } */
export const primes = g => [g.oboles ? `<span class="prime"><img src="${MAT}obole.webp" alt="Oboles">${g.oboles}</span>` : '', g.cendres ? `<span class="prime"><img src="${MAT}cendres.webp" alt="Cendres">${g.cendres}</span>` : '', ...[g.cercueil, ...(g.cercueils || [])].filter(Boolean).map(c => `<span class="prime"><img src="${MAT}cercueil.webp" alt="">${ech(NOMS[c])}</span>`), g.cosmetique ? `<span class="prime">${ico('embleme')}${ech(X.cosmetique(g.cosmetique)?.nom || '')}</span>` : ''].join('');
/** une quête et sa jauge */
export function ligneQuete(q, droite = '') { const D = X.QUETE[q.id], f = q.n >= D.but; return `<div class="quete${f ? ' est-faite' : ''}${q.paye ? ' est-payee' : ''}"><b>${ech(D.texte)}</b>${droite || `<span>${q.n} sur ${D.but}</span>`}<span class="jauge" style="--v:${Math.round(100 * q.n / D.but)}%"><i></i></span></div>`; }

export function ouvrirQuetes(surChange) {
  const P = X.PROGRESSION.quetes, oubli = changer(s => X.preparerJour(s, aujourdhui())); if (oubli) dire(`Quêtes d'hier : ${oubli.oboles} Oboles`, { icone: 'obole' });
  const c = couche('<div class="panneau feuille"></div>', { titre: 'Quêtes', surFermer: () => surChange?.() }), z = c.el.firstElementChild;
  const bouton = (g, i, q) => q.paye ? `<span>${ico('coche')}</span>` : X.queteFaite(q) ? `<button class="bouton bouton--flamme" data-prendre="${g}-${i}">Prendre</button>` : `<span class="quete__compte">${q.n} sur ${X.QUETE[q.id].but}${g === 'jour' && S().quetes.echange > 0 ? `<button class="rond" data-changer="${i}" aria-label="Changer cette quête">${ico('historique')}</button>` : ''}</span>`;
  const dessiner = () => {
    const Q = S().quetes; poser(z, `<h2 class="titre-3">Quêtes</h2><div class="feuille__corps"><div class="quetes">
      <h3 class="intertitre">Aujourd'hui<small><span class="d-un-bloc">${primes({ oboles: P.jour.oboles })} chacune.</span> Les prochaines dans ${jusquaMinuit()}.${Q.echange > 0 ? ' Tu peux en changer une.' : ''}</small></h3>${Q.jour.map((q, i) => ligneQuete(q, bouton('jour', i, q)) ).join('')}
      <h3 class="intertitre">Cette semaine<small><span class="d-un-bloc">${primes({ oboles: P.semaine.oboles, cercueil: P.semaine.cercueil })} chacune.</span> Encore ${jusquaLundi()}.</small></h3>${Q.semaine.map((q, i) => ligneQuete(q, bouton('semaine', i, q))).join('')}</div></div><button class="bouton" data-fermer>Fermer</button>`);
  };
  dessiner();
  z.addEventListener('click', e => {
    const p = e.target.closest('[data-prendre]'), k = e.target.closest('[data-changer]');
    if (p) { const [g, i] = p.dataset.prendre.split('-'), r = changer(s => X.reclamer(s, g, +i)); if (r) { sons.jouer('obole'); dire(`${r.oboles} Oboles${r.cercueil ? ' et un ' + NOMS[r.cercueil] : ''}`, { icone: 'obole' }); } dessiner(); }
    else if (k) { changer(s => X.changerQuete(s, +k.dataset.changer, aujourdhui())); sons.jouer('retourne'); dessiner(); }
  });
}
