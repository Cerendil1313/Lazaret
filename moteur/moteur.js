// LAZARET — moteur de jeu, interface publique.
//
//   creerPartie(config)      → état
//   actionsLegales(etat, j)  → toutes les actions possibles du joueur j
//   jouer(etat, action)      → applique l'action, renvoie les événements dans l'ordre
//   cloner(etat)             → copie rapide
//   vue(etat, j)             → copie où ce que j ne doit pas voir est caché
//   texteCarte(x, etat?, j?) → texte français d'une carte
//   joueursAttendus(etat), actionParDefaut(etat, j), empreinte(etat), estLegale(etat, action, j)  → pour le réseau
//
// Un match = une configuration + la liste des actions. Même configuration, mêmes actions : même match, partout.
//
// LES ACTIONS (objets JSON ; j = joueur qui agit)
//   { t:'remplacer', j, q:[numéros de cartes à échanger] }        main de départ
//   { t:'garder', j, i:0|1 }                                      choix d'une pioche
//   { t:'choisir', j, i }                                         choix d'une rencontre (pari du Marchand…)
//   { t:'jouer', j, n, e, s }                                     créature ou piège n sur l'emplacement e (s : mana saigné, absent si 0)
//   { t:'jouer', j, n, x:{j,e,v?}, s }                            rituel n sur une cible (e = -1 : héros ; v : destination)
//   { t:'pouvoir', j, x:{j,e} }                                   pouvoir de classe sur le cadavre (j, e)
//   { t:'glisser', j, e, v }                                      de l'emplacement e vers v
//   { t:'assaut', j, q:[emplacements des attaquantes] }
//   { t:'passer', j }   { t:'abandonner', j }
import { DEFS, CARTES, CLASSES, JETONS, CREATURES_CAMPAGNE, definition, texteDefinition } from './cartes.js';
import {
  REGLES, ouvrirJournal, fermerJournal, J, ACCROCHES, appelMods, valeurMods, melanger, nouvelleCarte, piece,
  creature, cadavre, libre, ferme, vivante, forceDe, exsangue, entravee, couverte, trajetBrume, position,
  aSoif, aGarde, aPreste, aPercee, cuirasseDe,
  blesserHeros, perdreVie, soigner, piocher, garder, preparerAttente, gagnerBourses, retirerCadavre, relever,
  congedier, sacrifier, signaler, signalerEnterre, declencher, regler, deplacer, lancerAssaut, sortir,
  debutManche, suivre, finManche, verifierFin, terminer,
} from './noyau.js';
import './effets.js';

export { REGLES, ferme, forceDe, couverte, trajetBrume, exsangue, entravee, creature, cadavre, libre, position };

// ═════════════════════════════ CRÉATION ═════════════════════════════

/**
 * config = {
 *   graine: entier, premier: 0|1|null,
 *   joueurs: [{ nom, classe, deck:[{id, alt, fin}…], vie?, vieMax?, … } ×2],
 *   regles?: { … remplace REGLES }, rencontre?: id, mods?: [{ id, j, d }]
 * }
 */
export function creerPartie(config) {
  const regles = { ...REGLES, ...(config.regles || {}) };
  const graine = (config.graine || 0) >>> 0;
  const E = {
    v: 1, graine, rng: graine | 0,
    manche: 0, phase: 'remplacement', lanterne: 0, premier: 0, tour: 0, passes: 0, gardeLanterne: 0,
    brume: { p: regles.brumeDepart, d: 1, nuit: 0, levee: 0 },
    uid: 1, auras: 0, j: [], fin: null,
    rencontre: config.rencontre || null, mods: null, regles,
  };
  // Le tirage du premier joueur vient de la graine, avant tout le reste.
  const pile = melanger([0, 1], E)[0];
  E.premier = config.premier === 0 || config.premier === 1 ? config.premier : pile;
  E.lanterne = E.tour = E.premier;

  for (let j = 0; j < 2; j++) {
    const c = config.joueurs[j];
    const vieMax = c.vieMax || c.vie || regles.vie;
    const p = {
      nom: c.nom || (j === 0 ? 'Joueur 1' : 'Joueur 2'), classe: c.classe || 'neutre',
      vie: c.vie || vieMax, vieMax, mana: 0, manaMax: 0,
      deck: [], main: [], table: [null, null, null, null, null], ferme: 0,
      attente: [], pret: 0, vues: c.vues || 0,
      pouvoirs: 0, glisses: 0, glisseBonus: 0, assauts: 0, assautBonus: 0, saignees: 0,
      jouees: 0, subis: 0, pertes: 0, fatigue: 0,
      retires: 0, enterres: 0, releves: 0, total: 0, hors: 0,
      rng: (graine ^ (j === 0 ? 0x2f6e2b1 : 0x5bd1e995)) | 0,
    };
    E.j.push(p);
    for (const k of c.deck || []) {
      const carte = nouvelleCarte(E, k.id, k.alt, j, 0, k.fin);
      if (k.dc) carte.dc = k.dc;
      if (DEFS[carte.c].e.aura !== undefined) E.auras = 1;
      p.deck.push(carte);
    }
    p.total = p.deck.length;
    if (regles.melanger) melanger(p.deck, p);
    // Les numéros sont redonnés après le mélange : ils ne disent rien de l'ordre d'origine.
    p.deck.forEach((k, r) => { k.n = E.uid - p.deck.length + r; });
  }
  if (config.mods || config.rencontre) {
    E.mods = [];
    if (config.rencontre) E.mods.push({ id: config.rencontre, j: 1, d: {} });
    for (const m of config.mods || []) E.mods.push({ id: m.id, j: m.j === undefined ? 0 : m.j, d: { ...(m.d || {}) } });
    for (const m of E.mods) if (!ACCROCHES[m.id]) throw new Error('Règle spéciale inconnue : ' + m.id + ' (importer moteur/campagne.js ou moteur/descente.js)');
  }

  const second = 1 - E.premier;
  if (regles.vieSecond) { E.j[second].vieMax += regles.vieSecond; E.j[second].vie += regles.vieSecond; }
  for (let j = 0; j < 2; j++) {
    const n = regles.mainDepart + (j === second ? regles.cartesSecond : 0);
    E.j[j].main = E.j[j].deck.splice(0, n);
  }
  if (regles.bourseSecond) for (let k = 0; k < regles.bourseSecond; k++) E.j[second].main.push(nouvelleCarte(E, 'bourse', null, second, 1));
  if (E.mods !== null) appelMods(E, 'preparer', config);
  if (!regles.remplacement) { E.j[0].pret = E.j[1].pret = 1; commencer(E); }
  return E;
}

function commencer(E) { if (E.j[0].pret && E.j[1].pret) debutManche(E); }

/** Contrôle d'un deck pour le jeu classé. Renvoie la liste des problèmes (vide si tout va bien). */
export function problemesDeck(classe, deck) {
  const r = [];
  if (!CLASSES[classe] || classe === 'neutre') return ['Ordre inconnu.'];
  if (!Array.isArray(deck) || deck.length !== REGLES.deck) r.push(`Un deck compte ${REGLES.deck} cartes (ici ${deck ? deck.length : 0}).`);
  const nb = {}, alt = {}; let leg = 0;
  for (const k of deck || []) {
    const c = CARTES[k.id];
    if (!c) { r.push(`Carte inconnue : ${k.id}.`); continue; }
    if (c.classe !== classe && c.classe !== 'neutre') r.push(`${c.nom} n'appartient pas à cet ordre.`);
    nb[k.id] = (nb[k.id] || 0) + 1;
    if (c.rarete === 'legendaire') { leg++; if (nb[k.id] === 2) r.push(`${c.nom} : un seul exemplaire d'une légendaire.`); }
    else if (nb[k.id] === 3) r.push(`${c.nom} : deux exemplaires au plus.`);
    if (k.alt) {
      if (k.alt !== 'A' && k.alt !== 'B') r.push(`${c.nom} : altération inconnue.`);
      alt[k.id + k.alt] = 1;
    }
  }
  if (leg > 3) r.push('Trois légendaires au plus.');
  if (Object.keys(alt).length > 6) r.push('Six cartes altérées au plus.');
  return r;
}

// ═════════════════════════════ COPIE ═════════════════════════════

function clonerPiece(c) {
  return {
    t: c.t, id: c.id, alt: c.alt, c: c.c, n: c.n, fin: c.fin, p: c.p, jt: c.jt,
    vie: c.vie, vm: c.vm, bf: c.bf, tf: c.tf, m: c.m, k: c.k, a: c.a, vu: c.vu, peste: c.peste, contrat: c.contrat, prime: c.prime, entrave: c.entrave,
    so: c.so, g: c.g, pr: c.pr, pe: c.pe, cu: c.cu, dc: c.dc, hf: c.hf, hv: c.hv, z: c.z, det: c.det, sc: c.sc, x: c.x,
  };
}
function clonerAttente(l) {
  const r = [];
  for (const a of l) r.push(a.type === 'pioche' ? { type: 'pioche', de: a.de, rabais: a.rabais, cartes: a.cartes === null ? null : a.cartes.slice() } : clonerJson(a));
  return r;
}
function clonerJson(o) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(clonerJson);
  const r = {};
  for (const k in o) r[k] = clonerJson(o[k]);
  return r;
}
function clonerJoueur(p) {
  const T = p.table;
  return {
    nom: p.nom, classe: p.classe, vie: p.vie, vieMax: p.vieMax, mana: p.mana, manaMax: p.manaMax,
    deck: p.deck.slice(), main: p.main.slice(),
    table: [
      T[0] === null ? null : clonerPiece(T[0]), T[1] === null ? null : clonerPiece(T[1]), T[2] === null ? null : clonerPiece(T[2]),
      T[3] === null ? null : clonerPiece(T[3]), T[4] === null ? null : clonerPiece(T[4]),
    ], ferme: p.ferme,
    attente: p.attente.length === 0 ? [] : clonerAttente(p.attente), pret: p.pret, vues: p.vues,
    pouvoirs: p.pouvoirs, glisses: p.glisses, glisseBonus: p.glisseBonus, assauts: p.assauts, assautBonus: p.assautBonus, saignees: p.saignees,
    jouees: p.jouees, subis: p.subis, pertes: p.pertes, fatigue: p.fatigue,
    retires: p.retires, enterres: p.enterres, releves: p.releves, total: p.total, hors: p.hors,
    rng: p.rng,
  };
}
export function cloner(E) {
  return {
    v: E.v, graine: E.graine, rng: E.rng,
    manche: E.manche, phase: E.phase, lanterne: E.lanterne, premier: E.premier, tour: E.tour, passes: E.passes, gardeLanterne: E.gardeLanterne,
    brume: { p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: E.brume.levee },
    uid: E.uid, auras: E.auras, j: [clonerJoueur(E.j[0]), clonerJoueur(E.j[1])], fin: E.fin,
    rencontre: E.rencontre, mods: E.mods === null ? null : E.mods.map((m) => ({ id: m.id, j: m.j, d: clonerJson(m.d) })), regles: E.regles,
  };
}

// ═════════════════════════════ COÛTS ET POSSIBILITÉS ═════════════════════════════

/** Coût en mana d'une carte de la main de j, tout compris. */
export function coutDe(E, j, k) {
  const d = DEFS[k.c];
  let c = d.cout + k.dc;
  if (d.e.cout !== undefined) c -= d.e.cout(E, j, d);
  if (E.mods !== null) c = valeurMods(E, 'cout', c, j, k, d);
  return c > 0 ? c : 0;
}
/** { parMana, fois } : prix de la saignée et nombre permis cette manche, créatures comprises. */
export function infoSaignee(E, j) {
  let parMana = E.regles.saigneeCout, fois = E.regles.saignees;
  const T = E.j[j].table;
  for (let i = 0; i < 5; i++) {
    const c = T[i];
    if (c !== null && c.t === 'c' && c.m === 0) {
      const d = DEFS[c.c];
      if (d.e.saignee !== undefined) { if (d.e.saignee.rabais) parMana -= d.v.rabais; if (d.e.saignee.fois) fois += d.v.fois; }
    }
  }
  if (E.mods !== null) { parMana = valeurMods(E, 'coutSaignee', parMana, j); fois = valeurMods(E, 'nbSaignees', fois, j); }
  return { parMana: parMana > 1 ? parMana : 1, fois };   // jamais gratuite, même avec deux Barbiers
}
/** Mana à saigner pour jouer une carte de ce coût : 0 si le mana suffit, -1 si c'est impossible. */
export function saigneeRequise(E, j, cout, d, info) {
  const p = E.j[j], manque = cout - p.mana;
  if (manque <= 0) return 0;
  if (E.regles.saigneeMax <= 0) return -1;
  const s = info || infoSaignee(E, j);
  if (p.saignees >= s.fois) return -1;
  if (manque > E.regles.saigneeMax && !(d && d.saigneeLibre)) return -1;
  return p.vie > manque * s.parMana ? manque : -1;
}
/** Pouvoir de classe : { id, nom, cout, fois, reste, degats… } ou null. */
export function infoPouvoir(E, j) {
  const p = E.j[j], cl = CLASSES[p.classe];
  if (!E.regles.pouvoir || !cl || !cl.pouvoir) return null;
  const w = cl.pouvoir;
  let cout = w.cout, fois = 1, bonus = 0;
  for (let i = 0; i < 5; i++) {
    const c = p.table[i];
    if (c !== null && c.t === 'c' && c.m === 0) {
      const d = DEFS[c.c];
      if (d.e.pouvoir !== undefined && d.e.pouvoir.classe === p.classe) { cout -= d.v.rabais || 0; fois += d.v.fois || 0; bonus += d.v.degats || 0; }
    }
  }
  if (E.mods !== null) { cout = valeurMods(E, 'coutPouvoir', cout, j); fois = valeurMods(E, 'nbPouvoirs', fois, j); }
  return { id: w.id, nom: w.nom, cout: cout > 0 ? cout : 0, fois, reste: Math.max(0, fois - p.pouvoirs), bonus, v: w.v };
}
/** Assauts encore possibles pour j cette manche. */
export function assautsRestants(E, j) {
  const p = E.j[j];
  let n = (E.lanterne === j ? 1 : 0) + p.assautBonus;
  if (E.mods !== null) n = valeurMods(E, 'nbAssauts', n, j);
  return n - p.assauts;
}
export function peutAttaquer(E, j, i) {
  const c = E.j[j].table[i];
  return c !== null && c.t === 'c' && vivante(c) && !entravee(E, c) && forceDe(E, j, i) > 0;
}
function peutGlisser(E, j, i) {
  const c = E.j[j].table[i];
  if (c === null || c.t === 'x') return false;
  if (c.t === 'p') return c.m === 1;
  return !entravee(E, c);
}
const glissesRestants = (E, j) => {
  let n = E.regles.glissements + E.j[j].glisseBonus;
  if (E.mods !== null) n = valeurMods(E, 'nbGlissements', n, j);
  return n - E.j[j].glisses;
};
export { glissesRestants as glissementsRestants };

/** L'emplacement e peut-il recevoir cette carte ? */
function peutPoser(E, j, d, e) {
  if (ferme(E, j, e)) return false;
  const c = E.j[j].table[e];
  if (E.mods !== null && valeurMods(E, 'peutPoser', true, j, e, d) === false) return false;
  if (d.offrande) return c !== null && c.t === 'c' && c.m === 0;
  return true;
}

/** Appelle f(cible) pour chaque cible légale d'un rituel. */
function pourCibles(E, j, d, f) {
  const o = 1 - j;
  switch (d.cible) {
    case null: f(null); return;
    case 'creature': case 'creatureOuHeros':
      for (let i = 0; i < 5; i++) if (creature(E, o, i) !== null) f({ j: o, e: i });
      for (let i = 0; i < 5; i++) if (creature(E, j, i) !== null) f({ j, e: i });
      if (d.cible === 'creatureOuHeros') f({ j: o, e: -1 });
      return;
    case 'adverse': for (let i = 0; i < 5; i++) if (creature(E, o, i) !== null) f({ j: o, e: i }); return;
    case 'adverseContrat': for (let i = 0; i < 5; i++) { const c = creature(E, o, i); if (c !== null && c.contrat === 1 + j) f({ j: o, e: i }); } return;
    case 'alliee': case 'offrande': for (let i = 0; i < 5; i++) if (creature(E, j, i) !== null) f({ j, e: i }); return;
    case 'cadavre': for (const k of [j, o]) for (let i = 0; i < 5; i++) if (cadavre(E, k, i) !== null) f({ j: k, e: i }); return;
    case 'cadavreAllie': for (let i = 0; i < 5; i++) { const x = cadavre(E, j, i); if (x !== null && !x.jt) f({ j, e: i }); } return;
    case 'cadavreRanimable': for (const k of [j, o]) for (let i = 0; i < 5; i++) if (cadavre(E, k, i) !== null && libre(E, j, i)) f({ j: k, e: i }); return;
    case 'deplacement': case 'deplacementAllie': {
      const k = d.cible === 'deplacement' ? o : j;
      for (let i = 0; i < 5; i++) if (creature(E, k, i) !== null) for (const v of [i - 1, i + 1]) if (libre(E, k, v)) f({ j: k, e: i, v });
      return;
    }
    default: throw new Error('Cible inconnue : ' + d.cible);
  }
}

export function actionsLegales(E, j) {
  const r = [];
  if (E.fin !== null) return r;
  const p = E.j[j];
  if (E.phase === 'remplacement') {
    if (p.pret) return r;
    const ch = p.main.filter((k) => !k.jt);
    for (let m = 0; m < 1 << ch.length; m++) r.push({ t: 'remplacer', j, q: ch.filter((_, i) => m & (1 << i)).map((k) => k.n) });
    return r;
  }
  if (p.attente.length > 0) {
    const a = p.attente[0];
    if (a.type === 'pioche') for (let i = 0; i < a.cartes.length; i++) r.push({ t: 'garder', j, i });
    else for (let i = 0; i < a.options.length; i++) r.push({ t: 'choisir', j, i });
    return r;
  }
  if (E.phase !== 'actions' || E.tour !== j || E.j[1 - j].attente.length > 0) return r;

  // Cartes
  const info = infoSaignee(E, j);
  for (const k of p.main) {
    const d = DEFS[k.c], cout = coutDe(E, j, k), s = saigneeRequise(E, j, cout, d, info);
    if (s < 0) continue;
    if (d.rituel) pourCibles(E, j, d, (x) => { const a = { t: 'jouer', j, n: k.n }; if (x) a.x = x; if (s) a.s = s; r.push(a); });
    else for (let e = 0; e < 5; e++) if (peutPoser(E, j, d, e)) { const a = { t: 'jouer', j, n: k.n, e }; if (s) a.s = s; r.push(a); }
  }
  // Pouvoir de classe
  const w = infoPouvoir(E, j);
  if (w !== null && w.reste > 0 && w.cout <= p.mana) {
    for (const k of [j, 1 - j]) for (let e = 0; e < 5; e++) if (cadavre(E, k, e) !== null && (w.id !== 'relever' || libre(E, j, e))) r.push({ t: 'pouvoir', j, x: { j: k, e } });
  }
  // Glisser
  if (glissesRestants(E, j) > 0) {
    for (let e = 0; e < 5; e++) if (peutGlisser(E, j, e)) for (const v of [e - 1, e + 1]) if (libre(E, j, v) && placeOuverte(E, j, v)) r.push({ t: 'glisser', j, e, v });
  }
  // Assaut : tous les choix d'attaquantes
  if (assautsRestants(E, j) > 0) {
    const q = [];
    for (let e = 0; e < 5; e++) if (peutAttaquer(E, j, e)) q.push(e);
    for (let m = (1 << q.length) - 1; m > 0; m--) r.push({ t: 'assaut', j, q: q.filter((_, i) => m & (1 << i)) });
  }
  r.push({ t: 'passer', j });
  return r;
}
const placeOuverte = (E, j, e) => E.mods === null || valeurMods(E, 'peutPoser', true, j, e, null) !== false;

const memeAction = (a, b) => canonique(a) === canonique(b);
/** L'action est-elle permise maintenant ? (réseau, interface) */
export function estLegale(E, a, j) {
  if (!a || E.fin !== null || (j !== undefined && a.j !== j)) return false;
  if (a.t === 'abandonner') return a.j === 0 || a.j === 1;
  if (a.t === 'remplacer') {
    const p = E.j[a.j];
    return E.phase === 'remplacement' && !!p && !p.pret && Array.isArray(a.q) && new Set(a.q).size === a.q.length && a.q.every((n) => p.main.some((k) => k.n === n && !k.jt));
  }
  if (a.t === 'assaut' && Array.isArray(a.q)) a = { ...a, q: a.q.slice().sort((x, y) => x - y) };
  return actionsLegales(E, a.j).some((b) => memeAction(a, b));
}

// ═════════════════════════════ JOUER ═════════════════════════════

/**
 * Applique une action et renvoie ses événements. Lève une erreur si elle est illégale.
 * opt.muet : aucun événement (simulation). opt.sur : l'action vient d'actionsLegales, on ne la revérifie pas.
 */
export function jouer(E, a, opt) {
  if (!(opt && opt.sur) && !estLegale(E, a)) throw new Error('Action illégale : ' + JSON.stringify(a) + ' (manche ' + E.manche + ', phase ' + E.phase + ', tour de ' + E.tour + ')');
  ouvrirJournal(!(opt && opt.muet));
  agir(E, a);
  return fermerJournal() || [];
}

function agir(E, a) {
  const j = a.j;
  switch (a.t) {
    case 'remplacer': remplacerMain(E, j, a.q); return;
    case 'garder':
      garder(E, j, a.i);
      finChoix(E);
      return;
    case 'choisir': {
      const c = E.j[j].attente.shift();
      if (J) J.push({ t: 'choisi', j, id: c.id, i: a.i });
      for (const m of E.mods || []) { const h = ACCROCHES[m.id]; if (h.choix) h.choix(E, m, j, c, a.i); }
      regler(E);
      preparerAttente(E, j);
      finChoix(E);
      return;
    }
    case 'abandonner':
      if (J) J.push({ t: 'abandon', j });
      terminer(E, 1 - j, 'abandon');
      return;
    case 'passer':
      if (J) J.push({ t: 'passe', j });
      E.passes++;
      if (E.passes >= 2) finManche(E); else E.tour = 1 - j;
      return;
    case 'jouer': if (jouerCarte(E, j, a)) finAction(E, j); else if (!verifierFin(E)) E.passes = 0; return;
    case 'pouvoir': utiliserPouvoir(E, j, a.x); finAction(E, j); return;
    case 'glisser': {
      const c = E.j[j].table[a.e];
      E.j[j].glisses++;
      deplacer(E, j, a.e, a.v);
      regler(E);
      signaler(E, j, 'surGlisse', c);
      if (E.mods !== null) { appelMods(E, 'surGlisse', j, c); regler(E); }
      finAction(E, j);
      return;
    }
    case 'assaut': lancerAssaut(E, j, a.q); finAction(E, j); return;
    default: throw new Error('Action inconnue : ' + a.t);
  }
}

/** Après un choix : tant qu'un joueur a encore à choisir, rien ne bouge (l'ordre des réponses ne compte pas). */
function finChoix(E) {
  if (E.j[0].attente.length > 0 || E.j[1].attente.length > 0) return;
  if (E.phase === 'pioche') suivre(E); else verifierFin(E);
}

function finAction(E, j) {
  if (verifierFin(E)) return;
  if (E.mods !== null) { appelMods(E, 'apresAction', j); regler(E); if (verifierFin(E)) return; }
  E.passes = 0;
  E.tour = 1 - j;
}

function remplacerMain(E, j, q) {
  const p = E.j[j];
  const rendues = p.main.filter((k) => q.includes(k.n));
  if (rendues.length > 0) {
    // On pioche d'abord les remplaçantes, puis on rend les refusées et on mélange : on ne peut pas les retoucher.
    const neuves = p.deck.splice(0, rendues.length);
    let r = 0;
    p.main = p.main.map((k) => (q.includes(k.n) ? neuves[r++] : k));
    p.deck.push(...rendues);
    if (E.regles.melanger) melanger(p.deck, p);
  }
  p.pret = 1;
  if (J) J.push({ t: 'remplace', j, nb: rendues.length, cartes: p.main.map((k) => ({ id: k.id, alt: k.alt, n: k.n, fin: k.fin })) });
  commencer(E);
}

/** Renvoie false si la carte est « libre » (Bourse) : le joueur garde la main. */
function jouerCarte(E, j, a) {
  const p = E.j[j];
  const r = p.main.findIndex((k) => k.n === a.n), k = p.main[r], d = DEFS[k.c];
  const cout = coutDe(E, j, k), info = infoSaignee(E, j), saigne = Math.max(0, cout - p.mana);
  const paye = cout - saigne;
  p.main.splice(r, 1);
  p.mana -= paye;
  if (E.mods !== null) appelMods(E, 'paiement', j, paye);
  let masquee = !d.rituel && (couverte(E, a.e) || d.tenace);
  if (masquee && E.mods !== null) masquee = valeurMods(E, 'masquee', true, j, a.e);
  if (J) {
    const ev = { t: 'joue', j, n: k.n, id: k.id, alt: k.alt, fin: k.fin, type: d.type, cout, mana: paye };
    if (d.rituel) { if (a.x) ev.x = a.x; } else { ev.e = a.e; ev.masquee = masquee ? 1 : 0; }
    J.push(ev);
  }
  if (saigne > 0) {
    p.saignees++;
    perdreVie(E, j, saigne * info.parMana, 'saignee');
    signaler(E, j, 'surSaignee', saigne);
    if (E.mods !== null) appelMods(E, 'surSaignee', j, saigne);
    regler(E);
  }
  if (k.id !== 'bourse') p.jouees++;
  if (d.rituel) {
    sortir(E, k);
    d.e.rituel(E, j, a.x || null, d, k);
    regler(E);
    if (k.id === 'bourse') { signaler(E, j, 'surBourse', k); regler(E); }
    if (E.mods !== null) { appelMods(E, 'surCarteJouee', j, k, d); regler(E); }
    return k.id !== 'bourse';
  }
  poser(E, j, k, d, a.e, cout, masquee);
  if (E.mods !== null) { appelMods(E, 'surCarteJouee', j, k, d); regler(E); }
  return true;
}

function poser(E, j, k, d, e, cout, masquee) {
  const T = E.j[j].table;
  let enterre = null;
  if (T[e] !== null && d.offrande) { sacrifier(E, j, e); regler(E); }
  if (T[e] !== null) {
    if (T[e].t === 'x') {
      enterre = T[e]; T[e] = null; sortir(E, enterre);
      if (J) J.push({ t: 'enterre', j, i: e, id: enterre.id, n: enterre.n });
    } else congedier(E, j, e);
  }
  const c = piece(d.piege ? 'p' : 'c', k, d);
  c.k = cout;
  c.m = masquee ? 1 : 0;
  c.a = masquee && d.creature && d.e.arrivee !== undefined ? 1 : 0;
  T[e] = c;
  if (J) J.push({ t: 'pose', j, i: e, n: c.n, id: c.id, alt: c.alt, fin: c.fin, type: c.t, masquee: c.m, cout });
  if (enterre !== null) { signalerEnterre(E, j, enterre); regler(E); }
  if (!masquee && d.creature && T[e] === c) declencher(E, 'arrivee', j, e, c, d);
  if (E.mods !== null) { const pos = position(E, c); appelMods(E, 'surPose', j, pos < 0 ? -1 : pos % 5, c); }
  regler(E);
}

function utiliserPouvoir(E, j, x) {
  const p = E.j[j], w = infoPouvoir(E, j);
  p.pouvoirs++;
  p.mana -= w.cout;
  if (E.mods !== null) appelMods(E, 'paiement', j, w.cout);
  if (J) J.push({ t: 'pouvoir', j, id: w.id, nom: w.nom, cout: w.cout, x });
  switch (w.id) {
    case 'dissequer': retirerCadavre(E, j, x.j, x.e); piocher(E, j, w.v.cartes); break;
    case 'detrousser': retirerCadavre(E, j, x.j, x.e); gagnerBourses(E, j, w.v.bourses); break;
    case 'relever': relever(E, j, x.j, x.e, w.v.bonus, w.v.bonus); break;
    case 'boire': retirerCadavre(E, j, x.j, x.e); soigner(E, j, w.v.soin); break;
    case 'bruler': retirerCadavre(E, j, x.j, x.e); blesserHeros(E, 1 - j, w.v.degats + w.bonus, j, null); break;
    default: throw new Error('Pouvoir inconnu : ' + w.id);
  }
  regler(E);
  signaler(E, j, 'surPouvoir', x);
  if (E.mods !== null) appelMods(E, 'surPouvoir', j, x);
  regler(E);
}

// ═════════════════════════════ RÉSEAU ═════════════════════════════

/** Qui doit fournir la prochaine action : [0], [1], [0, 1] (choix simultanés) ou [] (partie finie). */
export function joueursAttendus(E) {
  if (E.fin !== null) return [];
  if (E.phase === 'remplacement') return [0, 1].filter((j) => !E.j[j].pret);
  const r = [0, 1].filter((j) => E.j[j].attente.length > 0);
  return r.length > 0 ? r : [E.tour];
}
/** L'action jouée à la place d'un joueur absent. */
export function actionParDefaut(E, j) {
  if (E.fin !== null) return null;
  const p = E.j[j];
  if (E.phase === 'remplacement') return p.pret ? null : { t: 'remplacer', j, q: [] };
  if (p.attente.length > 0) return p.attente[0].type === 'pioche' ? { t: 'garder', j, i: 0 } : { t: 'choisir', j, i: 0 };
  if (E.j[1 - j].attente.length > 0 || E.tour !== j) return null;
  return { t: 'passer', j };
}

/** Écriture JSON aux clés triées : deux états égaux donnent toujours le même texte. */
function canonique(o) {
  if (o === null || typeof o !== 'object') return JSON.stringify(o === undefined ? null : o);
  if (Array.isArray(o)) return '[' + o.map(canonique).join(',') + ']';
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonique(o[k])).join(',') + '}';
}
/** Résumé de tout l'état en 11 caractères : si deux téléphones ont la même empreinte, ils ont la même partie. */
export function empreinte(E) {
  const s = canonique(E);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

/** Rejoue un match entier : renvoie l'état final. */
export function rejouer(config, actions, opt) {
  const E = creerPartie(config);
  for (const a of actions) jouer(E, a, opt);
  return E;
}

// ═════════════════════════════ CE QUE VOIT UN JOUEUR ═════════════════════════════

const cartonCache = (p) => ({ id: '?', alt: null, c: '?', n: 0, fin: null, p, jt: 0, dc: 0, bf: 0, bv: 0 });

/**
 * Copie où j ne voit que ce qu'il a le droit de voir. Restent visibles : sa main, le nombre de cartes de l'autre
 * (et ses Bourses, gagnées à la vue de tous), le mana dépensé pour chaque carte masquée.
 * Une carte masquée adverse devient « ?N » : une créature moyenne à N mana. On peut jouer sur cette copie.
 */
export function vue(E, j) {
  const V = cloner(E), o = 1 - j, moi = V.j[j], lui = V.j[o];
  const ouvert = E.mods !== null && valeurMods(E, 'mainsOuvertes', false, j) === true;
  V.graine = 0; V.rng = 0; moi.rng = 0; lui.rng = 0;
  // Son propre deck : composition connue, ordre inconnu (sauf ce qu'il a lui-même mis dessous, qu'il doit retenir).
  moi.deck = moi.deck.map(() => cartonCache(j));
  lui.deck = lui.deck.map(() => cartonCache(o));
  if (!ouvert) lui.main = lui.main.map((k) => (k.id === 'bourse' ? k : cartonCache(o)));
  lui.attente = lui.attente.map((a) => (a.type === 'pioche' && a.cartes !== null ? { ...a, cartes: a.cartes.map(() => cartonCache(o)) } : a));
  for (let i = 0; i < 5; i++) {
    const c = lui.table[i];
    if (c === null || c.m === 0 || c.vu === 1) continue;
    const cle = '?' + Math.min(12, Math.max(0, c.k)), d = DEFS[cle];
    lui.table[i] = { ...c, t: 'c', id: '?', alt: null, c: cle, fin: null, vie: d.vie, vm: d.vie, bf: 0, hf: 0, hv: 0, a: 0, dc: 0, z: 0, x: null };
  }
  return V;
}

/** La liste triée des cartes qui restent dans le deck de j (information que j connaît). */
export function resteDeck(E, j) {
  return E.j[j].deck.map((k) => ({ id: k.id, alt: k.alt, fin: k.fin })).sort((a, b) => DEFS[a.id].cout - DEFS[b.id].cout || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Les événements d'une action, tels que j a le droit de les voir. */
export function vueEvenements(evts, j, E) {
  const ouvert = E && E.mods !== null && valeurMods(E, 'mainsOuvertes', false, j) === true;
  const r = [];
  for (const e of evts) {
    if (e.j === undefined || e.j === j || ouvert) { r.push(e); continue; }
    switch (e.t) {
      case 'choix': r.push({ t: e.t, j: e.j, de: e.de, nb: e.cartes.length }); break;
      case 'pioche': r.push({ t: e.t, j: e.j, de: e.de, n: 0, id: '?' }); break;
      case 'remplace': r.push({ t: e.t, j: e.j, nb: e.nb }); break;
      case 'joue': r.push(e.masquee ? { t: e.t, j: e.j, n: e.n, id: '?', type: '?', cout: e.cout, mana: e.mana, e: e.e, masquee: 1 } : e); break;
      case 'pose': r.push(e.masquee ? { t: e.t, j: e.j, i: e.i, n: e.n, id: '?', type: '?', masquee: 1, cout: e.cout } : e); break;
      default: r.push(e);
    }
  }
  return r;
}

// ═════════════════════════════ TEXTES ═════════════════════════════

/**
 * Texte français d'une carte. x : identifiant, carte {id, alt} ou pièce de la table.
 * Avec un état (et le joueur), ajoute la valeur actuelle des cartes qui comptent quelque chose.
 */
export function texteCarte(x, E, j) {
  const id = typeof x === 'string' ? x : x.id;
  if (id === '?') return '';
  const d = definition(id, typeof x === 'string' ? null : x.alt);
  let t = texteDefinition(d);
  if (E && d.e.compteur !== undefined) {
    const n = d.e.compteur(E, j === undefined ? (typeof x === 'string' ? 0 : x.p) : j, d);
    t += ` (${n} pour l'instant.)`;
  }
  return t;
}

/** Tout ce qu'il faut pour dessiner une carte ou une pièce : nom, coût et valeurs actuelles, texte, états. */
export function donneesCarte(x, E, j) {
  if (x.id === '?') return { id: '?', nom: 'Carte masquée', type: '?', cout: x.k || 0, texte: '' };
  const d = definition(x.id, x.alt);
  const r = {
    id: d.id, alt: d.alt, fin: x.fin || null, nom: d.nom, court: d.court, nomAlteration: d.nomAlteration, type: d.type, rarete: d.rarete, classe: d.classe,
    cout: d.cout, coutBase: d.cout, texte: texteCarte(x, E, j), ambiance: d.ambiance, cible: d.cible, offrande: d.offrande, tenace: d.tenace,
  };
  if (d.creature) { r.force = r.forceBase = d.force; r.vie = r.vieBase = d.vie; }
  if (E && x.t === undefined && x.n && j !== undefined) { r.cout = coutDe(E, j, x); if (d.creature) { r.force = d.force + x.bf; r.vie = d.vie + x.bv; } }
  if (E && x.t === 'c') {
    const pos = position(E, x), k = pos >= 5 ? 1 : 0;
    if (pos >= 0) {
      r.force = forceDe(E, k, pos % 5); r.vie = x.vie; r.vieMax = x.vm;
      r.etats = {
        masquee: x.m, peste: x.peste, contrat: x.contrat, prime: x.prime, entravee: entravee(E, x) ? 1 : 0,
        soif: aSoif(x) ? 1 : 0, garde: aGarde(x) ? 1 : 0, preste: aPreste(x) ? 1 : 0, percee: aPercee(E, k, x) ? 1 : 0, cuirasse: cuirasseDe(x),
      };
    }
  }
  return r;
}

/** Ce que la rencontre veut afficher à l'écran : [{ id, titre, valeur, texte }]. */
export function infosRencontre(E) {
  const r = [];
  for (const m of E.mods || []) { const h = ACCROCHES[m.id]; if (h && h.infos) r.push(...h.infos(E, m)); }
  return r;
}

export const CATALOGUE = { CARTES, JETONS, CREATURES_CAMPAGNE };
