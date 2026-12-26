// Mes decks : choisir, créer, modifier, partager.
import { ech, ico, poser, decor, barre, couche, demander, dire, srcPortrait, portrait, CLASSE } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import * as D from '../decks.js';
import { aller, retour } from '../routeur.js';
import { DECKS_DEPART } from '../../moteur/cartes.js';
import { copier } from './collection.js';

export default function (el) {
  poser(el, `<main class="ecran decks"><div class="decor decor--sombre"></div>${barre('Mes decks')}<div class="colonne" data-liste></div><footer class="pied-acte"><button class="bouton bouton--flamme bouton--grand" data-nouveau>Nouveau deck</button></footer></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-collection'), z = el.querySelector('[data-liste]');
  const dessiner = () => {
    const s = S(), actif = X.deckChoisi(s)?.id; poser(z, X.CLASSES_JOUABLES.filter(c => s.decks.some(d => d.classe === c)).map(c => `<h2 class="intertitre">${ech(CLASSE(c).nom)}</h2><div class="liste-decks">${s.decks.filter(d => d.classe === c).map(d => { const pb = D.problemes(s, d); return `<button class="deck-choisi ${c}" data-d="${d.id}" aria-pressed="${d.id === actif}"><img src="${srcPortrait(portrait(c, s))}" alt=""><span><b>${ech(d.nom)}</b><small>${pb.length ? ech(pb[0]) : d.id === actif ? 'Deck choisi' : d.cartes.length + ' cartes'}</small></span>${ico('coche')}</button>`; }).join('')}</div>`).join(''));
  };
  dessiner();
  el.onclick = e => { if (e.target.closest('[data-retour]')) return retour(); if (e.target.closest('[data-nouveau]')) return nouveau(); const b = e.target.closest('[data-d]'); if (b) menu(S().decks.find(d => d.id === b.dataset.d)); };
  function menu(d) {
    const s = S(), pb = D.problemes(s, d), R = D.resume(D.grouper(d.cartes)), haut = Math.max(1, ...R.courbe);
    const c = couche(`<div class="panneau menu-duel fiche-deck ${d.classe}"><h2 class="titre-3">${ech(d.nom)}</h2><p class="discret">${ech(CLASSE(d.classe).court)}, ${R.total} cartes${R.legendaires ? `, ${R.legendaires} légendaire${R.legendaires > 1 ? 's' : ''}` : ''}</p><div class="courbe" role="img" aria-label="Courbe de mana">${R.courbe.map((n, i) => `<i style="--v:${n / haut}" data-c="${i === 6 ? '7+' : i ? i + 1 : '0-1'}" data-n="${n || ''}"></i>`).join('')}</div>
      <button class="bouton bouton--flamme" data-m="choisir"${pb.length ? ' disabled' : ''}>${pb.length ? 'Deck incomplet' : 'Jouer avec ce deck'}</button><button class="bouton" data-m="modifier">Modifier</button><div class="paire"><button class="bouton bouton--etain" data-m="copie">Dupliquer</button><button class="bouton bouton--etain" data-m="code">Partager</button></div>${s.decks.length > 1 ? '<button class="lien" data-m="supprimer">Supprimer ce deck</button>' : ''}<button class="lien" data-fermer>Fermer</button></div>`, { titre: d.nom });
    c.el.onclick = async e => {
      const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; c.fermer();
      if (m === 'choisir') { changer(s => { s.deck = d.id; }); dire(`${d.nom} : c'est avec lui que tu joues`, { icone: 'deck' }); dessiner(); } else if (m === 'modifier') aller('collection', { deck: d });
      else if (m === 'copie') { changer(s => s.decks.push({ id: X.nouvelId(s), nom: (d.nom + ', copie').slice(0, 28), classe: d.classe, cartes: d.cartes.map(k => ({ ...k })) })); dessiner(); } else if (m === 'code') copier(D.versCode(d));
      else if (m === 'supprimer' && await demander({ titre: `Supprimer ${d.nom} ?`, texte: 'Les cartes restent dans ta collection.', oui: 'Supprimer', non: 'Garder', grave: true })) { changer(s => { s.decks = s.decks.filter(x => x.id !== d.id); if (s.deck === d.id) s.deck = s.decks[0].id; }); dessiner(); }
    };
  }
  function nouveau() {
    const s = S(), c = couche(`<div class="panneau menu-duel"><h2 class="titre-3">Quel ordre ?</h2>${X.CLASSES_JOUABLES.map(k => `<button class="deck-choisi ${k}" data-c="${k}"><img src="${srcPortrait(portrait(k, s))}" alt=""><span><b>${ech(CLASSE(k).court)}</b><small>${ech(CLASSE(k).devise)}</small></span></button>`).join('')}<button class="bouton bouton--etain" data-coller>Coller un code</button><button class="lien" data-fermer>Annuler</button></div>`, { titre: 'Nouveau deck' });
    c.el.onclick = e => { const k = e.target.closest('[data-c]')?.dataset.c; if (k) { c.fermer(); base(k); } else if (e.target.closest('[data-coller]')) { c.fermer(); coller(); } };
  }
  function base(k) {
    const s = S(), nom = CLASSE(k).court + ' ' + (s.decks.filter(d => d.classe === k).length + 1), recu = s.departs.includes(k);
    const c = couche(`<div class="panneau menu-duel"><h2 class="titre-3">${ech(CLASSE(k).nom)}</h2>${recu ? `<button class="bouton" data-b="depart">Partir du deck de départ</button>` : ''}<button class="bouton" data-b="auto">Remplir avec mes cartes</button><button class="bouton" data-b="vide">Partir de zéro</button><button class="lien" data-fermer>Annuler</button></div>`, { titre: 'Par où commencer' });
    c.el.onclick = e => { const b = e.target.closest('[data-b]')?.dataset.b; if (!b) return; c.fermer(); aller('collection', { deck: { nom, classe: k, cartes: b === 'depart' ? DECKS_DEPART[k].cartes : b === 'auto' ? D.degrouper(D.completer(s, k, [])) : [] } }); };
  }
  function coller() {
    const c = couche(`<form class="panneau question"><h2 class="titre-3">Coller un code</h2><textarea class="champ" rows="5" placeholder="Colle ici le deck reçu" aria-label="Code du deck"></textarea><button class="bouton bouton--flamme">Ouvrir</button><button type="button" class="lien" data-fermer>Annuler</button></form>`, { titre: 'Coller un code' });
    c.el.querySelector('textarea').focus(); c.el.querySelector('form').onsubmit = e => { e.preventDefault(); const d = D.lireCode(c.el.querySelector('textarea').value); if (!d) return dire("Ce texte n'est pas un deck du Lazaret", { grave: true }); c.fermer(); aller('collection', { deck: d }); };
  }
  return { fermer: fin };
}
