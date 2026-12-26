// Un duel contre un robot, quelle que soit son origine (entraînement, campagne, Descente). La partie est gardée à chaque coup.
// params : { genre, config, niveau, adversaire, toi, ctx, actions?, reprise? }  → à la fin : écran 'fin'
import { ech, ico, habiller, couche, decorDuel, sons } from '../outils.js';
import { S, changer, garderPartie, garderDerniere } from '../etat.js';
import { aller, surRetour } from '../routeur.js';
import { Duel } from '../duel/duel.js';
import { PartieLocale } from '../duel/meneurs.js';
import { affichage, RENCONTRES } from '../../moteur/campagne.js';
import { infosMods } from '../../moteur/descente.js';
import { creerFx } from '../../da/fx.js';
import { animerFinitions } from '../../da/finitions.js';
import { lexique } from './regles.js';
import { lanterneDe } from '../parures.js';
import { bulle } from '../bulle.js';
import { rafraichirPastille } from '../recherche.js';
import { srcPortrait, portrait } from '../outils.js';

/** options communes à tous les duels, en ligne comme contre un robot */
export function optionsDuel(plus = {}) {
  let arret = null;
  return { vitesse: S().reglages.vitesse || 1, decor: decorDuel('decor-plateau'), habiller, creerFx, sons, affichage, animerFinitions: z => { arret?.(); arret = z ? animerFinitions(z) : null; }, figerFinitions: () => { arret?.(); arret = null; }, ...plus };
}
/** menu de pause ; `quitter` : { texte, sur, f } */
export function menuDuel(d, { quitter, note = '' }) {
  const mods = infosMods(d.g.etat), R = RENCONTRES[d.g.etat.rencontre?.id || d.g.etat.rencontre];
  const r = S().reglages, v = { 1: 'normale', 1.6: 'rapide', 0.7: 'lente' };
  const c = couche(`<div class="panneau menu-duel"><h2 class="titre-3">Pause</h2>${note ? `<p class="discret petit">${ech(note)}</p>` : ''}
    <button class="bouton bouton--flamme" data-fermer>Reprendre</button><button class="bouton" data-m="journal">Journal du match</button>${R ? '<button class="bouton" data-m="rencontre">La règle de ce combat</button>' : ''}<button class="bouton" data-m="regles">Règles et mots-clés</button>${mods.length ? `<button class="bouton" data-m="mods">Reliques et règles du lieu</button>` : ''}
    <div class="paire"><button class="bouton bouton--etain" data-m="son">${ico(sons.reglages.coupe ? 'son-coupe' : 'son')}<span>Son</span></button><button class="bouton bouton--etain" data-m="vitesse"><span>Vitesse<small>${v[r.vitesse] || 'normale'}</small></span></button></div>
    <button class="bouton bouton--cire" data-m="quitter">${ech(quitter.texte)}</button></div>`, { titre: 'Pause' });
  c.el.onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
    if (m === 'journal') { c.fermer(); d.ouvrirJournal(); } else if (m === 'regles') lexique();
    else if (m === 'rencontre') couche(`<div class="panneau question"><h2 class="titre-3">${ech(R.nom)}</h2><p>${ech(R.regle)}</p>${R.astuce ? `<p class="ambiance">${ech(R.astuce)}</p>` : ''}<button class="bouton bouton--flamme" data-fermer>Reprendre</button></div>`, { titre: R.nom });
    else if (m === 'mods') couche(`<div class="panneau feuille"><h2 class="titre-3">Ici, ce soir</h2><div class="feuille__corps"><div class="quetes">${mods.map(x => `<div class="nouvelle${x.type === 'relique' ? '' : ' est-maudite'}">${ico(x.type === 'relique' ? 'embleme' : 'terreur')}<span><b>${ech(x.nom)}</b><small>${ech(x.texte)}</small></span></div>`).join('')}</div></div><button class="bouton" data-fermer>Fermer</button></div>`, { titre: 'Reliques' });
    else if (m === 'son') { const x = sons.couper(); b.querySelector('.ico').outerHTML = ico(x ? 'son-coupe' : 'son'); }
    else if (m === 'vitesse') { const l = [1, 1.6, 0.7], n = l[(l.indexOf(r.vitesse) + 1) % 3]; changer(s => { s.reglages.vitesse = n; }); d.vitesse = n; b.querySelector('small').textContent = v[n]; }
    else if (m === 'quitter') { if (b.dataset.sur) { c.fermer(); quitter.f(); } else { b.dataset.sur = 1; b.textContent = quitter.sur; } }
  };
}

export default function (el, p) {
  if (p.genre === 'essai') p.reprise = true;      // rejoué depuis l'Autopsie : ni gardé, ni crédité
  const memoire = g => p.genre !== 'essai' && garderPartie({ genre: p.genre, niveau: p.niveau, deck: p.deck, config: p.config, adversaire: p.adversaire, toi: p.toi, ctx: p.ctx, actions: g.actions });
  const moi = p.moi || 0, g = new PartieLocale({ config: p.config, moi, niveau: p.niveau, actions: p.actions || [], surSauver: memoire }); if (!p.reprise) memoire(g);
  if (g.etat.fin) { garderPartie(null, p.genre); g.fermer(); setTimeout(() => aller('fin', { ...p, actions: g.actions, resultat: { vainqueur: g.etat.fin.gagnant, raison: g.etat.fin.raison }, neuf: true }, { remplacer: true })); return {}; }
  const menu = d => menuDuel(d, { note: `${p.adversaire?.nom || ''}, ${(p.adversaire?.sousTitre || '').toLowerCase()}`, quitter: { texte: 'Abandonner', sur: 'Vraiment abandonner ?', f: () => g.abandonner() } });
  const d = new Duel({ racine: el, meneur: g, adversaire: p.adversaire, toi: p.toi, options: optionsDuel({ surMenu: menu, surLecon: (e, x) => bulle(x, e) }) }); habiller(el); lanterneDe(el, S().cosmetiques.lanterne); rafraichirPastille();
  const por = el.querySelector('.heros--moi .heros__portrait img'); if (por) por.src = srcPortrait(portrait(p.config.joueurs[moi].classe, S()));
  const libre = surRetour(() => menu(d)); globalThis.LAZARET_ESSAI?.(d, g);   // crochet des essais automatiques, absent en jeu
  // la première bulle d'une leçon naît avec la partie, avant tout évènement
  if (p.ctx?.lecon && !g.actions.length) (async () => { for (const k of Object.keys(g.etat.mods[0].d)) if (k.startsWith('b_')) await bulle(d, RENCONTRES[p.ctx.rencontre].etapes[k.slice(2)]); })();
  d.sur('lexique', () => lexique());
  d.sur('fini', r => { garderPartie(null, p.genre); const x = { config: p.config, actions: g.actions, moi, genre: p.genre, adversaire: p.adversaire, toi: p.toi, resultat: { vainqueur: r.vainqueur, raison: r.raison } }; if (p.genre !== 'essai') garderDerniere(x); aller('fin', { ...x, niveau: p.niveau, deck: p.deck, ctx: p.ctx, neuf: true }, { remplacer: true }); });
  return { fermer() { libre(); d.fermer(); g.c.fermer(); g.fermer(); } };
}
