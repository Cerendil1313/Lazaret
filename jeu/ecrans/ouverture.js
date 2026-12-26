// Ouvrir un Cercueil : briser le sceau, retourner les cinq cartes. Le tirage est fait et rangé dès que le sceau cède.
import { ech, ico, poser, habiller, decor, sons, calme, carteHTML, fiche, MAT, FINITIONS } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import { carteDos } from '../parures.js';
import { choisirOrdre } from './cercueils.js';
import { aller, retour, surRetour } from '../routeur.js';
import { CARTES } from '../../moteur/cartes.js';
import { creerFx } from '../../da/fx.js';
import { animerFinitions } from '../../da/finitions.js';

const note = r => { const max = X.maxCopies(r.id); return r.finitionNouvelle && r.finition === 'maudite' ? '<b>Finition maudite</b>' : r.nouvelle ? `<b>Nouvelle</b>${r.finition !== 'normale' ? ', ' + FINITIONS[r.finition].toLowerCase() : ''}` : r.cendres ? `${max > 1 ? 'Déjà deux' : 'Déjà à toi'}, +${r.cendres} Cendres` : r.finitionNouvelle ? `<b>Finition ${FINITIONS[r.finition].toLowerCase()}</b>` : 'Second exemplaire'; };
export default function (el, p) {
  const T = X.PROGRESSION.cercueils; let l = null, arret = null;
  poser(el, `<main class="ecran ouverture"><div class="decor" data-a></div><div class="decor decor--ouvert" data-b></div>
    <header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">${ech(T[p.type].nom)}</h1><span class="avoir"><img src="${MAT}cercueil.webp" alt="Cercueils restants"><span data-reste></span></span></header>
    <button class="sceau-cercueil" aria-label="Briser le sceau" data-muet><img src="${MAT}sceau-embleme.webp" alt=""></button><section class="tirage" aria-label="Les cinq cartes"></section><footer class="ouverture__pied"></footer><canvas class="toile-fx"></canvas></main>`);
  const $ = q => el.querySelector(q), scene = $('.ouverture'), tirage = $('.tirage'), pied = $('.ouverture__pied'), fins = [decor($('[data-a]'), 'decor-cercueil-ferme'), decor($('[data-b]'), 'decor-cercueil-ouvert')]; let fx = null; if (!calme()) try { fx = creerFx($('.toile-fx')); } catch { /* sans effets */ }
  const reste = () => { $('[data-reste]').textContent = S().cercueils[p.type]; };
  function fermer() { arret?.(); arret = null; l = null; scene.classList.remove('est-ouvert'); tirage.innerHTML = ''; reste(); pied.innerHTML = `<p class="titre-3">Brise le sceau</p><p class="discret petit">${ech(T[p.type].texte)}</p>`; }
  function briser() {
    if (l || !S().cercueils[p.type]) return; sons.reveiller(); sons.jouer('cercueil'); l = changer(s => X.ouvrirCercueil(s, p.type, { classe: p.classe })); if (!l) return; reste();
    const belle = CARTES[l[4].id].rarete; try { const [x, y] = fx.centre($('.sceau-cercueil')); fx.cercueil(x, y, belle); } catch { /* sans effets */ } scene.classList.add('est-ouvert'); pied.innerHTML = ''; navigator.vibrate?.(30); setTimeout(etaler, calme() ? 200 : 900);
  }
  function etaler() {
    if (!el.isConnected || !l) return; const dos = S().cosmetiques.dos;
    tirage.innerHTML = l.map((r, i) => `<button class="tirage__carte" data-i="${i}" data-muet data-rarete="${CARTES[r.id].rarete}" aria-label="Retourner la carte"><span class="tirage__pivot"><span class="face-dos">${carteDos(dos)}</span><span class="face-carte">${carteHTML(fiche(r.id), { taille: 'main', finition: r.finition, presse: true })}</span></span><span class="tirage__note">${note(r)}</span></button>`).join(''); habiller(tirage); try { fx?.regler({ unite: $('.tirage__carte').offsetWidth * .72 }); } catch { /* sans effets */ }
    pied.innerHTML = '<button class="bouton" data-tout>Tout retourner</button>';
  }
  function retourner(e) {
    const r = l[+e.dataset.i]; if (e.classList.contains('est-retournee')) return import('./fiche-carte.js').then(m => m.ouvrirFiche(r.id)); e.classList.add('est-retournee'); const ra = CARTES[r.id].rarete; e.setAttribute('aria-label', fiche(r.id).nom); sons.jouer('retourne');
    setTimeout(() => { try { fx?.carte(...fx.centre(e), ra, r.finition); } catch { /* sans effets */ } sons.jouer(ra === 'legendaire' ? 'legendaire' : ra === 'commune' ? 'pose' : 'pose-' + ra); if (ra === 'legendaire') navigator.vibrate?.([20, 40, 60]); }, 300);
    if (tirage.querySelector('.tirage__carte:not(.est-retournee)')) return; arret = animerFinitions(tirage, { regime: 'grille' });
    pied.innerHTML = `<div class="paire" style="width:min(100%,380px)">${S().cercueils[p.type] ? '<button class="bouton bouton--flamme" data-encore>Encore un</button>' : '<button class="bouton bouton--flamme" data-retour>Terminer</button>'}<button class="bouton" data-coll>Collection</button></div>`;
  }
  const quitter = () => { rendre(); retour(); }, rendre = surRetour(() => { if (l && tirage.querySelector('.tirage__carte:not(.est-retournee)')) return tout(); quitter(); }), tout = () => { [...tirage.querySelectorAll('.tirage__carte:not(.est-retournee)')].forEach((e, i) => setTimeout(() => { if (e.isConnected && !e.classList.contains('est-retournee')) retourner(e); }, i * (calme() ? 60 : 420))); const b = pied.querySelector('[data-tout]'); if (b) b.disabled = true; };
  el.onclick = e => { const q = s => e.target.closest(s); if (q('[data-retour]')) return quitter(); if (q('.sceau-cercueil')) return briser(); if (q('[data-tout]')) return tout(); if (q('[data-encore]')) { if (T[p.type].classeAuChoix) return choisirOrdre(k => { p.classe = k; fermer(); }); return fermer(); } if (q('[data-coll]')) { rendre(); return aller('collection', {}, { remplacer: true }); } const c = q('.tirage__carte'); if (c) retourner(c); };
  fermer(); return { fermer() { arret?.(); fins.forEach(f => f()); fx?.detruire?.(); } };
}
