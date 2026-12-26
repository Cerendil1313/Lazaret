// Les règles, en clair, et le lexique des mots-clés. Le lexique s'ouvre aussi par-dessus un duel.
import { ech, ico, poser, decor, barre, couche, CLASSE } from '../outils.js';
import { retour } from '../routeur.js';
import { MOTS_CLES, HEROS, remplir } from '../../moteur/cartes.js';
import { AUTRES, CHAPITRES } from '../textes-regles.js';
import { MOTS } from '../../da/carte.js';

const mot = ([ic, nom, t]) => `<p class="mot">${ico(ic)}<b>${ech(nom)}</b> ${ech(t)}</p>`;
const listeMots = () => Object.entries(MOTS_CLES).map(([id, m]) => mot([MOTS[id]?.icone || id, m.nom, m.texte])).join('');

/** le lexique par-dessus n'importe quel écran */
export const lexique = () => couche(`<div class="panneau feuille"><h2 class="titre-3">Mots-clés</h2><div class="feuille__corps">${listeMots()}<h3 class="intertitre">Les mots de la table</h3>${AUTRES.map(mot).join('')}</div><button class="bouton bouton--flamme" data-fermer>Fermer</button></div>`, { titre: 'Mots-clés' });

export default function (el) {
  poser(el, `<main class="ecran regles"><div class="decor decor--sombre"></div>${barre('Règles')}<div class="colonne">
    ${CHAPITRES.map(([ic, t, x]) => `<section class="chapitre">${ico(ic)}<div><h2>${ech(t)}</h2><p>${ech(x)}</p></div></section>`).join('')}
    <h2 class="intertitre">Les pouvoirs</h2>${Object.values(HEROS).map(h => `<p class="mot">${ico(h.pouvoir.id)}<b>${ech(h.pouvoir.nom)}</b> (${ech(CLASSE(h.classe).court)}, ${h.pouvoir.cout} mana). ${ech(remplir(h.pouvoir.texte, h.pouvoir.v))}</p>`).join('')}
    <h2 class="intertitre">Les ${Object.keys(MOTS_CLES).length} mots-clés</h2>${listeMots()}<h2 class="intertitre">Les mots de la table</h2>${AUTRES.map(mot).join('')}</div></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-collection'); el.querySelector('[data-retour]').onclick = () => retour(); return { fermer: fin };
}
