// L'Autopsie : les coups qui ont fait basculer le match, la table à cet instant, et la possibilité de rejouer de là.
// params : { config, actions, moi, adversaire, toi } ; sans params : le dernier match terminé
import { ech, ico, poser, habiller, decor, couche, sons, srcPortrait, portrait } from '../outils.js';
import { S, derniere } from '../etat.js';
import { aller, retour } from '../routeur.js';
import { optionsDuel } from './partie.js';
import { Duel } from '../duel/duel.js';
import { Cerveau } from '../duel/meneurs.js';
import { rejouer } from '../../moteur/moteur.js';
import '../../moteur/campagne.js';
import '../../moteur/descente.js';

/** une table figée, dans la forme qu'attend le Duel */
const fige = (etat, moi, config) => ({ etat, moi, config, attendus: [], aMoi: false, proposer: () => false, pret() {}, sur: () => () => {} });
/** les places dont parle un coup : [{ j, i }], et la carte de la main */
function places(a) { const l = []; if (a.t === 'jouer') { if (a.e !== undefined) l.push({ j: a.j, i: a.e }); if (a.x?.e >= 0) l.push({ j: a.x.j, i: a.x.e }); } else if (a.t === 'pouvoir') l.push({ j: a.x.j, i: a.x.e }); else if (a.t === 'glisser') l.push({ j: a.j, i: a.e }, { j: a.j, i: a.v }); else if (a.t === 'assaut') for (const i of a.q) l.push({ j: a.j, i }); return l; }

export default async function (el, p) {
  if (!p.config) Object.assign(p, derniere() || {}); if (!p.config) { setTimeout(retour); return {}; }
  poser(el, `<main class="ecran autopsie-ecran"><div class="decor decor--sombre"></div><header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">Autopsie</h1><span class="avoir petit" data-justesse></span></header><div class="autopsie-table"><div class="autopsie-scene"></div></div><section class="autopsie-texte"><div class="attente-lame">${ico('autopsie')}<p>On rouvre le match.</p></div></section></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-collection'), scene = el.querySelector('.autopsie-scene'), texte = el.querySelector('.autopsie-texte'), moi = p.moi || 0; let R = null, n = 0, d = null, voir = 'mieux', grand = null; const cerveau = new Cerveau();
  const fermerTable = () => { d?.fermer(); d = null; };
  /** dessine la table telle qu'elle était, et marque les places du coup choisi */
  function table(cible, c, taille) {
    const E = rejouer(p.config, p.actions.slice(0, c.rang), { muet: true }), x = new Duel({ racine: cible, meneur: fige(E, moi, p.config), adversaire: p.adversaire || {}, toi: { ...(p.toi || {}), nom: 'Toi' }, options: optionsDuel({ lecture: true, creerFx: null, sons: null, surMenu: () => {} }) }); habiller(cible); document.documentElement.classList.remove('en-duel'); if (taille) document.documentElement.classList.add('en-duel');
    const por = cible.querySelector('.heros--moi .heros__portrait img'); if (por) por.src = srcPortrait(portrait(p.config.joueurs[moi].classe, S())); x.d.querySelector('[data-acte=menu]')?.remove(); return x;
  }
  function marquer() {
    if (!d) return; const c = R.coups[n]; d.d.querySelectorAll('.est-coup, .est-coup-mieux').forEach(e => e.classList.remove('est-coup', 'est-coup-mieux')); const a = voir === 'mieux' ? c.mieux : c.joue, cl = voir === 'mieux' ? 'est-coup-mieux' : 'est-coup';
    for (const { j, i } of places(a)) d.fosses[j][i].classList.add(cl); if (a.n !== undefined) d.d.querySelector(`.main .carte[data-n="${a.n}"]`)?.classList.add(cl); if (a.t === 'assaut') d.d.querySelector('.assaut')?.classList.add(cl); if (a.t === 'pouvoir') d.d.querySelector('.pouvoir')?.classList.add(cl); if (a.t === 'passer') d.d.querySelector('.passer')?.classList.add(cl);
  }
  function dessiner() {
    const c = R.coups[n]; fermerTable();
    poser(texte, `<div class="autopsie-pas"><button class="rond" aria-label="Coup précédent" data-pas="-1"${n ? '' : ' disabled'}>${ico('retour')}</button><p>Manche ${c.manche}<small>${c.gagnant ? 'Le match se jouait là' : `${c.perte} % de chances perdues`}${R.coups.length > 1 ? `, coup ${n + 1} sur ${R.coups.length}` : ''}</small></p><button class="rond" aria-label="Coup suivant" data-pas="1"${n < R.coups.length - 1 ? '' : ' disabled'}>${ico('suivant')}</button></div>
      <button class="verdict est-joue" data-voir="joue" aria-pressed="${voir === 'joue'}">${ico('historique')}<span>${ech(c.phraseJoue)}</span></button><button class="verdict est-mieux" data-voir="mieux" aria-pressed="${voir === 'mieux'}">${ico('lanterne')}<span>${ech(c.phraseMieux)}</span></button><p class="recit">${ech(c.pourquoi)}</p>
      <div class="paire"><button class="bouton" data-grand>Voir la table</button><button class="bouton bouton--flamme" data-rejouer>Rejouer d'ici</button></div>`); ajuster();
  }
  /** la table entière, réduite pour tenir au-dessus du texte ; sur un téléphone couché, elle serait illisible : app.css la cache, et on ne la dessine pas */
  function ajuster() { const b = el.querySelector('.autopsie-table'); if (!R?.coups.length || !b?.clientHeight) return; if (!d) { d = table(scene, R.coups[n]); marquer(); } const W = innerWidth, H = innerHeight, k = Math.min(b.clientWidth / W, b.clientHeight / H); Object.assign(scene.style, { width: W + 'px', height: H + 'px', transform: `translate(-50%, 0) scale(${k})` }); }
  addEventListener('resize', ajuster);
  function agrandir() { const c = couche('<div class="autopsie-plein"></div>', { classe: 'couche-pleine', titre: 'La table', surFermer: () => { grand?.fermer(); grand = null; document.documentElement.classList.remove('en-duel'); } }), z = c.el.querySelector('.autopsie-plein'), avant = d; grand = table(z, R.coups[n], true); d = grand; marquer(); d = avant; c.el.insertAdjacentHTML('beforeend', '<button class="bouton bouton--etain autopsie-fermer" data-fermer>Fermer</button>'); }
  /** reprend le match à cet instant ; un robot remplace l'adversaire, et c'est annoncé */
  function rejouerIci() { const c = R.coups[n], nom = p.config.joueurs[1 - moi].nom; aller('partie', { genre: 'essai', niveau: 1, moi, config: p.config, actions: p.actions.slice(0, c.rang), adversaire: { ...(p.adversaire || {}), nom: nom, court: nom.split(' ')[0], sousTitre: 'Robot, à la place de ton adversaire' }, toi: { nom: 'Toi' }, essai: 1 }); }
  el.onclick = e => { const q = s => e.target.closest(s); if (q('[data-retour]')) return retour(); if (!R?.coups.length) return; let b; if ((b = q('[data-pas]'))) { n = Math.max(0, Math.min(R.coups.length - 1, n + +b.dataset.pas)); voir = 'mieux'; sons.jouer('retourne'); return dessiner(); } if ((b = q('[data-voir]'))) { voir = b.dataset.voir; el.querySelectorAll('[data-voir]').forEach(x => x.setAttribute('aria-pressed', x.dataset.voir === voir)); return marquer(); } if (q('[data-grand]') || q('.autopsie-table')) return agrandir(); if (q('[data-rejouer]')) return rejouerIci(); };
  cerveau.demander({ t: 'autopsie', config: p.config, actions: p.actions, moi }).then(r => {
    if (!el.isConnected) return; R = r; el.querySelector('[data-justesse]').textContent = r.justesse + ' % de coups justes';
    if (r.coups.length) return dessiner(); const E = rejouer(p.config, p.actions, { muet: true }); el.querySelector('.autopsie-table').remove(); poser(texte, `<div class="colonne milieu"><p class="titre-2 centre">Rien à recoudre</p><p class="recit centre">${E.fin?.gagnant === moi ? "Aucun coup de ce match n'aurait nettement gagné à être changé. Tu l'as tenu du début à la fin." : "Tes coups étaient bons. Cette fois, ce sont les cartes qui ont parlé."}</p><button class="bouton bouton--flamme bouton--grand" data-retour>Refermer</button></div>`);
  }).catch(x => { console.error(x); if (el.isConnected) poser(texte, `<div class="colonne milieu"><p class="recit centre">Ce match ne se laisse pas rouvrir.</p><button class="bouton" data-retour>Refermer</button></div>`); });
  return { fermer() { removeEventListener('resize', ajuster); grand?.fermer(); fermerTable(); cerveau.fermer(); document.documentElement.classList.remove('en-duel'); fin(); } };
}
