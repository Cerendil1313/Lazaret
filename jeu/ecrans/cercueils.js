// Les Cercueils : ceux qu'on possède, ceux qu'on peut acheter. Aucun argent réel, nulle part.
import { ech, ico, poser, decor, avoir, couche, dire, sons, image, pluriel, CLASSE, MAT } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import { aller, retour } from '../routeur.js';

const T = X.PROGRESSION.cercueils;
/** fer : on choisit l'ordre avant d'ouvrir */
export function choisirOrdre(suite) {
  const c = couche(`<div class="panneau menu-duel"><h2 class="titre-3">Les cartes de quel ordre ?</h2><p class="discret petit">Les Errants peuvent s'y glisser.</p>${X.CLASSES_JOUABLES.map(k => `<button class="deck-choisi ${k}" data-k="${k}"><img src="${image('heros-' + k)}" alt=""><span><b>${ech(CLASSE(k).nom)}</b></span>${ico(k)}</button>`).join('')}<button class="lien" data-fermer>Annuler</button></div>`, { titre: 'Choisir un ordre' });
  c.el.onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) { c.fermer(); suite(k); } };
}
export default function (el) {
  poser(el, `<main class="ecran cercueils"><div class="decor decor--sombre"></div><header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">Cercueils</h1><span data-avoirs></span></header><div class="colonne" data-liste></div></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-cercueil-ferme');
  const dessiner = () => {
    const s = S(); el.querySelector('[data-avoirs]').innerHTML = avoir('obole', s.oboles);
    poser(el.querySelector('[data-liste]'), Object.entries(T).map(([t, d]) => { const n = s.cercueils[t]; if (!n && !d.prix) return `<section class="coffre coffre--${t}"><img src="${MAT}cercueil.webp" alt=""><div><h2>${ech(d.nom)}</h2><p>${ech(d.texte)}</p></div></section>`;
      return `<section class="coffre coffre--${t}${n ? ' est-a-ouvrir' : ''}"><img src="${MAT}cercueil.webp" alt=""><div><h2>${ech(d.nom)}${n ? `, ${n}` : ''}</h2><p>${ech(d.texte)}</p></div><div class="${n && d.prix ? 'paire' : ''}">${n ? `<button class="bouton bouton--flamme large" data-ouvrir="${t}">Ouvrir</button>` : ''}${d.prix ? `<button class="bouton large" data-acheter="${t}"${s.oboles < d.prix ? ' disabled' : ''}><span>${n ? '' : 'Acheter '}<img class="mini" src="${MAT}obole.webp" alt="Oboles">${d.prix}</span></button>` : ''}</div></section>`; }).join('')
      + `<p class="regle">${ico('info')}<span>Tant qu'il te manque une carte d'une rareté, jamais de doublon dans cette rareté. Une épique au plus tard dans ${pluriel(X.patience(s, 'epique'), 'Cercueil')}, une légendaire dans ${pluriel(X.patience(s, 'legendaire'), 'Cercueil')}.</span></p><p class="discret petit">Les Cercueils se gagnent en jouant. Rien, dans le Lazaret, ne s'achète avec de l'argent réel.</p>`);
  };
  dessiner(); const ouvrir = t => (T[t].classeAuChoix ? choisirOrdre(k => aller('ouverture', { type: t, classe: k })) : aller('ouverture', { type: t }));
  el.onclick = e => { const q = s => e.target.closest(s); if (q('[data-retour]')) return retour(); if (q('[data-ouvrir]')) return ouvrir(q('[data-ouvrir]').dataset.ouvrir);
    const a = q('[data-acheter]'); if (a) { const t = a.dataset.acheter; if (changer(s => X.acheterCercueil(s, t))) { sons.jouer('obole'); dire(`${T[t].nom} : il est à toi`, { icone: 'cercueil' }); dessiner(); } } };
  return { fermer: fin };
}
