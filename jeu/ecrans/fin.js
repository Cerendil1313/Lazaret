// Fin de match : le mot, la phrase, ce qu'on y gagne, et la suite. C'est ici, et une seule fois, que la partie est créditée.
import { ech, ico, poser, decor, calme, attendre, deNom, dire, sons, pluriel, image, fiche, CLASSE, MAT } from '../outils.js';
import { S, changer, ligne } from '../etat.js';
import { aller, maison, retour, surRetour } from '../routeur.js';
import * as X from '../economie.js';
import { compter } from '../bilan.js';
import { aujourdhui, mois } from '../temps.js';
import { nomRang, imageRang, suiteRang, pointsRang, palier } from '../rangs.js';
import { primes, ligneQuete, nomCercueil } from './quetes.js';
import { partieRobot } from './entrainement.js';
import { lancerLecon, leconSuivante } from './lecons.js';
import { creerFx } from '../../da/fx.js';
import { RENCONTRES, terminerRencontre } from '../../moteur/campagne.js';
import { terminerCombat } from '../../moteur/descente.js';
import { DECKS_DEPART } from '../../moteur/cartes.js';

/** une phrase qui dit comment la partie s'est terminée */
export function phraseFin({ moi = 0, resultat, adversaire, config }, b) {
  const v = resultat.vainqueur, m = b.manche, lui = (adversaire?.nom || config.joueurs[1 - moi].nom).split(',')[0];
  if (resultat.raison === 'litige') return "Vos deux tables ne disent pas la même chose. " + (v === moi ? "L'arbitre te donne raison." : v === 1 - moi ? "Ce n'est pas la première fois : l'arbitre te donne tort." : 'Le match ne compte pas.');
  if (v !== 0 && v !== 1) return resultat.raison === 'annule' ? "Le match s'est arrêté avant d'avoir commencé." : resultat.raison === 'absent' ? "Personne n'est venu s'asseoir en face." : `Vous tombez ensemble, à la manche ${m}.`;
  if (resultat.raison === 'abandon') return `${v === moi ? lui + ' quitte' : 'Tu quittes'} la table ${m ? 'à la manche ' + m : 'avant la première manche'}.`;
  if (resultat.raison === 'absence') return v === moi ? `La place ${deNom(lui)} reste vide.` : 'Ta place est restée vide trop longtemps.';
  return v === moi ? `La lumière ${deNom(lui)} s'éteint à la manche ${m}.` : `Ta Lanterne s'éteint à la manche ${m}.`;
}

/** crédite la partie dans la sauvegarde et range le reçu dans les paramètres de l'écran */
function crediter(p, b) {
  const jour = aujourdhui(), moi = p.moi || 0, classe = p.config.joueurs[moi].classe, v = b.resultat === 'victoire'; let rencontre, suite = null;
  if (p.genre === 'campagne') { const r = RENCONTRES[p.ctx.rencontre]; rencontre = { id: r.id, oboles: r.recompense.oboles, cercueil: r.recompense.cercueil, lecon: !!r.lecon, acteFini: r.lecon ? (r.ordre === 3 ? 0 : undefined) : r.chef ? r.acte : undefined }; }
  return changer(s => {
    const recu = X.crediter(s, b, { genre: p.genre, classe, jour, rencontre, plus: p.genre === 'descente' && v && s.descente.encours?.piece?.type === 'gardien' ? { gardiens: 1 } : null });
    if (p.genre === 'campagne' && p.ctx.histoire && !(b.abandon && b.manche < 4)) { const c = s.campagne.parClasse[p.ctx.classe]; if (c) { suite = terminerRencontre(c, b.etat); if (suite.choix) suite.choix = suite.choix.length; } }
    if (p.genre === 'descente' && s.descente.encours) { suite = terminerCombat(s.descente.encours, b.etat); suite = { victoire: suite.victoire }; }
    if (p.genre === 'classe' && p.resultat.bilan) { const lp = p.resultat.bilan['lp' + moi]; if (Number.isFinite(lp)) { s.lp = lp; X.saison(s, mois(), palier(lp)); if (ligne.joueur) ligne.joueur.lp = lp; } }
    return { ...recu, suite };
  });
}

/** relit la partie, et la crédite une seule fois, quand le résultat est sûr */
function regler(p) {
  const moi = p.moi || 0, v = p.resultat.vainqueur, b = compter(p.config, p.actions, moi); b.resultat = v !== 0 && v !== 1 ? 'nul' : v === moi ? 'victoire' : 'defaite';
  b.abandon = ['abandon', 'absence'].includes(p.resultat.raison) && (v !== moi || p.genre === 'amical');   // entre amis, un abandon éclair ne rapporte rien à personne
  if (p.neuf && !p.attente && p.genre !== 'essai') { p.neuf = false; try { p.recu = crediter(p, b); } catch (e) { console.error(e); p.recu = null; } }
  return b;
}
/** LP d'un match classé : { avant, apres }, ou null. Un match qui ne compte pas laisse le rang où il est. */
function pointsLP(p) { if (p.genre !== 'classe') return null; const B = p.resultat.bilan, avant = B?.['avant' + (p.moi || 0)] ?? p.lp, apres = (p.attente ? null : B?.['lp' + (p.moi || 0)]) ?? avant; return Number.isFinite(avant) && Number.isFinite(apres) ? { avant, apres } : null; }
const ecart = ({ avant, apres }) => apres === avant ? '0 LP' : `${apres > avant ? '+' : '−'}${Math.abs(apres - avant)} LP`;
/** le rang, ce que ce match lui a fait, et ce qui manque pour la marche suivante */
function blocLP(p) {
  const L = pointsLP(p); if (!L) return ''; const { avant, apres } = L, meme = nomRang(avant) === nomRang(apres), monte = apres > avant;
  return `<div class="fin__rang bande${p.attente ? ' est-en-attente' : ''}" role="status"><img src="${MAT}${imageRang(apres)}.webp" alt=""><div class="lp"><span>${nomRang(apres)}</span><b class="${p.attente || apres === avant ? '' : monte ? 'est-gain' : 'est-perte'}">${p.attente ? '…' : ecart(L)}</b></div><div><span class="jauge jauge--lp" style="--v:${meme ? pointsRang(avant) : monte ? 0 : 100}%"><i></i></span><small>${p.attente ? "L'arbitre relit le match : tes LP arrivent." : `${meme ? '' : `<b>${monte ? 'Tu montes d\'une marche.' : 'Tu redescends d\'une marche.'}</b> `}${pointsRang(apres)} LP. ${suiteRang(apres)}`}</small></div></div>`;
}

export default function (el, p) {
  let fermer = dessiner(el, p);
  // En ligne, l'arbitre peut répondre après la fin : l'écran se complète alors sur place. Si le joueur est déjà parti ailleurs, la partie est créditée quand même.
  if (p.attente) {
    const tard = setTimeout(() => { const t = el.querySelector('.est-en-attente small'); if (t) t.textContent = "L'arbitre attend encore l'autre joueur. Tu peux partir : tes LP arriveront sans toi."; }, 20000);
    p.attente.then(r => {
      clearTimeout(tard); if (p.attente) { p.attente = null; p.resultat = r; } if (el.isConnected) { fermer(); fermer = dessiner(el, p, true); return; } if (!p.neuf) return;
      regler(p); const L = pointsLP(p); if (L) dire(`Match jugé : ${ecart(L)}`, { icone: 'lp', dure: 5000 });
    });
  }
  return { fermer() { fermer(); } };
}

/** `suite` : l'arbitre vient de répondre, l'écran est déjà là ; on ne rejoue ni la fanfare ni l'entrée */
function dessiner(el, p, suiteArbitre = false) {
  const neuf = p.neuf, b = regler(p), moi = p.moi || 0, v = p.resultat.vainqueur, nul = v !== 0 && v !== 1, gagne = v === moi, annule = nul && ['litige', 'absent', 'annule'].includes(p.resultat.raison);
  const R = p.recu, r = p.genre === 'campagne' ? RENCONTRES[p.ctx.rencontre] : null, L = pointsLP(p), lp = blocLP(p);
  const toutes = []; const total = R ? { oboles: R.oboles, cendres: R.cendres, cercueils: R.cercueils } : {}, neuves = [];
  if (R?.depart) neuves.push(`<div class="nouvelle">${ico(R.depart)}<span><b>${ech(CLASSE(R.depart).nom)} t'ouvrent leur porte</b><small>Deck reçu : ${ech(DECKS_DEPART[R.depart].nom)}.</small></span></div>`.replace(/(La Pègre|La Lignée|Le Bûcher) t'ouvrent leur porte/, "$1 t'ouvre sa porte"));
  for (const c of R?.cartes || []) { const nom = fiche(c.id).nom.split(',')[0]; neuves.push(`<button class="nouvelle" data-carte="${c.id}"><img src="${image(c.id)}" alt=""><span><b>${ech(nom)}, maîtrise ${c.niveau}</b><small>${c.oboles ? `Tout était débloqué : ${c.oboles} Oboles.` : c.tout ? 'Ses deux altérations sont débloquées.' : c.gain === 'alteration' ? 'Une altération à choisir, A ou B.' : 'Elle devient ' + (c.gain.endsWith('maudite') ? 'Maudite.' : 'Enluminée.')}</small></span>${ico('suivant')}</button>`); }
  for (const x of R?.paliers || []) neuves.push(`<div class="nouvelle">${ico(p.config.joueurs[moi].classe)}<span><b>${ech(CLASSE(p.config.joueurs[moi].classe).court)}, niveau ${x.niveau}</b><small>${x.cercueil ? nomCercueil(x.cercueil) : x.cosmetique ? ech(X.cosmetique(x.cosmetique).nom) : pluriel(x.oboles, 'Obole')} pour toi.</small></span></div>`);
  for (const x of R?.succes || []) neuves.push(`<div class="nouvelle">${ico('trophee')}<span><b>${ech(x.nom)}</b><small>${ech(x.texte)}.</small></span>${primes(x.gain)}</div>`);
  toutes.push(...neuves); if (neuves.length > 4) neuves.splice(3, 99, `<button class="nouvelle" data-tout>${ico('plus')}<span><b>Et ${neuves.length - 3} autres</b><small>Tout voir.</small></span>${ico('suivant')}</button>`);
  const quetes = [...(R?.quetes || [])].sort((a, b) => b.faite - a.faite || b.n / b.but - a.n / a.but).slice(0, 2).map(q => ligneQuete({ id: q.id, n: q.n }, q.faite ? `<span>${ico('coche')}</span>` : '')).join('');
  const suite = { essai: ['Terminer'], robot: ['Rejouer', "Changer de deck ou d'adversaire"], amical: ["Retour à l'accueil"], classe: ['Chercher un duel'], campagne: gagne ? ['Continuer'] : ['Recommencer', 'Préparer le combat'], descente: [gagne ? 'Ramasser' : 'Voir le chemin parcouru'] }[p.genre];
  poser(el, `<main class="ecran fin${gagne || nul ? '' : ' est-defaite'}"><div class="decor"></div>
    <div class="fin__haut"><h1 class="fin__mot">${annule ? 'Annulé' : nul ? 'Égalité' : gagne ? 'Victoire' : 'Défaite'}</h1><p class="fin__phrase">${ech(r && !nul && p.resultat.raison !== 'abandon' ? (gagne ? r.victoire : r.defaite) : phraseFin(p, b))}</p></div>
    <section class="fin__panneau">${r && !gagne && r.astuce ? `<p class="regle">${ico('info')}<span>${ech(r.astuce)}</span></p>` : ''}${lp || (p.attente ? '<p class="detail-gains" role="status">L\'arbitre relit le match.</p>' : '')}
      ${R?.suite?.blessure ? `<p class="alerte">${ico('sang')}${ico('vie')}<span>Tu gardes une blessure : 3 vies de moins au prochain combat.</span></p>` : ''}${R?.suite?.soignee ? `<p class="regle">${ico('suture')}<span>On te recoud : toutes tes blessures sont refermées.</span></p>` : ''}
      ${R && (total.oboles || total.cercueils.length || total.cendres) ? `<div class="gains">${primes(total)}</div>${R.lignes.length > 1 ? `<p class="detail-gains">${R.lignes.map(([t, n]) => `${ech(t)} ${n}`).join(' · ')}</p>` : ''}` : ''}
      ${neuves.length ? `<div class="quetes">${neuves.join('')}</div>` : ''}${quetes ? `<div class="quetes">${quetes}</div>` : ''}
      ${r?.lecon || p.genre === 'essai' || p.actions.length < 12 ? '' : `<button class="autopsie" data-autopsie>${ico('autopsie')}<span><b>Ouvrir l'Autopsie</b><small>Les coups qui ont fait basculer ce match.</small></span></button>`}
      <button class="bouton bouton--flamme bouton--grand" data-suite="0">${suite[0]}</button>${suite[1] ? `<button class="bouton" data-suite="1">${suite[1]}</button>` : ''}${['amical', 'essai'].includes(p.genre) ? '' : '<button class="lien" data-maison>Retour à l\'accueil</button>'}
    </section><canvas class="toile-fx" style="position:fixed"></canvas></main>`);
  const fin = decor(el.querySelector('.decor'), gagne ? 'decor-victoire' : 'decor-defaite'); let fx = null;
  if (neuf && !suiteArbitre && !calme() && !nul) try { fx = creerFx(el.querySelector('.toile-fx')); fx[gagne ? 'victoire' : 'defaite'](); } catch { /* sans effets */ }
  if (L && !p.attente) attendre(neuf ? 500 : 0).then(() => { const j = el.querySelector('.jauge--lp'); if (!j) return; j.style.setProperty('--v', pointsRang(L.apres) + '%'); if (neuf && palier(L.apres) > palier(L.avant)) sons.jouer('rang'); });
  if (neuf && !p.attente && R?.oboles) setTimeout(() => sons.jouer('obole'), 700);
  const rendre = surRetour(() => (p.genre === 'essai' ? retour() : p.genre === 'campagne' && p.ctx.histoire ? aller('campagne', {}, { remplacer: true }) : p.genre === 'descente' ? aller('descente', {}, { remplacer: true }) : maison()));
  el.onclick = async e => {
    const q = s => e.target.closest(s), b = q('button'); if (!b) return; if (b.dataset.maison !== undefined) return maison(); if (b.dataset.autopsie !== undefined) return aller('autopsie', { config: p.config, actions: p.actions, moi, adversaire: p.adversaire, toi: p.toi });
    if (b.dataset.tout !== undefined) { b.closest('.quetes').innerHTML = toutes.join(''); return; } if (b.dataset.carte) return (await import('./fiche-carte.js')).ouvrirFiche(b.dataset.carte);
    const n = b.dataset.suite; if (n === undefined) return; const autre = n === '1', s = S();
    if (p.genre === 'essai') return retour(); if (p.genre === 'robot') { if (autre) return aller('entrainement', {}, { remplacer: true }); const j = p.config.joueurs[0], d = s.decks.find(x => x.id === p.deck) || { id: p.deck, classe: j.classe, cartes: j.deck }; return aller('partie', partieRobot(s, { deck: d, niveau: p.niveau ?? 0 }), { remplacer: true }); }
    if (p.genre === 'classe') { const m = await import('../recherche.js'); maison(); return setTimeout(() => m.chercher(), 350); } if (p.genre === 'amical') return maison();
    if (p.genre === 'descente') return aller('descente', {}, { remplacer: true });
    if (r.lecon) { if (!gagne) return lancerLecon(r.id, { remplacer: true }); const l = leconSuivante(); return l ? lancerLecon(l.id, { remplacer: true }) : maison(); }
    if (p.ctx.histoire && !gagne && !autre) return (await import('./campagne.js')).lancerRencontre({ remplacer: true });
    aller('campagne', autre ? { fiche: true } : {}, { remplacer: true });
  };
  return () => { fin(); rendre(); fx?.detruire?.(); };
}
