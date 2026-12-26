// Défier un ami : l'un ouvre une table et donne son code, l'autre le tape. Match amical : aucun LP en jeu.
import { ech, ico, poser, decor, barre, dire, MAT } from '../outils.js';
import { ligne, S } from '../etat.js';
import { deckChoisi } from '../economie.js';
import { recherche, chercher, annuler } from '../recherche.js';
import { aller, retour } from '../routeur.js';
import { copier } from './collection.js';

export default function (el) {
  const dessiner = () => {
    const attend = recherche.etat === 'cherche' && recherche.genre === 'amical', d = deckChoisi(S()), pret = ligne.etat === 'pret', saisi = el.querySelector('input')?.value || ''; if (el.querySelector('input') && document.activeElement === el.querySelector('input') && !attend) return;
    poser(el, `<main class="ecran ami"><div class="decor decor--sombre"></div>${barre('Défier un ami')}<div class="colonne">
      ${!pret ? `<p class="regle">${ico('reseau')}<span>${ligne.etat === 'compte' ? 'Il te faut un compte pour jouer à deux.' : "Tu n'es pas en ligne pour l'instant."}</span></p>${ligne.etat === 'compte' ? '<button class="bouton bouton--flamme" data-va="compte">Entrer en ligne</button>' : ''}`
    : attend ? `<h2 class="intertitre centre">${recherche.code ? 'Donne ce code à ton ami' : 'On dresse la table'}</h2>${recherche.code ? `<p class="code-table" aria-label="Code ${ech(recherche.code)}">${[...recherche.code].map(x => `<b>${ech(x)}</b>`).join('')}</p><div class="paire"><button class="bouton" data-copier>Copier</button><button class="bouton" data-partager>Envoyer</button></div>` : ''}<div class="recherche bande" role="status"><img src="${MAT}lanterne-allumee.webp" alt=""><span><b>On attend ton ami</b><small>La table s'ouvre dès qu'il arrive.</small></span><button class="lien" data-annuler>Annuler</button></div>`
    : `<p class="discret">Tu joues ${ech(d.nom)}. Aucun LP en jeu.</p><button class="bouton bouton--flamme bouton--grand" data-ouvrir>Ouvrir une table</button><h2 class="intertitre">Ou rejoins la sienne</h2><form class="rejoindre"><input class="champ" name="c" maxlength="6" placeholder="CODE" aria-label="Code de la table" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${ech(saisi)}"><button class="bouton">Rejoindre</button></form>`}<claude-share hidden class="partage"><button class="bouton bouton--etain">Inviter quelqu’un dans le Lazaret</button></claude-share></div></main>`);
    fin?.(); fin = decor(el.querySelector('.decor'), 'decor-collection');
  };
  let fin = null; dessiner(); recherche.ecoutes.add(dessiner); ligne.ecoutes.add(dessiner);
  el.onclick = async e => { const q = s => e.target.closest(s); if (q('[data-retour]')) { if (recherche.genre === 'amical') annuler(); return retour(); } if (q('[data-va]')) return aller(q('[data-va]').dataset.va); if (q('[data-ouvrir]')) return chercher({ code: '' }); if (q('[data-annuler]')) return annuler(); if (q('[data-copier]')) return copier(recherche.code, 'Code copié');
    if (q('[data-partager]')) { const t = `Je t'attends à la table ${recherche.code} dans LAZARET.`; if (navigator.share) try { await navigator.share({ text: t }); return; } catch { return; } copier(t, 'Message copié'); } };
  el.onsubmit = e => { e.preventDefault(); const c = e.target.c.value.trim().toUpperCase(); if (c.length < 4) return dire('Le code fait cinq signes', { grave: true }); e.target.c.blur(); chercher({ code: c }); };
  return { fermer() { fin?.(); recherche.ecoutes.delete(dessiner); ligne.ecoutes.delete(dessiner); if (recherche.genre === 'amical') annuler(); } };
}
