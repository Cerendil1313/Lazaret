// Les trois leçons du prologue : proposées au premier lancement, puis retrouvées depuis la Campagne et les Règles.
import { ech, ico, couche } from '../outils.js';
import { S, changer } from '../etat.js';
import { aller } from '../routeur.js';
import { RENCONTRES, configRencontre } from '../../moteur/campagne.js';
import { deckChoisi } from '../economie.js';

export const LECONS = Object.values(RENCONTRES).filter(r => r.lecon).sort((a, b) => a.ordre - b.ordre);
export const leconSuivante = () => LECONS.find(r => !S().campagne.faites[r.id]) || null;
export function lancerLecon(id, options) {
  const r = RENCONTRES[id], classe = S().campagne.classe || deckChoisi(S()).classe, graine = 1 + Math.floor(Math.random() * 2147483646);
  return aller('partie', { genre: 'campagne', niveau: 0, config: configRencontre(id, { classe, graine }), adversaire: { nom: r.nom, court: r.nom, sousTitre: `Leçon ${r.ordre} sur 3`, portrait: id }, toi: { nom: 'Toi', portrait: 'heros-' + classe }, ctx: { rencontre: id, lecon: 1, classe } }, options);
}
export function proposerLecons(surRefus) {
  const premier = S().etape < 2, finir = () => changer(s => { s.etape = 2; });
  const c = couche(`<div class="panneau question lecons"><h2 class="titre-2">${premier ? 'Trois leçons ?' : 'Les leçons'}</h2><p>${premier ? "Trois combats courts pour apprendre la table, les morts et la Brume. Chacun t'ouvre la porte d'un autre ordre, avec son deck." : 'Tu peux les refaire quand tu veux.'}</p>
    <div class="quetes">${LECONS.map((r, i) => { const f = S().campagne.faites[r.id], ferme = i > 0 && !S().campagne.faites[LECONS[i - 1].id] && !f; return `<button class="nouvelle" data-l="${r.id}"${ferme ? ' disabled' : ''}>${ico(f ? 'coche' : ferme ? 'verrou' : ['assaut', 'cadavre', 'brume'][i])}<span><b>${ech(r.nom)}</b><small>${['Poser, attaquer, passer', 'Les morts et ton pouvoir', 'La Brume, la pioche, la saignée'][i]}</small></span></button>`; }).join('')}</div>
    <button class="bouton bouton--flamme bouton--grand" data-go>${premier ? 'Commencer' : leconSuivante() ? 'Continuer' : 'Refaire la première'}</button><button class="lien" data-non>${premier ? 'Je connais déjà' : 'Fermer'}</button></div>`, { fermable: !premier, titre: 'Leçons' });
  c.el.onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l || (e.target.closest('[data-go]') ? (leconSuivante() || LECONS[0]).id : null); if (l) { finir(); c.fermer(); lancerLecon(l); } else if (e.target.closest('[data-non]')) { finir(); c.fermer(); surRefus?.(); } };
}
