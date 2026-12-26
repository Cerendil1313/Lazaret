// Un match en ligne : face-à-face, duel, résultat de l'arbitre. params : { match, reprise? }
import { ech, ico, poser, habiller, decor, dire, attendre, calme, srcPortrait, CLASSE, FINITIONS, MAT } from '../outils.js';
import { CLASSES_JOUABLES } from '../../moteur/cartes.js';
import { ligne, garderDerniere } from '../etat.js';
import { aller, surRetour, maison } from '../routeur.js';
import { nomRang, imageRang } from '../rangs.js';
import { optionsDuel, menuDuel } from './partie.js';
import { dosDe, lanterneDe } from '../parures.js';
import { lexique } from './regles.js';
import { Duel } from '../duel/duel.js';
import { moteurReseau } from '../duel/meneurs.js';
import { PartieEnLigne, DELAI_COUP, DELAI_ABSENT, MANQUES_COURTS, MANQUES_MAX } from '../reseau/commun.js';
import { problemesDeck } from '../../moteur/moteur.js';

const portraitDe = (f, camp) => /^heros-[a-z]+(\.m)?$/.test(f?.vitrine?.portrait || '') && f.vitrine.portrait.startsWith('heros-' + camp.classe) ? f.vitrine.portrait : 'heros-' + camp.classe;
/** Le camp adverse vient d'un autre téléphone : on n'en garde que ce que le jeu connaît. Les deux joueurs nettoient de la même façon, les tables restent identiques. */
const propre = c => ({ classe: CLASSES_JOUABLES.includes(c?.classe) ? c.classe : 'medecins', deck: (Array.isArray(c?.deck) ? c.deck : []).slice(0, 40).map(k => ({ id: String(k?.id), alt: k?.alt === 'A' || k?.alt === 'B' ? k.alt : null, ...(k?.fin && k.fin !== 'normale' && Object.hasOwn(FINITIONS, k.fin) ? { fin: k.fin } : {}) })) });
export default async function (el, p) {
  const m = p.match, moi = m.moi, eux = 1 - moi, F = m.fiches, C = m.camps.map(propre), nom = j => String(F[j]?.pseudo || 'Sans-nom').slice(0, 16), srv = ligne.serveur; let mort = false, g = null, d = null, libre = null, finDecor = null;
  const cote = (j, cl) => `<div class="face ${cl} ${C[j].classe}"><img class="face__portrait" src="${srcPortrait(portraitDe(F[j], C[j]))}" alt=""><div class="face__qui"><h2>${ech(nom(j))}</h2><p>${ech(CLASSE(C[j].classe).nom)}</p>${m.classe ? `<p class="face__rang"><img src="${MAT}${imageRang(F[j].lp || 0)}.webp" alt="">${nomRang(F[j].lp || 0)}</p>` : ''}</div><span class="face__dos" style="${dosDe(F[j].vitrine?.dos)}"></span></div>`;
  if (!p.reprise) {
    poser(el, `<main class="ecran face-a-face"><div class="decor decor--sombre"></div>${cote(eux, 'face--eux')}<p class="face__contre">${m.classe ? 'Match classé' : 'Entre amis'}</p>${cote(moi, 'face--moi')}</main>`); finDecor = decor(el.querySelector('.decor'), 'decor-plateau');
    libre = surRetour(() => {}); await attendre(calme() ? 1400 : 3200); libre(); finDecor(); if (!el.isConnected) return {};
  }
  let joues = [[], []]; if (p.reprise) try { joues = await srv.reprendre(m); } catch { dire('Ce match est introuvable', { grave: true }); setTimeout(maison); return {}; }
  const config = { graine: m.graine, premier: null, joueurs: [0, 1].map(j => ({ nom: nom(j), classe: C[j].classe, deck: C[j].deck })) }, lien = srv.ouvrirLien(m), triche = problemesDeck(C[eux].classe, C[eux].deck).length > 0;
  el.innerHTML = ''; try { g = new PartieEnLigne({ moteur: moteurReseau, config, moi, lien, joues }); } catch (e) { console.error(e); lien.resultat?.(2); dire("Le deck adverse n'est pas en règle : le match ne compte pas", { grave: true, dure: 5000 }); setTimeout(maison); return { fermer() { lien.fermer(); } }; }
  const adversaire = { nom: nom(eux), court: nom(eux), sousTitre: `${CLASSE(C[eux].classe).court}${m.classe ? ', ' + nomRang(F[eux].lp || 0) : ''}`, portrait: portraitDe(F[eux], C[eux]).replace('.m', '') }, toi = { nom: nom(moi), portrait: portraitDe(F[moi], C[moi]).replace('.m', '') };
  const menu = x => menuDuel(x, { note: `${m.classe ? 'Match classé' : 'Entre amis'} contre ${nom(eux)}. Le temps continue de couler.`, quitter: { texte: 'Abandonner', sur: m.classe ? 'Abandonner et perdre des LP ?' : 'Vraiment abandonner ?', f: () => g.abandonner().catch(() => dire('Pas de réseau : réessaie', { grave: true })) } });
  d = new Duel({ racine: el, meneur: g, adversaire, toi, options: optionsDuel({ surMenu: menu, chrono: j => g.delai(j), arbitre: true, affichage: null }) }); habiller(el); lanterneDe(el, F[moi].vitrine?.lanterne); parer(el, F, C, moi);
  libre = surRetour(() => menu(d)); globalThis.LAZARET_ESSAI?.(d, g);
  // bandeau : le réseau a lâché, ou l'un des deux ne joue plus
  const bandeau = document.createElement('p'); bandeau.className = 'bandeau-reseau'; bandeau.hidden = true; bandeau.setAttribute('role', 'status'); el.firstElementChild.append(bandeau); let absent = 0, coupe = 0; const dit = () => {
    const M = g.manques(moi), [ic, t] = g.finie ? [] : coupe > 1 ? ['reseau', 'Connexion perdue. On réessaie.'] : M >= MANQUES_MAX - 1 ? ['attente', 'Dernier délai : joue, ou quitte la table'] : M >= MANQUES_COURTS ? ['attente', `${M} délais manqués : ${DELAI_ABSENT} secondes par coup`]
      : absent >= 12 ? ['reseau', `${nom(eux)} ne répond plus depuis ${absent} secondes`] : g.manques(eux) >= MANQUES_COURTS ? ['attente', `${nom(eux)} ne joue plus : ${DELAI_ABSENT} secondes par coup`] : [];
    bandeau.hidden = !t; if (t) bandeau.innerHTML = `${ico(ic)}<span>${ech(t)}</span>`;
  };
  g.sur('absence', s => { absent = s; dit(); }); g.sur('connexion', ok => { coupe = ok ? 0 : coupe + 1; dit(); }); g.sur('coup', () => dit()); dit(); g.sur('desaccord', () => console.error('les deux tables diffèrent')); g.sur('erreur', e => console.error(e));
  let relance = 0; d.sur('tempsAdverse', t => { if (t > DELAI_COUP + 10 && Date.now() - relance > 2500) { relance = Date.now(); g.relancer()?.catch?.(() => {}); } });
  // Mon délai est passé : la table joue à ma place. Deux fois d'affilée, il raccourcit (g.delai) ; à la cinquième, je quitte la table. Un coup de ma main efface tout.
  let perdue = false; const quitter = () => { if (g.finie || mort) return; perdue = true; g.abandonner().catch(() => setTimeout(quitter, 3000)); };
  d.sur('temps', () => { if (!g.aMoi) return; const n = g.manques(moi) + 1; d.fermerCouche(); if (n >= MANQUES_MAX) return quitter(); if (n === 1) dire('Temps écoulé : la table a joué pour toi', { icone: 'attente', dure: 4000 }); d.jouer({ t: 'auto' }); }); d.sur('lexique', () => lexique());
  let annonce = false; const annoncer = () => { if (annonce || !g.etat.fin && !triche) return; annonce = true; g.annoncer(triche ? 2 : g.etat.fin.gagnant ?? 2)?.catch?.(() => {}); }; g.sur('coup', annoncer); annoncer(); if (triche) dire("Le deck adverse n'est pas en règle : le match ne compte pas", { grave: true, dure: 5000 });
  // L'arbitre peut mettre quelques secondes : l'écran de fin s'ouvre sans l'attendre, et le lien reste ouvert jusqu'à sa réponse, même si le joueur est déjà ailleurs.
  let verdict, suspendu = false; const reponse = new Promise(f => { verdict = f; }), lire = r => ({ vainqueur: r.vainqueur, raison: perdue && r.raison === 'abandon' && r.vainqueur === eux ? 'absence' : r.raison === 'combat' ? 'vie' : r.raison, bilan: r.bilan }); g.sur('fini', r => verdict(lire(r)));
  d.sur('fini', r => { const actions = g.ordre.map(o => o.action), x = { config, actions, moi, genre: m.classe ? 'classe' : 'amical', adversaire, toi, lp: F[moi].lp || 0, resultat: lire(r) }; if (actions.length > 11) garderDerniere(x); mort = true; suspendu = !!r.attente; aller('fin', { ...x, neuf: true, attente: suspendu ? reponse : null }, { remplacer: true }); });
  return { fermer() { libre?.(); finDecor?.(); d?.fermer(); if (suspendu) reponse.then(() => g.fermer()); else g?.fermer(); } , get mort() { return mort; } };
}
/** portraits maudits : le Duel ne connaît que les portraits ordinaires */
export function parer(el, F, C, moi) { for (const [c, j] of [['moi', moi], ['eux', 1 - moi]]) { const im = el.querySelector(`.heros--${c} .heros__portrait img`); if (im) im.src = srcPortrait(portraitDe(F[j], C[j])); } }
