// LAZARET — démarrage : la sauvegarde, les écrans, le son, le bouton retour.
import { demarrerRouteur, aller, ici, ecoutes } from './routeur.js';
import { sons, dire, demander } from './outils.js';
import { S, coffre, ligne } from './etat.js';
import { demarrerLigne } from './connexion.js';
import { rafraichirPastille } from './recherche.js';

const ECRANS = {
  accueil: () => import('./ecrans/accueil.js'),
  ordre: () => import('./ecrans/ordre.js'),
  collection: () => import('./ecrans/collection.js'),
  decks: () => import('./ecrans/decks.js'),
  entrainement: () => import('./ecrans/entrainement.js'),
  partie: () => import('./ecrans/partie.js'),
  fin: () => import('./ecrans/fin.js'),
  regles: () => import('./ecrans/regles.js'),
  campagne: () => import('./ecrans/campagne.js'),
  cercueils: () => import('./ecrans/cercueils.js'),
  ouverture: () => import('./ecrans/ouverture.js'),
  profil: () => import('./ecrans/profil.js'),
  reglages: () => import('./ecrans/reglages.js'),
  descente: () => import('./ecrans/descente.js'),
  autopsie: () => import('./ecrans/autopsie.js'),
  compte: () => import('./ecrans/compte.js'),
  ami: () => import('./ecrans/ami.js'),
  classement: () => import('./ecrans/classement.js'),
  'partie-ligne': () => import('./ecrans/partie-ligne.js'),
};
const LIEUX = { partie: 'duel', 'partie-ligne': 'duel', campagne: 'campagne', cercueils: 'cercueil', ouverture: 'cercueil', descente: 'descente', fin: 'silence', collection: 'collection', decks: 'collection' };

demarrerRouteur(document.getElementById('app'), ECRANS, () => dire('Encore une fois pour quitter le Lazaret'));
ecoutes.add(nom => { sons.ambiance(LIEUX[nom] || 'accueil'); rafraichirPastille(); });

// un bruit sous chaque bouton, sauf dans le duel qui a les siens
document.addEventListener('click', e => { const b = e.target.closest?.('button, a[href]'); if (!b || b.disabled || b.closest('.duel') || b.dataset.muet !== undefined) return; sons.jouer(b.matches('.onglet, .puce') ? 'onglet' : 'bouton', { volume: b.matches('.bouton') ? .8 : .45 }); }, true);
addEventListener('unhandledrejection', e => console.error('promesse', e.reason));
document.documentElement.classList.toggle('est-calme', !!S().reglages.calme);

aller(S().etape ? 'accueil' : 'ordre', {});
// un match en ligne laissé en plan (page fermée, téléphone éteint) : on propose d'y revenir
ligne.surEntree = async () => {
  const m = ligne.match; ligne.match = null; if (!m || m.etat !== 'en_cours' || ici()?.nom === 'partie-ligne') return;
  if (await demander({ titre: "Ton match t'attend", texte: `Contre ${m.fiches[1 - m.moi]?.pseudo || 'ton adversaire'}. La table est restée ouverte.`, oui: 'Revenir à la table', non: 'Abandonner ce match' })) aller('partie-ligne', { match: m, reprise: true });
  else { const l = ligne.serveur.ouvrirLien(m); try { await l.abandonner(); } catch { /* l'arbitre tranchera */ } l.fermer(); }
};
demarrerLigne();
addEventListener('pagehide', () => { coffre.envoyer(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) coffre.envoyer(); });
// les écrans suivants arrivent pendant que le joueur lit celui-ci
setTimeout(() => { for (const n of ['accueil', 'entrainement', 'partie', 'fin']) ECRANS[n]().catch(() => {}); }, 1500);
