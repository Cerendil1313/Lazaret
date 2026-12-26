// L'accueil : jouer d'abord, le reste du Lazaret en bas.
import { ech, ico, poser, decor, avoir, srcPortrait, portrait, dire, CLASSE, MAT } from '../outils.js';
import { S, changer, partieGardee, ligne } from '../etat.js';
import * as X from '../economie.js';
import * as D from '../decks.js';
import { nomRang, imageRang, suiteRang, pointsRang } from '../rangs.js';
import { aujourdhui, mois } from '../temps.js';
import { aller } from '../routeur.js';
import { recherche, chercher, annuler, htmlRecherche } from '../recherche.js';

/** où en est l'histoire : l'étape 3 est le premier combat de l'acte I (les trois leçons comptent avant) */
export function resumeCampagne(s) { const c = s.campagne.parClasse[s.campagne.classe]; if (!c || c.etape <= 3) return "Commencer l'histoire"; if (c.etape >= 18) return "L'histoire est finie"; const n = c.etape - 3; return `Acte ${Math.floor(n / 5) + 1}, combat ${n % 5 + 1} sur 5`; }
export const descenteOuverte = s => !!s.campagne.faites['patient-zero'];

export default function (el) {
  const jour = aujourdhui(), oubli = S().quetes.d !== jour || S().quetes.s !== X.semaineDe(jour) ? changer(s => X.preparerJour(s, jour)) : null; if (oubli) dire(`Quêtes d'hier : ${oubli.oboles} Oboles`, { icone: 'obole' });
  if (S().saison.d !== mois()) { const r = changer(s => X.saison(s, mois())); if (r) dire(`Saison close, rang ${r.rang} sur 7 : ${r.oboles} Oboles`, { icone: 'trophee', dure: 5000 }); }
  const dessiner = () => {
    const s = S(), d = X.deckChoisi(s), g = partieGardee(), pb = D.problemes(s, d), av = X.aReclamer(s), nc = s.cercueils.bois + s.cercueils.fer + s.cercueils.plomb, lp = ligne.joueur?.lp ?? s.lp, enLigne = ligne.etat !== 'absent', dues = Object.values(s.cartes).filter(c => c.d > 0).length, rec = Object.values(s.descente.records).reduce((m, r) => Math.max(m, r.etage), 0);
    poser(el, `<main class="ecran accueil"><div class="decor decor--haut"></div>
      <header class="barre"><button class="rond" aria-label="Quêtes${av ? ', ' + av + ' à prendre' : ''}" data-quetes>${ico('trophee')}${av ? `<i class="avis">${av}</i>` : ''}</button><span class="pousse"></span>${avoir('obole', s.oboles)}${avoir('cendres', s.cendres)}<button class="rond" aria-label="Réglages" data-va="reglages">${ico('reglages')}</button></header>
      <h1 class="logo"><img src="${MAT}logo.webp" alt="Lazaret"></h1><div class="pousse"></div>
      <section class="accueil__menu" aria-label="Jouer">
        ${enLigne ? (ligne.etat === 'compte' ? `<button class="rang-carte" data-va="compte"><img src="${MAT}rang-1.webp" alt=""><span><b>Entre dans le classement</b><small>Un nom, un mot de passe, et des adversaires de ton rang.</small></span></button>` : lp === undefined ? `<div class="rang-carte"><img src="${MAT}rang-1.webp" alt=""><span><b>Le classement</b><small>On cherche la porte.</small></span></div>` : `<button class="rang-carte" data-va="classement"><img src="${MAT}${imageRang(lp)}.webp" alt=""><span><b>${nomRang(lp)}</b><span class="jauge" style="--v:${pointsRang(lp)}%;display:block"><i></i></span><small>${pointsRang(lp)} LP. ${suiteRang(lp)}</small></span></button>`) : ''}
        ${g ? `<button class="autopsie" data-reprendre>${ico('duel')}<span><b>Reprendre le duel</b><small>Contre ${ech(g.adversaire?.nom || 'un robot')}. Tout est resté en place.</small></span></button>` : ''}
        <button class="deck-choisi ${d.classe}" data-va="decks"><img src="${srcPortrait(portrait(d.classe, s))}" alt=""><span><b>${ech(d.nom)}</b><small>${pb.length ? ech(pb[0]) : `${ech(CLASSE(d.classe).court)}, ${d.cartes.length} cartes`}</small></span><u>Changer</u></button>
        <div data-appel>${htmlRecherche() || (enLigne && ligne.etat !== 'compte' ? `<button class="bouton bouton--flamme bouton--grand large" data-chercher${ligne.etat === 'pret' && !pb.length ? '' : ' disabled'}>Chercher un duel</button>` : `<button class="bouton bouton--flamme bouton--grand large" data-va="entrainement">Affronter un robot</button>`)}</div>
        <div class="paire"><button class="bouton" data-va="campagne"><span>Campagne<small>${resumeCampagne(s)}</small></span></button><button class="bouton" data-va="descente"><span>Descente<small>${!descenteOuverte(s) ? "Au bout de l'histoire" : rec ? 'Ton record : étage ' + rec : 'Le puits est ouvert'}</small></span></button>
        ${enLigne ? `<button class="bouton" data-va="entrainement"><span>S'entraîner<small>Contre un robot</small></span></button><button class="bouton" data-va="ami"><span>Défier un ami<small>Avec un code</small></span></button>` : ''}</div>
      </section>
      <nav class="pied-nav" aria-label="Le reste du Lazaret"><a role="button" tabindex="0" data-va="collection">${dues ? `<i class="avis">${dues}</i>` : ''}${ico('collection')}Collection</a><a role="button" tabindex="0" data-va="decks">${ico('deck')}Decks</a><a role="button" tabindex="0" data-va="cercueils">${nc ? `<i class="avis">${nc}</i>` : ''}${ico('cercueil')}Cercueils</a><a role="button" tabindex="0" data-va="profil">${ico('profil')}Profil</a></nav></main>`);
    fin?.(); fin = decor(el.querySelector('.decor'), 'decor-accueil');
  };
  let fin = null; dessiner();
  el.onclick = async e => {
    if (e.target.closest('[data-quetes]')) return (await import('./quetes.js')).ouvrirQuetes(dessiner);
    if (e.target.closest('[data-reprendre]')) return aller('partie', { ...partieGardee(), reprise: true });
    if (e.target.closest('[data-chercher]')) { chercher(); return; } if (e.target.closest('[data-annuler]')) return annuler();
    const b = e.target.closest('[data-va]'); if (b) aller(b.dataset.va);
  };
  el.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('a[data-va]')) { e.preventDefault(); aller(e.target.dataset.va); } };
  const maj = () => { const z = el.querySelector('[data-appel] .recherche'), h = htmlRecherche(); if (z && h) { const t = document.createElement('div'); t.innerHTML = h; z.querySelector('span').innerHTML = t.querySelector('span').innerHTML; } else dessiner(); };
  recherche.ecoutes.add(maj); ligne.ecoutes.add(dessiner);
  if (S().etape < 2) import('./lecons.js').then(m => { if (el.isConnected) m.proposerLecons(); });
  return { fermer() { fin?.(); recherche.ecoutes.delete(maj); ligne.ecoutes.delete(dessiner); } };
}
