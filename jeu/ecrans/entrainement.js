// S'entraîner contre un robot : son deck, son niveau, l'ordre qu'il joue. Les decks de départ qu'on n'a pas encore sont prêtés.
import { ech, ico, poser, decor, barre, srcPortrait, portrait, CLASSE, NIVEAUX } from '../outils.js';
import { S, changer } from '../etat.js';
import { deckChoisi, pourLeMoteur, CLASSES_JOUABLES } from '../economie.js';
import { aller, retour } from '../routeur.js';
import { DECKS_DEPART, HEROS } from '../../moteur/cartes.js';
import { problemesDeck } from '../../moteur/moteur.js';

/** tout ce qu'il faut pour ouvrir une partie contre un robot */
export function partieRobot(s, { deck, contre, niveau, graine = Math.floor(Math.random() * 4294967296) }) {
  const c = contre || CLASSES_JOUABLES[graine % 5], h = HEROS['heros-' + c], n = NIVEAUX[niveau] || NIVEAUX[0];
  return { genre: 'robot', niveau: n.id, deck: deck.id || null, config: { graine, premier: null, joueurs: [{ nom: 'Toi', classe: deck.classe, deck: pourLeMoteur(s, deck.cartes) }, { nom: h.nom, classe: c, deck: DECKS_DEPART[c].cartes }] },
    adversaire: { nom: h.nom, court: h.nom.split(' ')[0] === 'Maître' ? h.nom.split(' ')[1] : h.nom.split(' ')[0], sousTitre: `Robot, ${n.nom.toLowerCase()}` }, toi: { nom: 'Toi', portrait: 'heros-' + deck.classe } };
}

export default function (el, p) {
  const s = S(), prets = CLASSES_JOUABLES.filter(c => !s.departs.includes(c)).map(c => ({ id: 'pret-' + c, nom: DECKS_DEPART[c].nom, classe: c, cartes: DECKS_DEPART[c].cartes, pret: 1 }));
  const tous = [...s.decks, ...prets]; let choix = tous.find(d => d.id === (p.deck || s.deck)) || tous[0], niveau = s.reglages.niveau, contre = p.contre || null;
  poser(el, `<main class="ecran entrainement"><div class="decor decor--sombre"></div>${barre("S'entraîner")}
    <div class="colonne">
      <h2 class="intertitre">Ton deck</h2><div class="liste-decks">${tous.map(d => { const ok = !problemesDeck(d.classe, d.cartes).length; return `<button class="deck-choisi ${d.classe}" data-deck="${d.id}"${ok ? '' : ' disabled'}><img src="${srcPortrait(portrait(d.classe, s))}" alt=""><span><b>${ech(d.nom)}</b><small>${ech(CLASSE(d.classe).court)}${d.pret ? ', deck prêté' : ok ? '' : ', deck incomplet'}</small></span>${ico('coche')}</button>`; }).join('')}</div>
      <h2 class="intertitre">Le robot</h2><div class="choix-alt" role="group" aria-label="Niveau du robot">${NIVEAUX.map(n => `<button data-niveau="${n.id}">${ico('rang-' + [1, 3, 5, 7][n.id])}<span><b>${n.nom}</b><small>${n.texte}</small></span></button>`).join('')}</div>
      <h2 class="intertitre">Son ordre</h2><div class="onglets bande" role="group" aria-label="Ordre du robot"><button class="onglet" data-contre="" aria-label="Au hasard">${ico('embleme')}</button>${CLASSES_JOUABLES.map(c => `<button class="onglet ${c}" data-contre="${c}" aria-label="${ech(CLASSE(c).court)}">${ico(c)}</button>`).join('')}</div><p class="discret petit centre" data-dit></p>
    </div>
    <footer class="pied-acte"><button class="bouton bouton--flamme bouton--grand" data-jouer>Affronter</button></footer></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-collection'), $$ = q => [...el.querySelectorAll(q)];
  const maj = () => {
    $$('[data-deck]').forEach(b => b.setAttribute('aria-pressed', b.dataset.deck === choix.id)); $$('[data-niveau]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.niveau === niveau)); $$('[data-contre]').forEach(b => b.setAttribute('aria-selected', b.dataset.contre === (contre || '')));
    el.querySelector('[data-dit]').textContent = contre ? CLASSE(contre).nom : "Au hasard : tu le découvriras à la table";
  };
  maj(); el.querySelector('.deck-choisi[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  el.onclick = e => {
    if (e.target.closest('[data-retour]')) return retour();
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.deck) choix = tous.find(d => d.id === b.dataset.deck); else if (b.dataset.niveau) niveau = +b.dataset.niveau; else if (b.dataset.contre !== undefined) contre = b.dataset.contre || null;
    else if (b.dataset.jouer !== undefined) { changer(S => { S.reglages.niveau = niveau; if (!choix.pret) S.deck = choix.id; }); return aller('partie', partieRobot(S(), { deck: choix, contre, niveau })); }
    maj();
  };
  return { fermer: fin };
}
