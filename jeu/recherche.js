// LAZARET — chercher un adversaire sans quitter ce qu'on fait. L'état vit ici, pas dans un écran : on peut s'entraîner en attendant.
import { ligne, S } from './etat.js';
import { couche, dire, sons, MAT } from './outils.js';
import { deckChoisi, pourLeMoteur } from './economie.js';
import { problemes } from './decks.js';
import { duree } from './temps.js';
import { aller, ici } from './routeur.js';
import { montrerVitrine } from './connexion.js';

export const recherche = { etat: 'libre', genre: null, infos: {}, code: null, ecoutes: new Set() };
const prevenir = () => { for (const f of [...recherche.ecoutes]) { try { f(recherche); } catch (e) { console.error(e); } } pastille(); };
const ERREURS = { DECK: "Ce deck n'est pas accepté en ligne.", VERSION: 'Une nouvelle version du jeu est prête : recharge la page.', CODE: 'Aucune table à ce code. Vérifie les cinq signes.', SESSION: 'Ta session est close : reconnecte-toi.', SALLE: "Le jeu en ligne n'est pas ouvert ici." };
const secondes = () => Math.floor((Date.now() - recherche.depuis) / 1000);

/** code absent : match classé ; code '' : ouvrir une table pour un ami ; code 'ABCDE' : rejoindre la sienne */
export async function chercher({ code } = {}) {
  if (recherche.etat !== 'libre') return false; if (ligne.etat !== 'pret') { dire("Tu n'es pas en ligne pour l'instant", { grave: true }); return false; } if (ligne.perime) { dire(ERREURS.VERSION, { grave: true }); return false; }
  const s = S(), d = deckChoisi(s), pb = problemes(s, d); if (pb.length) { dire(pb[0], { grave: true }); return false; } montrerVitrine();
  const q = ligne.serveur.chercher({ classe: d.classe, deck: pourLeMoteur(s, d.cartes) }, i => { recherche.infos = i; if (i.code) recherche.code = i.code; prevenir(); }, code === undefined ? {} : { code });
  Object.assign(recherche, { etat: 'cherche', genre: code === undefined ? 'classe' : 'amical', depuis: Date.now(), infos: {}, code: code || null, q }); clearInterval(recherche.tic); recherche.tic = setInterval(prevenir, 1000); prevenir(); let m = null, non = null;
  try { m = await q.promesse; } catch (e) { non = ERREURS[e.message] || 'La recherche a échoué. Réessaie dans un instant.'; }
  clearInterval(recherche.tic); recherche.etat = 'libre'; recherche.q = null; recherche.code = null; prevenir(); if (non) { dire(non, { grave: true, dure: 4000 }); return false; } if (!m) return false;
  if (ici()?.nom === 'partie-ligne') return false; sons.jouer('cloche'); navigator.vibrate?.([30, 60, 30]); aller('partie-ligne', { match: m }, { remplacer: ['partie', 'fin', 'ami'].includes(ici()?.nom) }); return true;
}
export function annuler() { if (recherche.etat === 'cherche') recherche.q?.annuler(); }
export function htmlRecherche() {
  if (recherche.etat !== 'cherche' || recherche.genre !== 'classe') return ''; const i = recherche.infos, s = secondes(), autres = Math.max(0, (i.en_file || 1) - 1);
  return `<div class="recherche bande" role="status"><img src="${MAT}lanterne-allumee.webp" alt=""><span><b>${s < 20 ? "On cherche quelqu'un de ton rang" : 'On cherche partout dans le Lazaret'}</b><small>${duree(s)}. ${autres ? `${autres} autre${autres > 1 ? 's' : ''} à chercher` : 'Personne d\'autre ne cherche'}${i.en_ligne ? `, ${i.en_ligne} en ligne` : ''}.</small></span><button class="lien" data-annuler>Annuler</button></div><button class="bouton large" data-va="entrainement">S'entraîner en attendant</button>`;
}
/** petite lanterne qui rappelle la recherche sur les autres écrans, duel contre un robot compris */
function pastille() {
  let z = document.querySelector('.pastille-recherche'); const la = recherche.etat === 'cherche' && !['accueil', 'ami'].includes(ici()?.nom); if (!la) return z?.remove();
  if (!z) { z = document.createElement('button'); z.className = 'pastille-recherche'; z.innerHTML = `<img src="${MAT}lanterne-allumee.webp" alt=""><span></span>`; z.onclick = ouvrir; document.body.append(z); }
  const s = secondes(); z.querySelector('span').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; z.setAttribute('aria-label', 'Recherche en cours, ' + duree(s)); z.classList.toggle('en-table', ici()?.nom === 'partie');
}
function ouvrir() { const c = couche(`<div class="panneau question"><h2 class="titre-3">On cherche un adversaire</h2><p>Dès que quelqu'un s'assoit, la table s'ouvre. Ta partie d'entraînement t'attendra.</p><button class="bouton bouton--flamme" data-fermer>Continuer</button><button class="lien" data-stop>Arrêter la recherche</button></div>`, { titre: 'Recherche' }); c.el.querySelector('[data-stop]').onclick = () => { annuler(); c.fermer(); }; }
export const rafraichirPastille = () => pastille();
