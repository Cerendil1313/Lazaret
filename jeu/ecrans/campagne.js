// La campagne : la descente vue de haut, la fiche de chaque rencontre, la carte à choisir après une victoire, le deck de l'histoire.
import { ech, ico, poser, decor, couche, demander, dire, sons, fiche, pluriel, image, couperNom, CLASSE, ART, MAT } from '../outils.js';
import { S, changer } from '../etat.js';
import { CLASSES_JOUABLES, deckChoisi } from '../economie.js';
import { grouper } from '../decks.js';
import { aller, retour, surRetour } from '../routeur.js';
import { CHEMIN_CAMPAGNE } from '../donnees.js';
import { resumeCampagne } from './accueil.js';
import { nomCercueil } from './quetes.js';
import { proposerLecons } from './lecons.js';
import { ficheHTML, RARETES } from '../../da/carte.js';
import { CARTES } from '../../moteur/cartes.js';
import { RENCONTRES, ORDRE, ACTES, vieAdverse, nouvelleCampagne, rencontreCourante, configCampagne, configRencontre, vieCampagne, prendreCarte, echangerCarte } from '../../moteur/campagne.js';

const COMBATS = ORDRE.map(id => RENCONTRES[id]).filter(r => !r.lecon), PREMIER = ORDRE.length - COMBATS.length, hasard = () => 1 + Math.floor(Math.random() * 2147483646);
export const campagne = () => { const s = S(), k = s.campagne.classe || deckChoisi(s).classe; if (!s.campagne.parClasse[k]) changer(s => { s.campagne.classe = k; s.campagne.parClasse[k] = Object.assign(nouvelleCampagne(k, hasard()), { etape: PREMIER }); }); return S().campagne.parClasse[k]; };
const court = n => n.split(/ (?:de|du|des|aux|à|au) | d'/)[0];                                   // acte 1 : Adepte ; actes 2 et 3 : Expert (moteur/cartes/rencontres.js)
const partie = (r, config, histoire) => ({ genre: 'campagne', niveau: r.niveau ?? 1, config, adversaire: { nom: r.nom, court: court(r.nom), sousTitre: `Acte ${r.acte}, combat ${r.ordre} sur 5`, portrait: r.id }, toi: { nom: 'Toi' }, ctx: { rencontre: r.id, classe: config.joueurs[0].classe, histoire } });
/** le combat en cours de l'histoire */
export function lancerRencontre(options) { campagne(); const s = S(), r = rencontreCourante(s.campagne.parClasse[s.campagne.classe]); if (!r) return aller('campagne', {}, options); const config = changer(s => configCampagne(s.campagne.parClasse[s.campagne.classe])); return aller('partie', partie(r, config, 1), options); }

export default function (el, p) {
  let c = campagne(), ouverte = null, libre = null;
  poser(el, `<main class="ecran campagne"><header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">Campagne</h1><button class="puce" data-classe></button><button class="rond" aria-label="Les leçons" data-lecons>${ico('info')}</button></header><div class="descente-carte"><div class="descente-carte__image"></div></div></main>`);
  const $ = q => el.querySelector(q), carte = $('.descente-carte__image'), defile = $('.descente-carte'), fin = decor(carte, 'decor-campagne'), paysage = () => matchMedia('(min-aspect-ratio: 1/1)').matches, P = CHEMIN_CAMPAGNE.filter(x => x.n !== 'descente'), puits = CHEMIN_CAMPAGNE.find(x => x.n === 'descente');
  const rang = () => c.etape - PREMIER;                                       // 0 à 14 : combat en cours ; 15 : histoire finie
  function dessiner() {
    c = campagne(); const n = rang(), trace = (a, b) => 'M' + P.slice(a, b).map(q => q.x * 3 + ' ' + q.y * 10).join('L'); $('[data-classe]').innerHTML = ico(c.classe) + ech(CLASSE(c.classe).court); $('[data-classe]').className = 'puce ' + c.classe;
    poser(carte, `<svg viewBox="0 0 300 1000" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="${trace(0, 15)}L${puits.x * 3} ${puits.y * 10}" stroke="#000" stroke-opacity=".6" stroke-width="5" vector-effect="non-scaling-stroke"/>${n < 14 ? `<path d="${trace(n, 15)}" stroke="#97a19b" stroke-opacity=".75" stroke-width="2.5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}${n > 0 ? `<path d="${trace(0, Math.min(15, n + 1))}" stroke="#f0a445" stroke-width="2.5" vector-effect="non-scaling-stroke"/>` : ''}</svg>`
      + [[1, 1.9], [2, 31.4], [3, 60.7]].map(([a, y]) => `<h2 class="acte-titre" style="left:50%;top:${y}%">${ech(ACTES.find(x => x.numero === a).nom)}<small>Acte ${a}</small></h2>`).join('')
      + COMBATS.map((r, i) => { const e = i < n ? 'faite' : i === n ? 'ici' : 'close'; return `<button class="etape est-${e}${r.chef ? ' est-chef' : ''}" data-i="${i}" style="left:${P[i].x}%;top:${P[i].y}%" aria-label="${ech(r.nom)}${e === 'close' ? ', fermé' : e === 'faite' ? ', vaincu' : ', combat en cours'}"${e === 'close' ? ' disabled' : ''}><span class="medaillon"><img src="${image(r.id)}" alt="" loading="lazy"></span>${e === 'ici' ? '' : `<span class="etape__etat">${ico(e === 'faite' ? 'coche' : 'verrou')}</span>`}<span class="etape__nom">${ech(r.nom)}</span></button>`; }).join('')
      + `<button class="etape est-chef etape--puits ${n >= 15 ? 'est-ici' : 'est-close'}" data-puits style="left:${puits.x}%;top:${puits.y}%" aria-label="La Descente"${n >= 15 || S().campagne.faites['patient-zero'] ? '' : ' disabled'}><span class="medaillon"><img src="${MAT}fosse.webp" alt=""></span>${n >= 15 ? '' : `<span class="etape__etat">${ico('verrou')}</span>`}<span class="etape__nom">La Descente</span></button>`);
  }
  const viser = doux => { const i = Math.min(14, rang()), y = carte.offsetTop + carte.offsetHeight * (rang() >= 15 ? puits.y : P[i].y) / 100 - defile.clientHeight * (ouverte && !paysage() ? .16 : .5); defile.scrollTo({ top: y, behavior: doux ? 'smooth' : 'auto' }); };

  // ————— fiche d'une rencontre —————
  function ouvrir(i) {
    fermer(); const r = COMBATS[i]; if (!r) return; ouverte = i; const n = rang(), faite = i < n, k = r.recompense, A = r.ordre === 1 && !faite ? ACTES.find(x => x.numero === r.acte).texte : null, vie = vieCampagne(c), neuf = !S().campagne.faites[r.id];
    const prime = [neuf ? `<span><img src="${MAT}obole.webp" alt="">${k.oboles} Oboles</span>` : `<span><img src="${MAT}obole.webp" alt="">15 Oboles</span>`, neuf && k.cercueil ? `<span><img src="${MAT}cercueil.webp" alt="">${nomCercueil(k.cercueil)}</span>` : '', !faite && k.choixCartes ? `<span>${ico('main')}1 ${RARETES[k.choixCartes.rarete].toLowerCase()} à choisir</span>` : '', !faite && k.soin ? `<span>${ico('suture')}Blessures refermées</span>` : ''].join('');
    $('.campagne').insertAdjacentHTML('beforeend', `<section class="fiche-rencontre" aria-label="${ech(r.nom)}"><div class="fiche-rencontre__image" style="background-image:url('${image(r.id)}')"></div>
      <div class="fiche-rencontre__tete"><div><h2>${ech(r.nom)}</h2><p class="discret petit">Acte ${r.acte}, combat ${r.ordre} sur 5${faite ? ', vaincu' : ''}</p></div>${vieAdverse(r.id, c.classe) ? `<span class="fiche-rencontre__vie" aria-label="${vieAdverse(r.id, c.classe)} vies">${vieAdverse(r.id, c.classe)}</span>` : ''}</div>
      ${A ? `<p class="ambiance">${ech(A)}</p>` : ''}<p class="regle">${ico('info')}<span>${ech(r.regle)}</span></p><p class="recit">${ech(faite ? r.victoire : r.recit)}</p>
      ${faite ? '' : `<p class="etat-corps">${ico('vie')}<span>Tu commences avec <b>${pluriel(vie, 'vie')}</b>${c.blessures ? `, ${pluriel(c.blessures, 'blessure')}` : ''}${c.essais ? `. Le Lazaret s'habitue à toi : ${Math.min(9, 3 * c.essais)} vies de plus` : ''}.</span></p>`}
      <div class="gains">${prime}</div><div class="paire-large"><button class="bouton ${faite ? '' : 'bouton--cire '}bouton--grand" data-combat="${i}">${faite ? 'Recommencer ce combat' : 'Affronter'}</button>${faite ? '' : `<button class="bouton" data-deck aria-label="Ton deck">${ico('deck')}<span>Deck</span></button>`}</div></section>`);
    libre = surRetour(() => fermer()); if (!faite) viser(true);
  }
  function fermer() { libre?.(); libre = null; ouverte = null; el.querySelector('.fiche-rencontre')?.remove(); }

  // ————— une carte à choisir après la victoire —————
  function choisir() {
    const l = c.propose; if (!l) return; let i = null;
    const k = couche(`<div class="choix choix-carte"><h2 class="titre-2">Prends une carte</h2><p class="discret">Elle ne quitte pas cette histoire.</p><div class="choix__cartes">${l.map((x, j) => ficheHTML(fiche(x.id, x.alt), { attrs: `data-j="${j}"` })).join('')}</div><button class="lien" data-rien>Ne rien prendre</button></div>`, { fermable: false, titre: 'Une carte à prendre' }), z = k.el.querySelector('.choix');
    z.onclick = e => {
      const f = e.target.closest('[data-j]'), r = e.target.closest('[data-r]'); if (f) { i = +f.dataset.j; sons.jouer('prise'); return remplacer(); }
      const finir = rang => { const n = changer(s => prendreCarte(s.campagne.parClasse[c.classe], i ?? -1, rang)); c = campagne(); k.fermer(); if (n) { sons.jouer('pose-rare'); dire(rang == null ? `${couperNom(fiche(n.id).nom)[0]} va dans ta réserve` : `${couperNom(fiche(n.id).nom)[0]} entre dans ton deck`, { icone: 'deck' }); } ouvrir(rang15()); };
      if (e.target.closest('[data-rien]')) { i = null; return finir(null); } if (e.target.closest('[data-reserve]')) return finir(null); if (e.target.closest('[data-revenir]')) { k.fermer(); return choisir(); } if (r) finir(+r.dataset.r);
    };
    function remplacer() { const x = l[i]; poser(z, `<h2 class="titre-3">Quelle carte cède sa place ?</h2><div class="choix__cartes">${ficheHTML(fiche(x.id, x.alt), { balise: 'div' })}</div><div class="liste liste--courte">${lignes(c.deck, 'r')}</div><button class="bouton" data-reserve>Aucune : la garder en réserve</button><button class="lien" data-revenir>Choisir une autre carte</button>`); z.scrollTop = 0; }
  }
  const rang15 = () => Math.min(14, rang());
  const lignes = (cartes, attr) => cartes.map((x, r) => [x, r]).sort((a, b) => CARTES[a[0].id].cout - CARTES[b[0].id].cout || (a[0].id < b[0].id ? -1 : 1)).map(([x, r]) => { const d = fiche(x.id, x.alt); return `<button class="ligne-carte r-${d.rarete} ${d.classe}" data-${attr}="${r}"><img src="${ART}${x.id}.webp" alt="" loading="lazy"><span class="ligne-carte__cout">${d.cout}</span><span class="ligne-carte__nom">${ico(d.rarete)}${ech(couperNom(d.nom)[0])}</span>${x.alt ? `<span class="ligne-carte__lettre">${ico('alteration-' + x.alt.toLowerCase())}</span>` : ''}</button>`; }).join('');

  // ————— le deck de l'histoire et sa réserve —————
  function deck() {
    let pris = null; const k = couche('<div class="panneau feuille"></div>', { titre: 'Ton deck' }), z = k.el.firstElementChild;
    const d = () => { const y = z.querySelector('.feuille__corps')?.scrollTop || 0; poser(z, `<h2 class="titre-3">Ton deck, ${c.deck.length} cartes</h2><div class="feuille__corps">${c.reserve.length ? `<h3 class="intertitre">En réserve<small>${pris === null ? 'Touche une carte de la réserve, puis celle qu\'elle remplace.' : 'Et maintenant, celle qui cède sa place.'}</small></h3><div class="liste liste--libre">${lignes(c.reserve, 's')}</div><h3 class="intertitre">À la table</h3>` : `<p class="discret">Les cartes gagnées en chemin se rangent ici.</p>`}<div class="liste liste--libre">${lignes(c.deck, 'd')}</div></div><button class="bouton" data-fermer>Fermer</button>`); z.querySelector('.feuille__corps').scrollTop = y; if (pris !== null) z.querySelector(`[data-s="${pris}"]`)?.classList.add('est-prise'); }; d();
    z.onclick = async e => { const s = e.target.closest('[data-s]'), x = e.target.closest('[data-d]'); if (s) { pris = pris === +s.dataset.s ? null : +s.dataset.s; sons.jouer('prise'); d(); } else if (x && pris !== null) { changer(t => echangerCarte(t.campagne.parClasse[c.classe], +x.dataset.d, pris)); c = campagne(); pris = null; sons.jouer('pose'); d(); } else if (x) { const m = c.deck[+x.dataset.d]; (await import('./fiche-carte.js')).ouvrirFiche(m.id, { alt: m.alt }); } };
  }
  function changerClasse() {
    const s = S(), k = couche(`<div class="panneau menu-duel"><h2 class="titre-3">Qui descend ?</h2><p class="discret petit">Chaque ordre a sa propre histoire, son deck et ses blessures.</p>${CLASSES_JOUABLES.map(x => `<button class="deck-choisi ${x}" data-k="${x}"${x === c.classe ? ' aria-pressed="true"' : ''}><img src="${image('heros-' + x)}" alt=""><span><b>${ech(CLASSE(x).court)}</b><small>${resumeCampagne({ campagne: { classe: x, parClasse: s.campagne.parClasse } })}</small></span></button>`).join('')}${c.etape > PREMIER ? '<button class="lien" data-zero>Recommencer cette histoire du début</button>' : ''}<button class="lien" data-fermer>Fermer</button></div>`, { titre: 'Choisir un ordre' });
    k.el.onclick = async e => { const x = e.target.closest('[data-k]')?.dataset.k; if (x) { k.fermer(); changer(s => { s.campagne.classe = x; }); fermer(); dessiner(); viser(); ouvrir(rang15()); return; } if (e.target.closest('[data-zero]')) { k.fermer(); if (await demander({ titre: 'Tout recommencer ?', texte: 'Le deck et le chemin de cette histoire repartent de zéro. Ce que tu as gagné ailleurs reste à toi.', oui: 'Recommencer', non: 'Garder', grave: true })) { changer(s => { delete s.campagne.parClasse[c.classe]; }); fermer(); dessiner(); viser(); } } };
  }
  el.onclick = e => {
    const q = s => e.target.closest(s); if (q('[data-retour]')) return retour(); if (q('[data-lecons]')) return proposerLecons(); if (q('[data-classe]')) return changerClasse(); if (q('[data-deck]')) return deck(); if (q('[data-puits]')) return aller('descente');
    const b = q('[data-combat]'); if (b) { const i = +b.dataset.combat; if (i === rang()) return lancerRencontre(); const r = COMBATS[i]; return aller('partie', partie(r, configRencontre(r.id, { classe: c.classe, deck: c.deck, graine: hasard() }), 0)); }
    const m = q('[data-i]'); if (m) return ouvrir(+m.dataset.i); if (!q('.fiche-rencontre') && ouverte !== null && !paysage()) fermer();
  };
  dessiner(); if (rang() < 15 && (p.fiche || paysage())) ouvrir(rang15()); viser(); if (c.propose) choisir(); else if (rang() < 15 && !p.fiche && !paysage()) setTimeout(() => { if (el.isConnected && ouverte === null) ouvrir(rang15()); }, 550);
  return { fermer() { libre?.(); fin(); } };
}
