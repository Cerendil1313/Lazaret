// Réglages : son, vitesse, animations, compte, copie de la sauvegarde.
import { ech, ico, poser, decor, barre, couche, demander, dire, sons } from '../outils.js';
import { S, changer, coffre, ligne } from '../etat.js';
import { Coffre, neuve, avancement } from '../sauvegarde.js';
import { copier } from './collection.js';
import { aller, retour, maison } from '../routeur.js';

const VITESSES = [[0.7, 'Lente'], [1, 'Normale'], [1.6, 'Rapide']];
export default function (el) {
  const dessiner = () => {
    const r = S().reglages, b = sons.reglages, curseur = (k, t) => `<label class="curseur"><span>${t}</span><input type="range" min="0" max="100" value="${Math.round(b[k] * 100)}" data-vol="${k}" aria-label="${t}"><b>${Math.round(b[k] * 100)}</b></label>`;
    poser(el, `<main class="ecran reglages"><div class="decor decor--sombre"></div>${barre('Réglages')}<div class="colonne">
      <h2 class="intertitre">Son</h2>${curseur('effets', 'Bruits')}${curseur('ambiance', 'Ambiance')}<button class="interrupteur" role="switch" aria-checked="${!b.coupe}" data-son><span>Son du jeu</span><i></i></button>
      <h2 class="intertitre">Vitesse des duels</h2><div class="trio">${VITESSES.map(([v, t]) => `<button class="puce" data-vitesse="${v}" aria-pressed="${r.vitesse === v}">${t}</button>`).join('')}</div>
      <button class="interrupteur" role="switch" aria-checked="${!!r.calme}" data-calme><span>Animations réduites<small>Moins de mouvement, moins de batterie.</small></span><i></i></button>
      <h2 class="intertitre">Le jeu</h2><button class="nouvelle" data-va="regles">${ico('info')}<span><b>Règles et mots-clés</b></span>${ico('suivant')}</button><button class="nouvelle" data-lecons>${ico('lanterne')}<span><b>Les trois leçons</b></span>${ico('suivant')}</button><claude-share hidden class="partage"><button class="bouton bouton--etain">Inviter quelqu’un dans le Lazaret</button></claude-share>
      ${ligne.etat === 'compte' || ligne.joueur ? `<button class="nouvelle" data-va="compte">${ico('profil')}<span><b>${ligne.joueur ? ech(ligne.joueur.pseudo) : 'Entrer en ligne'}</b><small>${ligne.joueur ? 'Ta progression est gardée en ligne.' : 'Classement, matchs, progression sur tous tes appareils.'}</small></span>${ico('suivant')}</button>` : ''}
      <h2 class="intertitre">Ta progression<small>${coffre.st.memoire ? "Cet appareil refuse de garder les données : copie ta sauvegarde avant de partir." : coffre.etat === 'ligne' ? 'Gardée sur cet appareil et en ligne.' : 'Gardée sur cet appareil.'}</small></h2><div class="paire"><button class="bouton bouton--etain" data-exporter>Copier</button><button class="bouton bouton--etain" data-importer>Reprendre</button></div><button class="lien" data-effacer>Tout effacer et recommencer</button>
      <p class="discret petit centre">LAZARET, première version. Aucun achat, aucune publicité.</p></div></main>`); fin?.(); fin = decor(el.querySelector('.decor'), 'decor-collection');
  };
  let fin = null; dessiner();
  el.oninput = e => { const i = e.target.closest('[data-vol]'); if (!i) return; sons.regler({ [i.dataset.vol]: i.value / 100 }); i.nextElementSibling.textContent = i.value; }; el.onchange = e => { if (e.target.dataset?.vol === 'effets') sons.jouer('pose'); };
  el.onclick = async e => {
    const q = s => e.target.closest(s); if (q('[data-retour]')) return retour(); if (q('[data-va]')) return aller(q('[data-va]').dataset.va); if (q('[data-lecons]')) return (await import('./lecons.js')).proposerLecons();
    if (q('[data-son]')) { sons.couper(); return dessiner(); } if (q('[data-vitesse]')) { changer(s => { s.reglages.vitesse = +q('[data-vitesse]').dataset.vitesse; }); return dessiner(); }
    if (q('[data-calme]')) { changer(s => { s.reglages.calme = s.reglages.calme ? 0 : 1; }); document.documentElement.classList.toggle('est-calme', !!S().reglages.calme); return dessiner(); }
    if (q('[data-exporter]')) return copier(coffre.exporter(), 'Sauvegarde copiée : garde-la dans un message ou une note');
    if (q('[data-importer]')) { const c = couche(`<form class="panneau question"><h2 class="titre-3">Reprendre une sauvegarde</h2><textarea class="champ" rows="5" placeholder="Colle ici le texte copié" aria-label="Sauvegarde"></textarea><button class="bouton bouton--flamme">Reprendre</button><button type="button" class="lien" data-fermer>Annuler</button></form>`, { titre: 'Reprendre une sauvegarde' }); c.el.querySelector('form').onsubmit = async x => { x.preventDefault(); const N = Coffre.lireExport(c.el.querySelector('textarea').value); if (!N) return dire("Ce texte n'est pas une sauvegarde du Lazaret", { grave: true }); c.fermer(); if (avancement(N) < avancement(S()) && !await demander({ titre: 'Elle est moins avancée', texte: 'La sauvegarde collée est en retard sur celle-ci. La prendre quand même ?', oui: 'La prendre', non: 'Garder la mienne', grave: true })) return; coffre.remplacer({ ...N, proprio: S().proprio }); coffre.programmer(); dire('Progression reprise', { icone: 'coche' }); maison(); }; return; }
    if (q('[data-effacer]') && await demander({ titre: 'Tout effacer ?', texte: 'Cartes, decks, campagne, Oboles : tout repart de zéro. On ne revient pas en arrière.', oui: 'Tout effacer', non: 'Garder', grave: true })) { const s = neuve({ graine: Math.floor(Math.random() * 2147483647), maintenant: Date.now() }); s.proprio = S().proprio; coffre.ecrire('lazaret.partie', null); coffre.remplacer(s); location.reload(); }
  };
  return { fermer() { fin?.(); } };
}
