// Tout premier lancement : choisir son ordre. On reçoit son deck de départ, puis les trois leçons sont proposées.
import { ech, ico, poser, decor, couche, image, CLASSE } from '../outils.js';
import { changer } from '../etat.js';
import { choisirOrdre, CLASSES_JOUABLES } from '../economie.js';
import { aller } from '../routeur.js';
import { DECKS_DEPART, HEROS, remplir } from '../../moteur/cartes.js';

/** fiche complète d'un ordre : portrait, pouvoir, façons de jouer */
export function ficheOrdre(c, pied) {
  const C = CLASSE(c), h = HEROS['heros-' + c], D = DECKS_DEPART[c];
  return `<section class="fiche-ordre ${c}"><div class="fiche-ordre__image" style="background-image:url('${image('heros-' + c)}')"></div>
    <h2 class="titre-2">${ech(C.nom)}</h2><p class="ambiance">${ech(C.devise)}</p>
    <p class="regle">${ico(h.pouvoir.id)}<span><b>${ech(h.pouvoir.nom)}</b>, une fois par manche. ${ech(remplir(h.pouvoir.texte, h.pouvoir.v))}</span></p>
    <ul class="styles">${Object.values(C.styles).map(s => `<li><b>${ech(s.nom)}</b><span>${ech(s.texte)}</span></li>`).join('')}</ul>
    <p class="discret petit">${ech(h.nom)}, ${ech(h.titre.charAt(0).toLowerCase() + h.titre.slice(1))}. Deck de départ : ${ech(D.nom)}. ${ech(D.conseil)}</p>${pied}</section>`;
}

export default function (el) {
  poser(el, `<main class="ecran ordre"><div class="decor decor--haut decor--sombre"></div>
    <header class="ordre__tete"><h1 class="titre-1">La herse est tombée</h1><p>Personne ne sort du Lazaret. Cinq ordres s'y disputent les morts. L'un d'eux t'ouvre sa porte : choisis lequel. Les autres s'ouvriront plus tard.</p></header>
    <div class="ordre__liste">${CLASSES_JOUABLES.map(c => `<button class="deck-choisi ${c}" data-c="${c}"><img src="${image('heros-' + c)}" alt=""><span><b>${ech(CLASSE(c).nom)}</b><small>${ech(CLASSE(c).devise)}</small></span>${ico(c)}</button>`).join('')}</div></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-accueil');
  el.querySelector('.ordre__liste').onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c;
    const f = couche(ficheOrdre(c, `<div class="fiche-ordre__actes"><button class="bouton bouton--flamme bouton--grand" data-oui>Rejoindre</button><button class="lien" data-fermer>Voir les autres</button></div>`), { classe: 'couche-basse', titre: CLASSE(c).nom });
    f.el.querySelector('[data-oui]').onclick = () => { changer(S => choisirOrdre(S, c)); f.fermer(); aller('accueil', {}, { remplacer: true }); };
  };
  return { fermer: fin };
}
