// LAZARET — ouvre le serveur (site : Supabase ; claude.ai : l'artefact), connecte le joueur et relie la sauvegarde. Rien ici ne bloque le jeu hors ligne.
import { ouvrirServeur } from './reseau/index.js';
import { VERSION_REGLES } from './reseau/commun.js';
import { coffre, ligne, S, changer } from './etat.js';

const appareil = (() => { try { return window.localStorage; } catch { return undefined; } })();
/** ce que les autres voient de moi */
export const vitrine = () => { const s = S(), d = s.decks.find(x => x.id === s.deck), c = d?.classe || 'medecins'; return { classe: c, portrait: s.cosmetiques.portraits[c] || 'heros-' + c, dos: s.cosmetiques.dos, lanterne: s.cosmetiques.lanterne }; };
let montree = '';
export async function demarrerLigne() {
  try {
    const srv = await ouvrirServeur({ supabase: globalThis.LAZARET?.supabase, stockage: appareil }); if (!srv) { ligne.etat = 'absent'; return ligne.dire(); }
    ligne.serveur = srv; srv.sur('joueur', j => { ligne.joueur = j; if (j) { if (S().lp !== j.lp) changer(s => { s.lp = j.lp; }); } ligne.dire(); });
    if (!srv.connecte) { const ok = await srv.disponible(); ligne.etat = ok === false ? 'absent' : 'compte'; return ligne.dire(); }
    await entrer();
  } catch (e) { console.warn('en ligne :', e.message); ligne.etat = ligne.serveur?.connecte ? 'coupe' : ligne.serveur ? 'compte' : 'absent'; ligne.dire(); if (ligne.etat === 'coupe') setTimeout(reessayer, 15000); }
}
export async function reessayer() { if (ligne.etat !== 'coupe') return; try { await entrer(); } catch { setTimeout(reessayer, 30000); } }
/** le joueur est connecté : profil, sauvegarde, match laissé en plan */
export async function entrer() {
  const srv = ligne.serveur; ligne.etat = 'cherche'; ligne.dire(); let r;
  try { const v = vitrine(); r = await srv.profil(v); montree = JSON.stringify(v); } catch (e) { if (e.message === 'SESSION') { ligne.etat = 'compte'; ligne.dire(); return; } throw e; }
  ligne.joueur = r.joueur; ligne.enLigne = r.en_ligne; ligne.match = r.match || null; ligne.perime = r.regles !== undefined && r.regles !== VERSION_REGLES;
  try { await coffre.brancher(srv, r.joueur.id); } catch (e) { console.warn('sauvegarde en ligne :', e.message); coffre.serveur = srv; }
  ligne.etat = srv.genre === 'artefact' && !(await srv.disponible()) ? 'absent' : 'pret'; ligne.dire(); ligne.surEntree?.();
}
/** après un changement de portrait, de dos ou de lanterne */
export async function montrerVitrine() { const v = vitrine(), t = JSON.stringify(v); if (ligne.etat !== 'pret' || t === montree) return; montree = t; try { await ligne.serveur.profil(v); } catch { montree = ''; } }
export async function sortir() { try { await coffre.envoyer(); } catch { /* tant pis */ } coffre.debrancher(); await ligne.serveur?.deconnecter(); ligne.joueur = null; ligne.etat = 'compte'; ligne.dire(); }
