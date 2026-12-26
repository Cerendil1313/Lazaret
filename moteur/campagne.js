// LAZARET — la campagne : règles spéciales des rencontres, progression, affichage.
// Les textes sont dans moteur/cartes/rencontres.js. Chaque rencontre est une « accroche » du moteur (voir noyau.js).
// Le joueur est toujours j = 0, l'adversaire j = 1.
//
//   nouvelleCampagne(classe, graine)      → c (JSON à sauvegarder)
//   rencontreCourante(c)                  → données de la prochaine rencontre, ou null si l'histoire est finie
//   configCampagne(c)                     → configuration à donner à creerPartie
//   terminerRencontre(c, etat)            → { victoire, blessure, soignee, oboles, cercueil, choix:[3 cartes] } et met c à jour
//   prendreCarte(c, i, retirer?)          → prend la carte i proposée (et retire une carte du deck en échange)
//   configRencontre(id, options)          → une rencontre isolée (entraînement, tests)
//   affichage(etat)                       → ce que l'écran doit montrer des règles spéciales (campagne et Descente)
import DONNEES, { ACTES } from './cartes/rencontres.js';
import { DEFS, CARTES, DECKS_DEPART, lireListe } from './cartes.js';
import {
  J, ACCROCHES, accrocher, alea, entier, melanger,
  creature, cadavre, libre, vide, forceDe, position, vivante,
  blesser, blesserHeros, perdreVie, soigner, renforcer, infecter, entraver, detruire,
  deposerCadavre, surgir, surgirQuelquePart, ranimer, retirerCadavre, mettreEnMain, congedier, deplacer,
  lancerAssaut, regler, entravee,
} from './noyau.js';
import { EFFETS, attacherEffets, remplacer, chacune } from './effets.js';

export { ACTES };
export const RENCONTRES = Object.fromEntries(DONNEES.map((r) => [r.id, r]));
export const ORDRE = DONNEES.map((r) => r.id);
/** Le réglage d'une rencontre pour la classe du joueur : la vie de l'adversaire ou, sans vie à prendre, sa mesure propre (Éveil, aube, vie de chaque sœur). Trouvé par sim/regler-campagne.mjs. */
const reglage = (id, classe, defaut) => (RENCONTRES[id].reglage && RENCONTRES[id].reglage[classe]) || defaut;
/** La vie annoncée de l'adversaire, pour cette classe (0 : rien à prendre). Les deux sœurs s'additionnent. */
export const vieAdverse = (id, classe) => { const r = RENCONTRES[id], v = r.vie ? reglage(id, classe, 0) : 0; return id === 'soeurs-sourdine' ? 2 * (v || VIE_SOEUR) : v || r.vie || 0; };

// ————————————————— Outils —————————————————
/** Une règle spéciale frappe : l'interface l'anime. */
export function special(id, titre, j, i, plus) { if (J) J.push({ t: 'special', id, titre, j: j === undefined ? null : j, i: i === undefined ? null : i, ...plus }); }
const mod = (E, id) => (E.mods || []).find((m) => m.id === id) || null;
const col = (i) => 'colonne ' + (i + 1);
function tirer(E, l) { return l[entier(E, l.length)]; }
function colonneAuHasard(E, sauf) { return tirer(E, [0, 1, 2, 3, 4].filter((i) => i !== sauf)); }
function placeAuHasard(E, j) {
  const v = [0, 1, 2, 3, 4].filter((i) => vide(E, j, i)), l = v.length > 0 ? v : [0, 1, 2, 3, 4].filter((i) => libre(E, j, i));
  return l.length > 0 ? tirer(E, l) : -1;
}
/** Tout ce qui peut attaquer attaque. */
function toutAttaque(E, j) {
  const q = [];
  for (let i = 0; i < 5; i++) { const c = E.j[j].table[i]; if (c !== null && c.t === 'c' && !entravee(E, c) && forceDe(E, j, i) > 0) q.push(i); }
  if (q.length > 0) lancerAssaut(E, j, q);
}
const passe = (E, m, j) => (j === 1 && E.phase === 'actions' && E.j[1].attente.length === 0 ? { t: 'passer', j: 1 } : null);
const rienAFrapper = { vie: null, vies: null };

// ————————————————— Cartes propres à la campagne —————————————————
Object.assign(EFFETS, {
  'molosse-famelique': { surMort(E, j, i, c, d, m) { if (m.j === j && m.c.id === 'molosse-famelique') renforcer(E, j, i, d.v.bonus, 0); } },
  'meneuse-du-chenil': { debut: (E, j, i, c, d) => chacune(E, j, (k, o) => { if (o.id === 'molosse-famelique') renforcer(E, j, k, d.v.bonus, 0); }) },
  'valet-du-bourreau': {
    arrivee(E, j, i) {
      const m = mod(E, 'bourreau-de-la-cour'), hache = m ? m.d.hache : 2, o = 1 - j;
      const vers = i + Math.sign(hache - i);
      if (vers !== i && creature(E, o, i) !== null && libre(E, o, vers)) deplacer(E, o, i, vers);
    },
  },
  'organe-rate': { trepas: (E, j, i, c, d) => chacune(E, 1 - j, (k) => infecter(E, 1 - j, k, d.v.peste)) },
  'organe-foie': { trepas: (E, j, i, c, d) => perdreVie(E, 1 - j, d.v.perte, 'organe') },
  'organe-estomac': { trepas: (E, j, i, c, d) => chacune(E, 1 - j, (k) => blesser(E, 1 - j, k, d.v.degats, j, null)) },
  'organe-poumons': { trepas(E) { E.brume.nuit = Math.max(E.brume.nuit, 2); if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: 0 }); } },
  'rat-gonfle': { trepas(E, j, i) { remplacer(E, j, i, 'rat', 0); for (const s of [-1, 1]) if (vide(E, j, i + s)) surgir(E, j, i + s, 'rat'); } },
  'mannequin-cousu': {
    trepas(E, j, i, c, d) {
      const m = mod(E, 'soeurs-sourdine');
      if (m && j === 1) recoudre(E, m, d.v.soin); else soigner(E, j, d.v.soin);
    },
  },
  'flamme-errante': { trepas: (E, j, i, c, d) => blesser(E, 1 - j, i, d.v.degats, j, null) },
  'cage-de-fer': {
    trepas(E, j, i, c) {
      if (!c.x) return;
      const k = { ...c.x, dc: -99 }, a = k.p;
      if (J) J.push({ t: 'retourne', j, i, vers: a, n: k.n, id: k.id, jeton: 0 });
      mettreEnMain(E, a, k);
    },
  },
  'songe-de-fievre': { embuscade: (E, j, i) => entraver(E, 1 - j, i) },
  'racine-noire': { fin: (E, j, i, c, d) => soigner(E, j, d.v.soin) },
});
attacherEffets();

// ════════════════════════════ PROLOGUE ════════════════════════════
/** Montre une bulle de leçon une seule fois. */
function bulle(m, id, etape) {
  if (m.d['b_' + etape]) return false;
  m.d['b_' + etape] = 1;
  const e = RENCONTRES[id].etapes[etape];
  if (J) J.push({ t: 'lecon', etape, texte: e.texte, montre: e.montre });
  return true;
}
accrocher('lecon-premier-venu', {
  debutActions(E, m) {
    if (E.manche === 1) bulle(m, 'lecon-premier-venu', 'main');
    if (E.lanterne === 1) bulle(m, 'lecon-premier-venu', 'lanterne');
  },
  apresAction(E, m, j) {
    if (j === 0 && E.j[0].table.some((c) => c !== null)) bulle(m, 'lecon-premier-venu', 'table');
    if (j === 1 && E.lanterne === 0 && E.j[0].assauts === 0 && E.j[0].table.some((c) => c !== null)) bulle(m, 'lecon-premier-venu', 'assaut');
    if (j === 0 && E.j[0].assauts > 0) bulle(m, 'lecon-premier-venu', 'passer'); // il n'y a plus qu'à passer : c'est le moment de le dire
  },
});
accrocher('lecon-ramasseur', {
  preparer(E) { deposerCadavre(E, 0, 1, 'cadavre-anonyme'); deposerCadavre(E, 1, 3, 'cadavre-anonyme'); },
  debutActions(E, m) { if (E.manche === 1) bulle(m, 'lecon-ramasseur', 'cadavre'); else bulle(m, 'lecon-ramasseur', 'pouvoir'); },
  surMort(E, m, mort) { if (mort.j === 1) bulle(m, 'lecon-ramasseur', 'tuer'); },
});
accrocher('lecon-silhouette', {
  debutManche(E, m) { if (E.manche === 1) bulle(m, 'lecon-silhouette', 'pioche'); },
  debutActions(E, m) {
    if (E.manche === 1) bulle(m, 'lecon-silhouette', 'brume');
    if (E.manche === 2) bulle(m, 'lecon-silhouette', 'saignee');
    if (E.manche === 3) bulle(m, 'lecon-silhouette', 'glisser');
  },
});

// ════════════════════════════ ACTE I ════════════════════════════

// ——— 1. Le Portier : cinq barreaux, et la poix sur la colonne annoncée ———
const POIX = { creature: 3, heros: 2 };
accrocher('portier-de-la-herse', {
  preparer(E, m) { for (let i = 0; i < 5; i++) surgir(E, 1, i, 'barreau-de-herse'); m.d.poix = -1; },
  debutManche(E, m) { m.d.poix = colonneAuHasard(E, m.d.poix); special('poix-annonce', 'La poix tombera sur la ' + col(m.d.poix), 0, m.d.poix); },
  finManche(E, m) {
    const i = m.d.poix, c = E.j[0].table[i];
    special('poix', 'La poix', 0, i);
    if (c !== null && c.t === 'c') blesser(E, 0, i, POIX.creature, 1, null); // masquée : hors d'atteinte
    else if (c === null || c.t === 'x') perdreVie(E, 0, POIX.heros, 'poix');
    if (E.manche % 3 === 0) for (let k = 0; k < 5; k++) if (libre(E, 1, k)) { special('barreau', 'Un barreau se redresse', 1, k); surgir(E, 1, k, 'barreau-de-herse'); break; }
  },
  evaluer: (E, m, j) => { const c = creature(E, 0, m.d.poix); return (j === 0 ? -1 : 1) * (c === null ? (E.j[0].table[m.d.poix] === null ? 1.5 : 0) : Math.min(3, c.vie) * 0.9); },
  affichage: (E, m) => ({
    bandeau: E.phase === 'fin' || m.d.poix < 0 ? null : `La poix tombera sur la ${col(m.d.poix)}`,
    marques: m.d.poix < 0 ? [] : [{ j: 0, i: m.d.poix, icone: 'poix', titre: `Poix : ${POIX.creature} dégâts à la créature, ${POIX.heros} vies si la place est vide`, urgent: true }],
    compteurs: [{ icone: 'barreau', valeur: 3 - (E.manche % 3), max: 3, titre: 'Manches avant qu\'un barreau se redresse' }],
  }),
});

// ——— 2. La Meute : jamais la Lanterne, pas de héros ———
accrocher('meute-du-chenil', {
  preparer(E, m) { m.d.chef = 0; surgir(E, 1, 1, 'molosse-famelique'); surgir(E, 1, 3, 'molosse-famelique'); },
  lanterne: () => 1,
  debutManche(E, m) {
    if (E.manche === 4) { const i = libre(E, 1, 2) ? 2 : placeAuHasard(E, 1); if (i >= 0) { special('meneuse', 'La Meneuse entre', 1, i); surgir(E, 1, i, 'meneuse-du-chenil'); m.d.chef = 1; } return; }
    const nb = E.manche < 3 ? 1 : 2;
    for (let k = 0; k < nb; k++) { const i = placeAuHasard(E, 1); if (i >= 0) surgir(E, 1, i, 'molosse-famelique'); }
    if (m.d.chef === 0 && E.manche > 4) { const i = placeAuHasard(E, 1); if (i >= 0) { surgir(E, 1, i, 'meneuse-du-chenil'); m.d.chef = 1; } }
  },
  avantFinManche(E) { special('meute', 'La Meute attaque'); toutAttaque(E, 1); },
  nbAssauts: (E, m, n, j) => (j === 1 ? 0 : n),
  surMort(E, m, mort) { if (mort.c.id === 'meneuse-du-chenil' && mort.j === 1) m.d.fini = 1; },
  degatsHeros(E, m, n, j, c, sj) {
    if (j !== 1) return n;
    for (let i = 0; i < 5; i++) { const o = creature(E, 1, i); if (o !== null && o.id === 'meneuse-du-chenil') { blesser(E, 1, i, n, sj, null); break; } }
    return 0;
  },
  verifierFin: (E, m) => (E.j[0].vie <= 0 ? { gagnant: 1, raison: 'vie' } : m.d.fini ? { gagnant: 0, raison: 'meneuse' } : false),
  conseil: passe,
  evaluer: (E, m, j) => { // les défenses comptent double : tout attaque à la fin de la manche
    let v = 0;
    for (let i = 0; i < 5; i++) { const o = creature(E, 1, i); if (o !== null && libre(E, 0, i)) v -= forceDe(E, 1, i) * 0.9; if (o !== null && o.id === 'meneuse-du-chenil') v += (9 - o.vie) * 1.5; }
    return j === 0 ? v : -v;
  },
  affichage(E, m) {
    const marques = [];
    for (let i = 0; i < 5; i++) if (creature(E, 1, i) !== null && libre(E, 0, i)) marques.push({ j: 0, i, icone: 'assaut', titre: 'Place ouverte : ton héros sera mordu', urgent: true });
    return {
      bandeau: m.d.chef ? 'Abats la Meneuse' : E.manche < 4 ? `La Meneuse arrive dans ${4 - E.manche} manche${E.manche === 3 ? '' : 's'}` : null,
      marques, compteurs: [], heros: { nom: 'La Meute du chenil', visuel: 'meute-du-chenil', ...rienAFrapper },
    };
  },
});

// ——— 3. La Cloche : toutes les trois manches, la plus faible meurt ———
function plusFaibles(E) {
  let min = Infinity, l = [];
  for (const j of [0, 1]) chacune(E, j, (i, c) => { const s = forceDe(E, j, i) + c.vie; if (s < min) { min = s; l = [{ j, i }]; } else if (s === min) l.push({ j, i }); });
  return l;
}
const avantCloche = (E) => 2 - ((E.manche - 1) % 3); // 2, 1, 0 : 0 = elle sonne à la fin de cette manche
accrocher('cloche-du-couvre-feu', {
  finManche(E) {
    if (avantCloche(E) !== 0) return;
    special('cloche', 'La Cloche sonne');
    for (const p of plusFaibles(E)) { special('cloche-victime', 'La plus faible', p.j, p.i); detruire(E, p.j, p.i); }
    regler(E);
    chacune(E, 1, (i, c) => { if (c.id === 'muet-du-clocher') renforcer(E, 1, i, DEFS[c.c].v.bonus, DEFS[c.c].v.bonus); });
  },
  evaluer(E, m, j) {
    const t = [1, 0.4, 0.15][avantCloche(E)] || 0;
    let v = 0;
    for (const p of plusFaibles(E)) { const c = creature(E, p.j, p.i); v += (p.j === 0 ? -1 : 1) * (forceDe(E, p.j, p.i) + c.vie) * 0.9 * t; }
    return j === 0 ? v : -v;
  },
  affichage(E) {
    const n = avantCloche(E);
    return {
      bandeau: n === 0 ? 'La Cloche sonne à la fin de cette manche' : null,
      marques: n === 0 ? plusFaibles(E).map((p) => ({ ...p, icone: 'cloche', titre: 'La plus faible : la Cloche la prendra', urgent: true })) : [],
      compteurs: [{ icone: 'cloche', valeur: n, max: 2, titre: 'Manches avant la Cloche' }],
    };
  },
});

// ——— 4. Le Marchand d'heures : il parie sa vie contre la tienne ———
export const PARIS = {
  tuer: { texte: 'tu ne tueras aucune de mes créatures cette manche', gagne: (E) => E.j[1].pertes > 0, possible: (E) => E.j[1].table.some((c) => c !== null && c.t === 'c') },
  frapper: { texte: 'tu ne me prendras pas 4 vies cette manche', gagne: (E) => E.j[1].subis >= 4, possible: (E) => E.lanterne === 0 && E.manche > 1 },
  intact: { texte: 'ton héros saignera cette manche', gagne: (E) => E.j[0].subis === 0, possible: (E) => E.manche > 1 },
  nombre: { texte: 'tu finiras la manche sans plus de créatures que moi', gagne: (E) => compter(E, 0) > compter(E, 1), possible: () => true },
  cartes: { texte: 'tu ne joueras pas 2 cartes cette manche', gagne: (E) => E.j[0].jouees >= 2, possible: (E) => E.manche > 1 },
  main: { texte: 'tu finiras la manche avec moins de 3 cartes en main', gagne: (E) => E.j[0].main.length >= 3, possible: () => true },
};
const MISES = [1, 3, 5];
const compter = (E, j) => { let n = 0; for (const c of E.j[j].table) if (c !== null && c.t === 'c') n++; return n; };
accrocher('marchand-d-heures', {
  debutActions(E, m) {
    const l = Object.keys(PARIS).filter((p) => p !== m.d.pari && PARIS[p].possible(E));
    m.d.pari = tirer(E, l); m.d.mise = 0;
    special('pari-annonce', '« Je parie que ' + PARIS[m.d.pari].texte + '. »', 1);
    E.j[0].attente.push({
      type: 'choix', id: 'pari', titre: 'Le Marchand parie', texte: '« Je parie que ' + PARIS[m.d.pari].texte + '. »',
      options: MISES.map((n) => ({ texte: n === 1 ? 'Miser 1 vie' : `Miser ${n} vies`, valeur: n })),
    });
  },
  choix(E, m, j, c, i) { if (c.id === 'pari') { m.d.mise = MISES[i]; special('pari-mise', `Mise : ${MISES[i]}`, 0, null, { nb: MISES[i] }); } },
  finManche(E, m) {
    if (!m.d.mise) return;
    const gagne = PARIS[m.d.pari].gagne(E), n = m.d.mise;
    special('pari', gagne ? 'Pari gagné' : 'Pari perdu', gagne ? 1 : 0, null, { nb: n, gagne: gagne ? 1 : 0 });
    m.d.mise = 0;
    if (gagne) blesserHeros(E, 1, n, 0, null);
    else {
      perdreVie(E, 0, n, 'pari');
      chacune(E, 1, (k, o) => { if (o.id === 'coffre-affame') renforcer(E, 1, k, DEFS[o.c].v.bonus, DEFS[o.c].v.bonus); });
    }
  },
  conseil(E, m, j) { // le robot-joueur mise selon ses chances ; le Marchand joue normalement
    if (j !== 0 || !E.j[0].attente.length || E.j[0].attente[0].type !== 'choix') return null;
    const p = m.d.pari, main = E.j[0].main.length;
    const sur = p === 'main' ? main >= 5 : p === 'nombre' ? compter(E, 0) > compter(E, 1) : p === 'cartes' ? main >= 4 && E.manche >= 4 : p === 'intact' ? E.lanterne === 0 : false;
    return { t: 'choisir', j, i: sur ? 1 : 0 };
  },
  evaluer(E, m, j) { if (!m.d.mise) return 0; const v = (PARIS[m.d.pari].gagne(E) ? 1 : -1) * m.d.mise * 1.6; return j === 0 ? v : -v; },
  affichage(E, m) {
    if (!m.d.pari || E.fin) return null;
    return {
      bandeau: 'Il parie que ' + PARIS[m.d.pari].texte, marques: [],
      compteurs: m.d.mise ? [{ icone: 'pari', valeur: m.d.mise, max: 5, titre: PARIS[m.d.pari].gagne(E) ? 'Mise en jeu : pour l\'instant, tu gagnes' : 'Mise en jeu : pour l\'instant, tu perds' }] : [],
    };
  },
});

// ——— 5. Le Bourreau : la hache tombe sur la colonne annoncée ———
accrocher('bourreau-de-la-cour', {
  preparer(E, m) { m.d.hache = -1; m.d.suivante = 2; },
  debutManche(E, m) { m.d.hache = m.d.suivante; m.d.suivante = colonneAuHasard(E, m.d.hache); special('hache-annonce', 'La hache tombera sur la ' + col(m.d.hache), null, m.d.hache); },
  finManche(E, m) {
    const i = m.d.hache;
    special('hache', 'La hache tombe', null, i);
    for (const j of [E.lanterne, 1 - E.lanterne]) detruire(E, j, i);
  },
  evaluer(E, m, j) {
    let v = 0;
    for (const k of [0, 1]) { const c = creature(E, k, m.d.hache); if (c !== null) v += (k === 0 ? -1 : 1) * (forceDe(E, k, m.d.hache) + 0.8 * c.vie) * 0.85; }
    return j === 0 ? v : -v;
  },
  affichage: (E, m) => (m.d.hache < 0 ? null : {
    bandeau: `La hache tombera sur la ${col(m.d.hache)}`,
    marques: [{ j: null, i: m.d.hache, icone: 'hache', titre: 'Toute créature qu\'on y voit mourra à la fin de la manche', urgent: true }, { j: null, i: m.d.suivante, icone: 'hache', titre: 'Colonne de la manche suivante', urgent: false }],
    compteurs: [],
  }),
});

// ════════════════════════════ ACTE II ════════════════════════════

// ——— 6. Le Miroir : chaque créature posée à découvert a son reflet ———
function refleter(E, i) {
  const c = creature(E, 0, i);
  if (c === null || !vivante(c) || !libre(E, 1, i)) return;
  special('reflet', 'Un reflet apparaît', 1, i);
  const o = surgir(E, 1, i, c.c);
  if (o !== null) o.sc = 1; // un reflet ne laisse pas de cadavre
}
accrocher('miroir-de-la-duchesse', {
  surPose(E, m, j, i) { if (j === 0 && i >= 0) refleter(E, i); },
  debutManche(E) { for (let i = 0; i < 5; i++) refleter(E, i); },
  affichage(E) {
    const marques = [];
    for (let i = 0; i < 5; i++) if (libre(E, 1, i)) marques.push({ j: 1, i, icone: 'miroir', titre: 'Ce qui se tient en face se reflétera ici', urgent: false });
    return { bandeau: 'Le Miroir ne voit pas dans la Brume', marques, compteurs: [] };
  },
});

// ——— 7. L'Intendant : une seule réserve de mana ———
const reserve = (E) => Math.min(18, 2 * E.manche + 2);
accrocher('intendant-des-vivres', {
  mana(E) { for (const p of E.j) { p.mana = p.manaMax = reserve(E); } },
  paiement(E, m, j) { E.j[1 - j].mana = E.j[j].mana; },
  surCarteJouee(E, m, j) { E.j[1 - j].mana = E.j[j].mana; },
  affichage: (E) => ({ bandeau: null, marques: [], compteurs: [{ icone: 'mana', valeur: E.j[0].mana, max: reserve(E), titre: 'Réserve commune : ce que l\'un dépense manque à l\'autre' }] }),
});

// ——— 8. La Table d'opération : cinq organes, un ordre, un sommeil fragile ———
const ORGANES = ['organe-rate', 'organe-foie', 'organe-estomac', 'organe-poumons', 'organe-coeur'];
export const EVEIL_MAX = 9;
function organeCourant(E, m) { for (let i = 0; i < 5; i++) { const c = creature(E, 1, i); if (c !== null && c.id === ORGANES[m.d.rang]) return i; } return -1; }
accrocher('table-d-operation', {
  preparer(E, m) {
    m.d.rang = 0; m.d.eveil = 0; m.d.fautes = []; m.d.max = reglage('table-d-operation', E.j[0].classe, EVEIL_MAX);
    const l = melanger(ORGANES.slice(), E);
    l.forEach((id, i) => surgir(E, 1, i, id));
    deposerCadavre(E, 0, 0, 'cadavre-anonyme'); deposerCadavre(E, 0, 4, 'cadavre-anonyme');
  },
  lanterne: () => 0,
  degatsCreature(E, m, n, j, i, c) {
    if (j !== 1 || !ORGANES.includes(c.id) || c.id === ORGANES[m.d.rang]) return n;
    if (n > 0 && !m.d.fautes.includes(i)) m.d.fautes.push(i);
    return 0;
  },
  degatsHeros(E, m, n, j, c, sj) { if (j !== 1) return n; const i = c >= 0 ? -1 : organeCourant(E, m); if (i >= 0) blesser(E, 1, i, n, sj, null); return 0; },
  surMort(E, m, mort) {
    if (mort.j !== 1 || mort.c.id !== ORGANES[m.d.rang]) return;
    m.d.rang++;
    special('organe', DEFS[mort.c.id].nom + ' : ouvert', 1, mort.i, { rang: m.d.rang });
    if (m.d.rang >= 5) m.d.fini = 1;
  },
  apresAction: (E, m) => convulser(E, m),
  finManche(E, m) { convulser(E, m); eveiller(E, m, 1); },
  verifierFin: (E, m) => (m.d.fini ? { gagnant: 0, raison: 'operation' } : E.j[0].vie <= 0 ? { gagnant: 1, raison: 'vie' } : m.d.eveil >= m.d.max ? { gagnant: 1, raison: 'eveil' } : false),
  conseil: passe,
  evaluer(E, m, j) {
    const i = organeCourant(E, m), c = i >= 0 ? creature(E, 1, i) : null;
    let v = m.d.rang * 16 - m.d.eveil * 2 - m.d.fautes.length * 6 + (m.d.fini ? 200 : 0);
    if (c !== null) { v += (c.vm - c.vie) * 2; const f = creature(E, 0, i); if (f !== null) v += Math.min(c.vie, forceDe(E, 0, i)) * 1.2; }
    const k = E.j[1].table.findIndex((x) => x !== null && x.id === ORGANES[m.d.rang + 1]); // préparer déjà le suivant
    if (k >= 0 && creature(E, 0, k) !== null) v += forceDe(E, 0, k) * 0.5;
    return j === 0 ? v : -v;
  },
  affichage(E, m) {
    const i = organeCourant(E, m), marques = [];
    E.j[1].table.forEach((c, k) => {
      if (c === null || !ORGANES.includes(c.id)) return;
      const r = ORGANES.indexOf(c.id);
      marques.push(k === i ? { j: 1, i: k, icone: 'organe', titre: 'À ouvrir maintenant', urgent: true } : { j: 1, i: k, icone: 'verrou', titre: `N° ${r + 1} dans le carnet : pas encore`, urgent: false, rang: r + 1 });
    });
    return {
      bandeau: i >= 0 ? `À ouvrir : ${DEFS[ORGANES[m.d.rang]].nom}` : null, marques,
      compteurs: [{ icone: 'eveil', valeur: m.d.eveil, max: m.d.max, titre: 'Éveil : +1 par manche, +2 par erreur' }, { icone: 'organe', valeur: m.d.rang, max: 5, titre: 'Organes ouverts' }],
      heros: { nom: 'Le patient', visuel: 'table-d-operation', ...rienAFrapper },
    };
  },
});
function eveiller(E, m, n) { m.d.eveil += n; special('eveil', `Éveil ${Math.min(m.d.eveil, m.d.max)}/${m.d.max}`, 1, null, { nb: n }); }
function convulser(E, m) {
  if (m.d.fautes.length === 0) return;
  const l = m.d.fautes; m.d.fautes = [];
  for (const i of l) { special('convulsion', 'Mauvais organe : il se débat', 1, i); blesser(E, 0, i, 2, 1, null); eveiller(E, m, 2); }
}

// ——— 9. La Mère Vermine : les morts deviennent des Rats ———
accrocher('mere-vermine', {
  finManche(E) {
    for (const j of [1, 0]) for (let i = 0; i < 5; i++) {
      if (cadavre(E, j, i) === null) continue;
      special('vermine', 'Un mort se remet à grouiller', j, i);
      congedier(E, j, i);
      if (j === 1) surgir(E, 1, i, 'rat');
      else if (surgirQuelquePart(E, 1, 'rat') === null) { // plus de place : deux Rats n'en font plus qu'un
        const k = E.j[1].table.findIndex((c) => c !== null && c.id === 'rat');
        if (k >= 0) { congedier(E, 1, k); surgir(E, 1, k, 'rat-gonfle'); }
      }
    }
  },
  evaluer(E, m, j) { let n = 0; for (const k of [0, 1]) for (let i = 0; i < 5; i++) if (cadavre(E, k, i) !== null) n++; return (j === 0 ? -1 : 1) * n * 1.6; },
  affichage(E) {
    const marques = [];
    for (const j of [0, 1]) for (let i = 0; i < 5; i++) if (cadavre(E, j, i) !== null) marques.push({ j, i, icone: 'vermine', titre: 'Deviendra un Rat à la fin de la manche', urgent: true });
    return { bandeau: marques.length ? `${marques.length} mort${marques.length > 1 ? 's' : ''} sur la table : autant de Rats ce soir` : null, marques, compteurs: [] };
  },
});

// ——— 10. Les Sœurs Sourdine : deux vies, à prendre ensemble ———
export const VIE_SOEUR = 16;
const RECOUSUE = 5;
const total = (m) => Math.max(0, m.d.vies[0]) + Math.max(0, m.d.vies[1]);
function recoudre(E, m, n) {
  const l = [0, 1].filter((k) => m.d.vies[k] > 0 && m.d.vies[k] < m.d.max);
  if (l.length === 0) return;
  const k = l.length === 2 && m.d.vies[1] < m.d.vies[0] ? 1 : l[0];
  m.d.vies[k] = Math.min(m.d.max, m.d.vies[k] + n);
  E.j[1].vie = total(m);
  if (J) J.push({ t: 'soinHeros', j: 1, nb: n, reste: E.j[1].vie, soeur: k });
}
accrocher('soeurs-sourdine', {
  preparer(E, m) { const v = m.d.max = reglage('soeurs-sourdine', E.j[0].classe, VIE_SOEUR); m.d.vies = [v, v]; E.j[1].vie = E.j[1].vieMax = 2 * v; },
  degatsHeros(E, m, n, j, c) {
    if (j !== 1 || n <= 0) return n;
    const v = m.d.vies, avant = total(m);
    const l = c < 0 ? [v[0] >= v[1] ? 0 : 1] : c === 2 ? [0, 1] : [c < 2 ? 0 : 1];
    for (const k of l) { v[k] = Math.max(0, v[k] - n); special('soeur-blessee', k === 0 ? "L'Aînée" : 'La Cadette', 1, null, { soeur: k, nb: n, reste: v[k] }); }
    return avant - total(m);
  },
  soinHeros(E, m, n, j) { if (j !== 1) return n; recoudre(E, m, n); return 0; },
  finManche(E, m) {
    const v = m.d.vies, k = v[0] <= 0 && v[1] > 0 ? 0 : v[1] <= 0 && v[0] > 0 ? 1 : -1;
    if (k < 0) return;
    v[k] = RECOUSUE; E.j[1].vie = total(m);
    special('suture', (k === 0 ? "L'Aînée" : 'La Cadette') + ' est recousue', 1, null, { soeur: k });
  },
  evaluer(E, m, j) { // une seule sœur morte ne vaut presque rien : l'équilibre compte
    const v = m.d.vies, e = (Math.abs(v[0] - v[1]) * -0.35) + (v[0] <= 0 || v[1] <= 0 ? -3 : 0);
    return j === 0 ? e : -e;
  },
  affichage(E, m) {
    const v = m.d.vies, seule = (v[0] <= 0) !== (v[1] <= 0);
    return {
      bandeau: seule ? 'Achève la seconde avant la fin de la manche' : null,
      marques: [0, 1, 2, 3, 4].map((i) => ({ j: 1, i, icone: 'suture', titre: i < 2 ? "Derrière : l'Aînée" : i > 2 ? 'Derrière : la Cadette' : 'Derrière : les deux', urgent: false, soeur: i < 2 ? 0 : i > 2 ? 1 : 2 })),
      compteurs: [],
      heros: { nom: 'Les Sœurs Sourdine', visuel: 'soeurs-sourdine', vie: null, vies: [{ nom: "L'Aînée", vie: v[0], vieMax: m.d.max }, { nom: 'La Cadette', vie: v[1], vieMax: m.d.max }] },
    };
  },
});

// ════════════════════════════ ACTE III ════════════════════════════

// ——— 11. Le Juge : le camp le plus lourd est condamné ———
export const PEINE = 3;
function poids(E, j) { let n = 0; chacune(E, j, (i, c) => { if (c.id !== 'temoin-muet') n += forceDe(E, j, i) - c.tf; }); return n; }
accrocher('juge-aux-balances', {
  finManche(E) {
    const a = poids(E, 0), b = poids(E, 1);
    special('pesee', a === b ? 'La balance ne penche pas' : `La balance penche : ${a} contre ${b}`, a > b ? 0 : b > a ? 1 : null, null, { poids: [a, b] });
    if (a > b) perdreVie(E, 0, PEINE, 'jugement'); else if (b > a) blesserHeros(E, 1, PEINE, 0, null);
  },
  evaluer(E, m, j) { const d = poids(E, j) - poids(E, 1 - j); return d > 0 ? -PEINE * 0.75 : d < 0 ? PEINE * 0.75 : 0; },
  affichage(E) {
    const a = poids(E, 0), b = poids(E, 1);
    return {
      bandeau: a === b ? 'Balance égale' : a > b ? `Tu pèses plus lourd : ${PEINE} vies` : `Il pèse plus lourd : ${PEINE} vies`, marques: [],
      compteurs: [{ icone: 'balance', valeur: a, max: null, titre: 'Ton poids' }, { icone: 'balance', valeur: b, max: null, titre: 'Son poids' }],
    };
  },
});

// ——— 12. Le Greffier : tes cartes en cage ———
const CAGES_MAX = 3;
const cages = (E) => E.j[1].table.filter((c) => c !== null && c.id === 'cage-de-fer').length;
accrocher('greffier-des-cages', {
  debutActions(E) {
    if (E.manche < 2 || cages(E) >= CAGES_MAX) return;
    const p = E.j[0], l = p.main.filter((k) => !k.jt && k.dc > -50);
    const i = [0, 1, 2, 3, 4].find((k) => vide(E, 1, k)) ?? [0, 1, 2, 3, 4].find((k) => libre(E, 1, k));
    if (l.length < 2 || i === undefined) return; // il laisse toujours une carte
    let k = l[0];
    for (const o of l) if (DEFS[o.c].cout + o.dc > DEFS[k.c].cout + k.dc) k = o;
    p.main = p.main.filter((o) => o !== k);
    special('saisie', DEFS[k.c].court + ' va en cage', 1, i, { carte: { id: k.id, alt: k.alt, fin: k.fin, n: k.n } });
    const cage = surgir(E, 1, i, 'cage-de-fer');
    if (cage !== null) cage.x = k;
  },
  finManche(E) { const n = cages(E); if (n > 0) { special('loyer', `Loyer des cages : ${n}`, 0, null, { nb: n }); perdreVie(E, 0, n, 'loyer'); } },
  evaluer: (E, m, j) => (j === 0 ? -1 : 1) * cages(E) * 2.2,
  affichage(E) {
    const marques = [];
    E.j[1].table.forEach((c, i) => { if (c !== null && c.id === 'cage-de-fer' && c.x) marques.push({ j: 1, i, icone: 'cage', titre: 'En cage : ' + DEFS[c.x.c].court, urgent: false, carte: { id: c.x.id, alt: c.x.alt, fin: c.x.fin } }); });
    return { bandeau: null, marques, compteurs: [{ icone: 'cage', valeur: marques.length, max: CAGES_MAX, titre: 'Cages : 1 vie de loyer chacune à la fin de la manche' }] };
  },
});

// ——— 13. L'Incendie : tenir pendant que les colonnes brûlent ———
export const AUBE = 7;
const BRULE = [4, 0, 3]; // colonnes perdues à la fin des manches 2, 4 et 6
const ouvertes = (E) => [0, 1, 2, 3, 4].filter((i) => !(E.j[0].ferme & (1 << i)));
accrocher('incendie-de-l-aile-est', {
  preparer(E, m) { m.d.aube = reglage('incendie-de-l-aile-est', E.j[0].classe, AUBE); },
  lanterne: () => 1,
  debutManche(E) {
    const nb = E.manche <= 2 ? 1 : E.manche <= 5 ? 2 : 3;
    for (let k = 0; k < nb; k++) { const i = placeAuHasard(E, 1); if (i >= 0) surgir(E, 1, i, 'flamme-errante', 0, E.manche >= 5 ? 1 : 0); }
  },
  nbAssauts: (E, m, n, j) => (j === 1 ? 0 : n),
  avantFinManche(E) { special('incendie', 'Le feu avance'); toutAttaque(E, 1); },
  finManche(E, m) {
    if (E.manche % 2 === 0 && E.manche / 2 <= BRULE.length) {
      const i = BRULE[E.manche / 2 - 1];
      special('colonne-brulee', 'La ' + col(i) + ' est perdue', 0, i);
      if (E.j[0].table[i] !== null) { if (creature(E, 0, i) !== null) { detruire(E, 0, i, true); regler(E); } else congedier(E, 0, i); }
      if (E.j[0].table[i] !== null) congedier(E, 0, i);
      E.j[0].ferme |= 1 << i;
    }
    if (E.manche >= m.d.aube) m.d.fini = 1;
  },
  degatsHeros(E, m, n, j) { // rien à blesser en face : chaque coup au « héros » éteint une Flamme
    if (j !== 1) return n;
    for (let i = 0; i < 5; i++) if (creature(E, 1, i) !== null) { detruire(E, 1, i, true); break; }
    return 0;
  },
  verifierFin: (E, m) => (E.j[0].vie <= 0 ? { gagnant: 1, raison: 'vie' } : m.d.fini ? { gagnant: 0, raison: 'aube' } : false),
  conseil: passe,
  evaluer(E, m, j) {
    let v = 0;
    for (let i = 0; i < 5; i++) if (creature(E, 1, i) !== null && libre(E, 0, i)) v -= forceDe(E, 1, i) * 0.9;
    if (E.manche % 2 === 0 && E.manche / 2 <= BRULE.length) { const i = BRULE[E.manche / 2 - 1], c = creature(E, 0, i); if (c !== null) v -= (forceDe(E, 0, i) + c.vie) * 0.5; }
    return j === 0 ? v : -v;
  },
  affichage(E, m) {
    const marques = [];
    for (let i = 0; i < 5; i++) if (E.j[0].ferme & (1 << i)) marques.push({ j: 0, i, icone: 'colonne-brulee', titre: 'Perdue : on ne peut plus rien y poser', urgent: false });
    const r = Math.ceil(E.manche / 2) - 1;
    if (r >= 0 && r < BRULE.length) marques.push({ j: 0, i: BRULE[r], icone: 'flamme', titre: E.manche % 2 === 0 ? 'Cette colonne brûle à la fin de la manche' : 'Cette colonne brûlera à la fin de la manche suivante', urgent: E.manche % 2 === 0 });
    return {
      bandeau: `Tiens jusqu'à la fin de la manche ${m.d.aube}`, marques, compteurs: [{ icone: 'aube', valeur: Math.min(E.manche, m.d.aube), max: m.d.aube, titre: "Manches avant l'aube" }],
      heros: { nom: "L'Incendie", visuel: 'incendie-de-l-aile-est', ...rienAFrapper },
    };
  },
});

// ——— 14. Ton Double : ton deck, mains ouvertes, pas de Brume ———
accrocher('ton-double', { mainsOuvertes: () => true, affichage: () => ({ bandeau: 'Vos deux mains sont ouvertes', marques: [], compteurs: [] }) });

// ——— 15. Le Patient Zéro : trois vies, trois règles ———
export const VIES_ZERO = [12, 11, 10];
const PHASES = ['Il dort : son souffle couvre la table une manche sur deux', 'Il appelle : à chaque manche, la première créature que tu perds se relève chez lui', 'Il se lève : les deux camps attaquent à chaque manche'];
accrocher('patient-zero', {
  preparer(E, m) { m.d.phase = 0; const e = E.j[1].vie - VIES_ZERO[0]; m.d.plus = e > 5 ? Math.round(e / 2) : Math.max(-8, e); E.j[1].vie = E.j[1].vieMax = VIES_ZERO[0] + m.d.plus; },   // plus : l'écart voulu pour ta classe, et ce que la Descente lui ajoute étage après étage
  brume(E, m) { if (m.d.phase === 0 && E.manche % 2 === 0) { E.brume.nuit = 1; special('souffle', 'Il expire'); } },
  surMort(E, m, mort) {
    if (m.d.phase !== 1 || mort.j !== 0 || m.d.appel === E.manche || cadavre(E, 0, mort.i) === null || !libre(E, 1, mort.i)) return;
    m.d.appel = E.manche;   // un seul mort par manche : sinon un deck qui sacrifie les siens (le Bûcher) lui livre toute son armée
    special('appel', 'Il appelle ton mort', 1, mort.i);
    ranimer(E, 1, 0, mort.i, 2);
  },
  nbAssauts: (E, m, n, j) => (m.d.phase === 2 ? 1 + E.j[j].assautBonus : n),
  verifierFin(E, m) {
    if (E.j[1].vie > 0 || E.j[0].vie <= 0 || m.d.phase >= 2) return undefined;
    m.d.phase++;
    E.j[1].vie = E.j[1].vieMax = VIES_ZERO[m.d.phase] + (m.d.plus || 0);
    special('phase', PHASES[m.d.phase], 1, null, { phase: m.d.phase + 1 });
    return false;
  },
  evaluer: (E, m, j) => (j === 0 ? 1 : -1) * m.d.phase * 25,
  affichage: (E, m) => ({
    bandeau: PHASES[m.d.phase], marques: [], compteurs: [{ icone: 'phase', valeur: m.d.phase + 1, max: 3, titre: 'Trois vies à prendre' }],
    heros: { nom: 'Le Patient Zéro', visuel: 'patient-zero', vie: E.j[1].vie, vies: null },
  }),
});

// ════════════════════════════ MISE EN PLACE ════════════════════════════
const SANS_DECK = '';
const MISES_EN_PLACE = {
  'lecon-premier-venu': {
    vieJoueur: 15, deckJoueur: 'dogue-du-guet x1, garde-de-la-herse x1, batelier-des-douves x1, verrat-aux-yeux-blancs x1, veteran-rouille x1, equarrisseuse x1, dogue-du-guet x1, garde-de-la-herse x1, verrat-aux-yeux-blancs x1, equarrisseuse x1, ours-de-foire x1, chevaliere-sans-blason x1, garde-de-la-herse x2, verrat-aux-yeux-blancs x2, veteran-rouille x2',
    deck: 'mendiante-du-parvis x1, corneille-des-remparts x1, dogue-du-guet x1, mendiante-du-parvis x1, garde-de-la-herse x1, colporteuse-boiteuse x1, veteran-rouille x1, mendiante-du-parvis x1, dogue-du-guet x1, veteran-rouille x1, verrat-aux-yeux-blancs x1, equarrisseuse x1',
    regles: { brume: false, pouvoir: false, glissements: 0, saigneeMax: 0, remplacement: false, melanger: false, piocheVue: 1, mainDepart: 3, bourseSecond: 0, brumeFerme: 0 },
  },
  'lecon-ramasseur': {
    classe: 'fossoyeurs', vieJoueur: 18,
    deckJoueur: 'dogue-du-guet x1, corneille-des-remparts x1, garde-de-la-herse x1, batelier-des-douves x1, equarrisseuse x1, verrat-aux-yeux-blancs x1, veteran-rouille x1, colporteuse-boiteuse x1, dogue-du-guet x1, equarrisseuse x1, ours-de-foire x1, chevaliere-sans-blason x1, garde-de-la-herse x3, verrat-aux-yeux-blancs x3, veteran-rouille x2, equarrisseuse x2',
    deck: 'mendiante-du-parvis x1, mendiante-du-parvis x1, dogue-du-guet x1, garde-de-la-herse x1, glaneuse-de-dents x1, colporteuse-boiteuse x1, veteran-rouille x1, marcheur-d-ossuaire x1, mendiante-du-parvis x1, garde-de-la-herse x1, equarrisseuse x1, veteran-rouille x1',
    regles: { brume: false, glissements: 0, saigneeMax: 0, remplacement: false, melanger: false, piocheVue: 1, mainDepart: 3, bourseSecond: 0, brumeFerme: 0 },
  },
  'lecon-silhouette': {
    deck: 'corneille-des-remparts x2, semis-de-fer x3, dogue-du-guet x3, garde-de-la-herse x2, batelier-des-douves x2, glaneuse-de-dents x2, equarrisseuse x2, verrat-aux-yeux-blancs x2, veteran-rouille x2',
    regles: { bourseSecond: 0, brumeFerme: 13 },
  },
  'portier-de-la-herse': { deck: SANS_DECK },
  'meute-du-chenil': { deck: SANS_DECK, premier: 1 },
  'cloche-du-couvre-feu': { deck: 'muet-du-clocher x5, garde-de-la-herse x2, lavandiere-de-nuit x2, veteran-rouille x3, semis-de-fer x2, equarrisseuse x2, sonneuse-de-tocsin:B x2, colporteuse-boiteuse x2, l-emmure x1' },
  'marchand-d-heures': { deck: 'coffre-affame x4, garde-de-la-herse x3, semis-de-fer x2, vide-gousset x2, geolier-aux-cent-clefs x3, equarrisseuse x3, verrat-aux-yeux-blancs x2, veteran-rouille x2' },
  'bourreau-de-la-cour': { deck: 'valet-du-bourreau x6, bousculade x3, dogue-du-guet x2, garde-de-la-herse:B x2, veteran-rouille x2, equarrisseuse x3, verrat-aux-yeux-blancs x2, chevaliere-sans-blason x2' },
  'miroir-de-la-duchesse': { deck: SANS_DECK },
  'intendant-des-vivres': { deck: 'mendiante-du-parvis:A x3, dogue-du-guet x3, garde-de-la-herse x3, vieille-nourrice x1, colporteuse-boiteuse x3, verrat-aux-yeux-blancs x3, veteran-rouille x3, equarrisseuse x2, ours-de-foire x1, l-emmure x1' },
  'table-d-operation': { deck: SANS_DECK },
  'mere-vermine': { deck: 'rat-porteur x5, rat-gonfle x3, mendiante-du-parvis x3, lavandiere-de-nuit x3, corneille-des-remparts x2, fievre-des-marais x1, colporteuse-boiteuse x2, garde-de-la-herse x1, verrat-aux-yeux-blancs x2' },
  'soeurs-sourdine': { deck: 'mannequin-cousu x6, semis-de-fer x2, garde-de-la-herse x2, geolier-aux-cent-clefs x2, equarrisseuse x3, modeleuse-de-visages x2, chevaliere-sans-blason x2, bousculade x2, l-emmure x1' },
  'juge-aux-balances': { deck: 'temoin-muet x4, semis-de-fer x3, garde-de-la-herse x3, geolier-aux-cent-clefs x2, veteran-rouille x3, verrat-aux-yeux-blancs x2, bousculade x2, colporteuse-boiteuse:B x3, ours-de-foire x1' },
  'greffier-des-cages': { deck: 'garde-de-la-herse x3, geolier-aux-cent-clefs x3, veteran-rouille x3, semis-de-fer x2, recel x1, equarrisseuse x3, ours-de-foire x2, l-emmure x1, colporteuse-boiteuse x2' },
  'incendie-de-l-aile-est': { deck: SANS_DECK, premier: 1 },
  'ton-double': { deck: 'miroir', premier: 0, regles: { brume: false } },
  'patient-zero': { regles: { brumeFerme: 18 }, deck: 'songe-de-fievre x6, racine-noire x3, corneille-des-remparts x2, veteran-rouille x3, colporteuse-boiteuse x3, equarrisseuse x2, ours-de-foire x2, miasme-rampant:A x1, l-emmure x1' },
};
export const REGLES_CAMPAGNE = { brumeFerme: 14, bourseSecond: 0 };

/** options : { graine, classe, deck, nom, vie, vieMax, vieAdverse, mods } */
export function configRencontre(id, options) {
  const o = options || {}, r = RENCONTRES[id], w = MISES_EN_PLACE[id];
  if (!r || !w) throw new Error('Rencontre inconnue : ' + id);
  const classe = o.classe || 'medecins', deck = o.deck || DECKS_DEPART[classe].cartes;
  const double = w.deck === 'miroir', vie = w.vieJoueur || o.vie || 25;
  return {
    graine: o.graine || 1, premier: w.premier === undefined ? 0 : w.premier, rencontre: id, mods: o.mods,
    regles: { ...REGLES_CAMPAGNE, ...w.regles, ...o.regles },
    joueurs: [
      { nom: o.nom || 'Toi', classe, deck: w.deckJoueur ? lireListe(w.deckJoueur) : deck, vie, vieMax: Math.max(vie, w.vieJoueur || o.vieMax || 25) },
      { nom: r.nom, classe: double ? classe : w.classe || 'neutre', deck: double ? deck : lireListe(w.deck), vie: o.vieAdverse || (r.vie && reglage(id, classe, r.vie)) || 99 },
    ],
  };
}

// ════════════════════════════ L'HISTOIRE, COMBAT APRÈS COMBAT ════════════════════════════
export const BLESSURE = { seuil: 7, perte: 3, max: 3 };
export const ACHARNEMENT = { vies: 3, max: 9 };

export function nouvelleCampagne(classe, graine) {
  return {
    v: 1, classe, rng: (graine || 1) | 0, etape: 0,
    deck: DECKS_DEPART[classe].cartes.map((k) => ({ id: k.id, alt: k.alt })), reserve: [],
    blessures: 0, essais: 0, victoires: 0, defaites: 0, propose: null,
  };
}
export const rencontreCourante = (c) => (c.etape < ORDRE.length ? RENCONTRES[ORDRE[c.etape]] : null);
/** Vie de départ : 25, moins 3 par blessure, plus 3 par échec sur ce combat (le Lazaret s'habitue à toi). */
export const vieCampagne = (c) => 25 - BLESSURE.perte * c.blessures + Math.min(ACHARNEMENT.max, ACHARNEMENT.vies * c.essais);
export function configCampagne(c) {
  const r = rencontreCourante(c);
  if (!r) return null;
  const vie = vieCampagne(c);
  return configRencontre(r.id, { graine: Math.floor(alea(c) * 4294967296), classe: c.classe, deck: c.deck, vie, vieMax: Math.max(25, vie) });
}
/** À appeler quand la partie est finie. Met la campagne à jour et renvoie ce qu'on montre au joueur. */
export function terminerRencontre(c, E) {
  const r = rencontreCourante(c), victoire = !!E.fin && E.fin.gagnant === 0;
  const s = { id: r.id, victoire, blessure: false, soignee: false, oboles: 0, cercueil: null, choix: null, ouvreDescente: false };
  if (!victoire) { c.essais++; c.defaites++; return s; }
  c.victoires++; c.essais = 0;
  const g = r.recompense;
  s.oboles = g.oboles || 0; s.cercueil = g.cercueil || null; s.ouvreDescente = !!g.ouvreDescente;
  if (!r.lecon && E.j[0].vie <= BLESSURE.seuil && c.blessures < BLESSURE.max) { c.blessures++; s.blessure = true; }
  if (g.soin && c.blessures > 0) { c.blessures = 0; s.blessure = false; s.soignee = true; }
  if (g.choixCartes) c.propose = s.choix = proposer(c, g.choixCartes.rarete, g.choixCartes.parmi);
  c.etape++;
  return s;
}
/** Trois cartes : deux de sa classe, une neutre ; l'une d'elles porte une altération. */
export function proposer(c, rarete, nb) {
  const l = [], pris = new Set();
  const altere = entier(c, nb);
  for (let k = 0; k < nb; k++) {
    const pool = Object.values(CARTES).filter((x) => x.rarete === rarete && !pris.has(x.id) && (k === nb - 1 ? x.classe === 'neutre' : x.classe === c.classe));
    const large = pool.length > 0 ? pool : Object.values(CARTES).filter((x) => x.rarete === rarete && !pris.has(x.id) && (x.classe === c.classe || x.classe === 'neutre'));
    const x = large[entier(c, large.length)];
    pris.add(x.id);
    l.push({ id: x.id, alt: k === altere ? (entier(c, 2) ? 'A' : 'B') : null });
  }
  return l;
}
/** Prend la carte i (−1 : aucune). retirer : rang de la carte du deck qui cède sa place (sinon la carte va en réserve). */
export function prendreCarte(c, i, retirer) {
  const k = c.propose && c.propose[i];
  c.propose = null;
  if (!k) return null;
  if (retirer === undefined || retirer === null) c.reserve.push(k);
  else c.reserve.push(c.deck.splice(retirer, 1, k)[0]);
  return k;
}
/** Échange une carte du deck contre une carte de la réserve. */
export function echangerCarte(c, rangDeck, rangReserve) { const a = c.deck[rangDeck]; c.deck[rangDeck] = c.reserve[rangReserve]; c.reserve[rangReserve] = a; }

// ════════════════════════════ AFFICHAGE ════════════════════════════
/**
 * Réunit ce que chaque règle accrochée veut montrer (rencontres, reliques, malédictions).
 * { bandeau, marques:[{j, i, icone, titre, urgent}], compteurs:[{icone, valeur, max, titre}], heros:{nom, visuel, vie, vies} }
 */
export function affichage(E) {
  const a = { bandeau: null, marques: [], compteurs: [], heros: { nom: E.j[1].nom, visuel: null, vie: E.j[1].vie, vies: null } };
  if (E.rencontre && RENCONTRES[E.rencontre]) a.heros.visuel = E.rencontre;
  for (const m of E.mods || []) {
    const h = ACCROCHES[m.id], r = h && h.affichage ? h.affichage(E, m) : null;
    if (!r) continue;
    if (r.bandeau && !a.bandeau) a.bandeau = r.bandeau;
    if (r.marques) a.marques.push(...r.marques);
    if (r.compteurs) a.compteurs.push(...r.compteurs);
    if (r.heros) a.heros = { ...a.heros, ...r.heros };
  }
  return a;
}
export { MISES_EN_PLACE, ACCROCHES, position, retirerCadavre };
