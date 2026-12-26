// LAZARET — noyau du moteur : l'état, les gestes de base et l'ordre de résolution.
// Aucune dépendance, aucune horloge, aucun Math.random : tout vient de la graine.
// Le code des cartes est dans effets.js, l'interface publique dans moteur.js.
//
// ÉTAT (tout est du JSON)
//   E.j[0|1].table[0..4] : null, ou une pièce { t:'c' créature | 'p' piège | 'x' cadavre, … }
//   Pièce : id, alt, c (clé de définition), n (numéro unique), fin (finition), p (maître d'origine), jt (1 = jeton),
//     vie, vm (vie max), bf (bonus force), tf (bonus de force cette manche), m (masquée), k (mana dépensé, public),
//     a (Arrivée en attente), vu (déjà vue par l'adversaire), peste, contrat (0, ou 1 + joueur), prime,
//     entrave (dernière manche d'entrave), so g pr pe cu (mots-clés reçus : Soif, Garde, Preste, Percée, Cuirasse),
//     dc hf hv (coût, force, vie portés par la carte elle-même), z (mémoire de l'effet), det (détruite), sc (sans cadavre), x (contenu)
//   Carte en main ou en deck : { id, alt, c, n, fin, p, jt, dc, bf, bv } — jamais modifiée sur place.
import { DEFS } from './cartes.js';

export const REGLES = {
  vie: 25, deck: 30, mainDepart: 4, mainMax: 9,
  manaDepart: 2, manaMax: 10,
  brume: true, brumeLargeur: 2, brumeDepart: 0,
  glissements: 1,
  saignees: 1, saigneeMax: 2, saigneeCout: 2,
  seuilExsangue: 10,
  brumeFerme: 10,
  contagion: 1,
  bourseSecond: 0, cartesSecond: 0, vieSecond: 0,
  remplacement: true, piocheManche: 1, piocheVue: 2,
  pouvoir: true, melanger: true,
  mancheMax: 60, // garde-fou : au-delà, match nul
};

// ————————————————— Journal des événements —————————————————
/** Liste des événements de l'action en cours, ou null quand on simule en silence. */
export let J = null;
export function ouvrirJournal(actif) { J = actif ? [] : null; blessees.length = 0; }
export function fermerJournal() { const r = J; J = null; return r; }

// ————————————————— Hasard à graine (mulberry32) —————————————————
/** o porte son propre état de hasard (champ rng) : la partie, ou un joueur. */
export function alea(o) {
  let t = (o.rng = (o.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const entier = (o, n) => Math.floor(alea(o) * n);
export function melanger(tab, o) {
  for (let i = tab.length - 1; i > 0; i--) { const k = Math.floor(alea(o) * (i + 1)); const x = tab[i]; tab[i] = tab[k]; tab[k] = x; }
  return tab;
}

// ————————————————— Points d'accroche (rencontres, reliques, malédictions) —————————————————
// E.mods = null, ou [{ id, j (à qui il appartient), d (mémoire JSON) }] ; ACCROCHES[id] = fonctions facultatives.
export const ACCROCHES = Object.create(null);
export function accrocher(id, crochets) { ACCROCHES[id] = crochets; return crochets; }
export function appelMods(E, nom, a, b, c, d) {
  for (const m of E.mods) { const h = ACCROCHES[m.id]; if (h !== undefined && h[nom] !== undefined) h[nom](E, m, a, b, c, d); }
}
export function valeurMods(E, nom, val, a, b, c, d) {
  for (const m of E.mods) {
    const h = ACCROCHES[m.id];
    if (h !== undefined && h[nom] !== undefined) { const r = h[nom](E, m, val, a, b, c, d); if (r !== undefined) val = r; }
  }
  return val;
}

// ————————————————— Pièces et cartes —————————————————
export function nouvelleCarte(E, id, alt, p, jt, fin) {
  const c = alt ? id + ':' + alt : id;
  if (DEFS[c] === undefined) throw new Error('Carte inconnue : ' + c);
  return { id, alt: alt || null, c, n: E.uid++, fin: fin || null, p, jt: jt ? 1 : 0, dc: 0, bf: 0, bv: 0 };
}
export function piece(t, k, d) {
  const vm = t === 'c' ? Math.max(1, d.vie + k.bv) : 0;
  return {
    t, id: k.id, alt: k.alt, c: k.c, n: k.n, fin: k.fin, p: k.p, jt: k.jt,
    vie: vm, vm, bf: k.bf, tf: 0, m: 0, k: 0, a: 0, vu: 0, peste: 0, contrat: 0, prime: 0, entrave: 0,
    so: 0, g: 0, pr: 0, pe: 0, cu: 0, dc: k.dc, hf: k.bf, hv: k.bv, z: 0, det: 0, sc: 0, x: null,
  };
}
function cadavreDe(c) {
  return {
    t: 'x', id: c.id, alt: c.alt, c: c.c, n: c.n, fin: c.fin, p: c.p, jt: c.jt,
    vie: 0, vm: 0, bf: 0, tf: 0, m: 0, k: 0, a: 0, vu: 1, peste: c.peste > 0 ? 1 : 0, contrat: 0, prime: 0, entrave: 0,
    so: 0, g: 0, pr: 0, pe: 0, cu: 0, dc: c.dc, hf: c.hf, hv: c.hv, z: 0, det: 0, sc: 0, x: c.x,
  };
}
/** Une carte quitte la partie pour de bon (comptée, pour vérifier que rien ne se perd). */
export function sortir(E, c) { if (!c.jt) E.j[c.p].hors++; }

// ————————————————— Lecture de la table —————————————————
export const vivante = (c) => c.vie > 0 && c.det === 0;
/** La créature visible à cet emplacement, ou null. */
export function creature(E, j, i) {
  if (i < 0 || i > 4) return null;
  const c = E.j[j].table[i];
  return c !== null && c.t === 'c' && c.m === 0 ? c : null;
}
export function cadavre(E, j, i) {
  if (i < 0 || i > 4) return null;
  const c = E.j[j].table[i];
  return c !== null && c.t === 'x' ? c : null;
}
/** Emplacement fermé (colonne brûlée…) : plus rien ne peut s'y tenir. E.j[j].ferme est un masque de bits. */
export const ferme = (E, j, i) => (E.j[j].ferme & (1 << i)) !== 0;
/** Ni créature ni piège (un cadavre ne gêne pas : il sera enterré). */
export function libre(E, j, i) {
  if (i < 0 || i > 4 || (E.j[j].ferme & (1 << i)) !== 0) return false;
  const c = E.j[j].table[i];
  return c === null || c.t === 'x';
}
export function vide(E, j, i) { return i >= 0 && i <= 4 && E.j[j].table[i] === null && (E.j[j].ferme & (1 << i)) === 0; }
/** Position d'une pièce : 5 × joueur + emplacement, ou -1 si elle a quitté la table. */
export function position(E, c) {
  const a = E.j[0].table, b = E.j[1].table;
  for (let i = 0; i < 5; i++) { if (a[i] === c) return i; if (b[i] === c) return 5 + i; }
  return -1;
}
export const exsangue = (E, j) => E.j[j].vie <= E.regles.seuilExsangue;

export function forceDe(E, j, i) {
  const c = E.j[j].table[i];
  if (c === null || c.t !== 'c') return 0;
  const d = DEFS[c.c];
  let f = d.force + c.bf + c.tf;
  if (d.e.force !== undefined) f += d.e.force(E, j, i, c, d);
  if (E.auras > 0) {
    const T = E.j[j].table;
    for (let k = 0; k < 5; k++) {
      const o = T[k];
      if (k !== i && o !== null && o.t === 'c' && o.m === 0) { const od = DEFS[o.c]; if (od.e.aura !== undefined) f += od.e.aura(E, j, k, o, od); }
    }
  }
  if (E.mods !== null) f = valeurMods(E, 'force', f, j, i, c);
  return f > 0 ? f : 0;
}
export const aSoif = (c) => c.so > 0 || DEFS[c.c].soif > 0;
export const aGarde = (c) => c.g > 0 || DEFS[c.c].garde > 0;
export const aPreste = (c) => c.pr > 0 || DEFS[c.c].preste > 0;
export const cuirasseDe = (c) => c.cu + DEFS[c.c].cuirasse;
export function aPercee(E, j, c) {
  const d = DEFS[c.c];
  return c.pe > 0 || d.percee > 0 || (d.e.percee !== undefined && d.e.percee(E, j, c, d));
}

// ————————————————— Vie et blessures —————————————————
const blessees = []; // créatures blessées à prévenir (« quand il est blessé et survit »)

/** Dégâts à une créature. sj, sc : joueur et pièce à l'origine (sc null pour un rituel). Renvoie les dégâts réels. */
export function blesser(E, j, i, n, sj, sc) {
  if (i < 0 || i > 4) return 0;
  const c = E.j[j].table[i];
  if (c === null || c.t !== 'c' || c.m === 1 || n <= 0) return 0;
  const d = DEFS[c.c];
  n -= d.cuirasse + c.cu;
  if (E.mods !== null) n = valeurMods(E, 'degatsCreature', n, j, i, c, sj);
  if (n <= 0) { if (J) J.push({ t: 'pare', j, i, n: c.n }); return 0; }
  c.vie -= n;
  if (J) J.push({ t: 'degats', j, i, n: c.n, nb: n, reste: c.vie });
  if (d.e.blesse !== undefined) blessees.push(c);
  if (sc && aSoif(sc)) soigner(E, sj, n);
  return n;
}

/** Dégâts à un héros. col : colonne d'où vient le coup (-1 : aucune). */
export function blesserHeros(E, j, n, sj, sc, col) {
  if (E.mods !== null) n = valeurMods(E, 'degatsHeros', n, j, col === undefined ? -1 : col, sj, sc);
  if (n <= 0) return 0;
  const p = E.j[j];
  p.vie -= n; p.subis += n;
  if (J) J.push({ t: 'degatsHeros', j, nb: n, reste: p.vie, par: sc ? sc.n : 0 });
  if (sc && aSoif(sc)) soigner(E, sj, n);
  if (E.mods !== null) appelMods(E, 'surBlessureHeros', j, n, sj);
  return n;
}

/** Le héros paie de sa propre vie (saignée, « ton héros perd X vies »). */
export function perdreVie(E, j, n, cause) {
  if (n <= 0) return;
  const p = E.j[j];
  p.vie -= n; p.subis += n;
  if (J) J.push({ t: 'perteVie', j, nb: n, reste: p.vie, cause });
  if (cause === 'saignee' || cause === 'carte') {
    signaler(E, j, 'surPerte', n);
    if (E.mods !== null) appelMods(E, 'surPerte', j, n, cause);
  }
}

export function soigner(E, j, n) {
  const p = E.j[j];
  if (E.mods !== null) n = valeurMods(E, 'soinHeros', n, j);
  const reel = Math.min(n, p.vieMax - p.vie);
  if (reel <= 0) return 0;
  p.vie += reel;
  if (J) J.push({ t: 'soinHeros', j, nb: reel, reste: p.vie });
  signaler(E, j, 'surSoin', reel);
  if (E.mods !== null) appelMods(E, 'surSoin', j, reel);
  return reel;
}

export function soignerCreature(E, j, i, n) {
  const c = creature(E, j, i);
  if (c === null) return 0;
  const reel = Math.min(n, c.vm - c.vie);
  if (reel <= 0) return 0;
  c.vie += reel;
  if (J) J.push({ t: 'soin', j, i, n: c.n, nb: reel, reste: c.vie });
  return reel;
}

/** Bonus durable (ou de force pour la manche seulement). Ne touche jamais une carte masquée. */
export function renforcer(E, j, i, f, v, manche) {
  const c = creature(E, j, i);
  if (c === null || (f === 0 && v === 0)) return;
  if (manche) c.tf += f; else c.bf += f;
  if (v) { c.vm += v; c.vie += v; }
  if (J) J.push({ t: 'bonus', j, i, n: c.n, f, v, manche: manche ? 1 : 0 });
}

// ————————————————— Peste, Contrat, entraves —————————————————
export function infecter(E, j, i, n) {
  const c = creature(E, j, i);
  if (c === null || n <= 0 || !vivante(c)) return false;
  c.peste += n;
  if (J) J.push({ t: 'peste', j, i, n: c.n, nb: n, total: c.peste });
  return true;
}
export function guerir(E, j, i) {
  const c = creature(E, j, i);
  if (c === null || c.peste === 0) return 0;
  const n = c.peste;
  c.peste = 0;
  if (J) J.push({ t: 'guerit', j, i, n: c.n });
  return n;
}
/** par : le joueur qui touchera la prime. */
export function poserContrat(E, j, i, par, prime) {
  const c = creature(E, j, i);
  if (c === null) return false;
  c.contrat = 1 + par; c.prime = prime;
  if (J) J.push({ t: 'contrat', j, i, n: c.n, par, prime });
  return true;
}
/** Ni Assaut ni glissement jusqu'à la fin de la manche suivante. */
export function entraver(E, j, i) {
  const c = creature(E, j, i);
  if (c === null) return false;
  c.entrave = E.manche + 1;
  if (J) J.push({ t: 'entrave', j, i, n: c.n, jusque: c.entrave });
  return true;
}
export const entravee = (E, c) => c.entrave > 0 && c.entrave >= E.manche;

export function detruire(E, j, i, sansCadavre) {
  const c = creature(E, j, i);
  if (c === null) return false;
  c.det = 1;
  if (sansCadavre) c.sc = 1;
  if (J) J.push({ t: 'detruit', j, i, n: c.n });
  return true;
}
export function sacrifier(E, j, i) {
  const c = creature(E, j, i);
  if (c === null) return null;
  c.det = 1;
  if (J) J.push({ t: 'sacrifie', j, i, n: c.n });
  return c;
}

// ————————————————— Cadavres —————————————————
function oter(E, cote, i) {
  const x = E.j[cote].table[i];
  E.j[cote].table[i] = null;
  sortir(E, x);
  return x;
}
/** Le joueur `par` consomme un cadavre (pouvoir ou carte). */
export function retirerCadavre(E, par, cote, i) {
  if (cadavre(E, cote, i) === null) return null;
  const x = oter(E, cote, i);
  E.j[par].retires++;
  if (J) J.push({ t: 'retire', par, j: cote, i, id: x.id, n: x.n });
  if (E.mods !== null) appelMods(E, 'surRetrait', par, cote, i, x);
  return x;
}
/** Un cadavre d'un de ses propres emplacements disparaît sous la terre. */
export function enterrer(E, j, i, par) {
  if (cadavre(E, j, i) === null) return false;
  const x = oter(E, j, i);
  if (J) J.push({ t: 'enterre', j, i, id: x.id, n: x.n });
  signalerEnterre(E, par === undefined ? j : par, x);
  return true;
}
export function signalerEnterre(E, j, x) {
  E.j[j].enterres++;
  signaler(E, j, 'surEnterre', x);
  if (E.mods !== null) appelMods(E, 'surEnterre', j, x);
}
export function deposerCadavre(E, j, i, id) {
  if (!vide(E, j, i)) return false;
  const k = nouvelleCarte(E, id, null, j, 1);
  E.j[j].table[i] = cadavreDe(piece('c', k, DEFS[id]));
  if (J) J.push({ t: 'cadavre', j, i, id, n: k.n });
  return true;
}

/** Fait apparaître un jeton à découvert. L'emplacement doit être libre ; un cadavre y est enterré. */
export function surgir(E, j, i, id, bf, bv) {
  if (!libre(E, j, i)) return null;
  let x = null;
  if (cadavre(E, j, i) !== null) { x = oter(E, j, i); if (J) J.push({ t: 'enterre', j, i, id: x.id, n: x.n }); }
  const d = DEFS[id]; // id peut porter une altération : « rat-porteur:A »
  const c = piece('c', nouvelleCarte(E, d.id, d.alt, j, 1), d);
  c.vu = 1;
  if (bf) c.bf += bf;
  if (bv) { c.vm += bv; c.vie += bv; }
  E.j[j].table[i] = c;
  if (J) J.push({ t: 'surgit', j, i, n: c.n, id: d.id, alt: d.alt, force: d.force + c.bf, vie: c.vie });
  if (x !== null) signalerEnterre(E, j, x);
  if (id === 'squelette') signaler(E, j, 'surSquelette', c);
  if (E.mods !== null) appelMods(E, 'surSurgit', j, c);
  return c;
}
/** « Surgit de ton côté » : premier emplacement vide de gauche à droite, sinon premier cadavre. */
export function surgirQuelquePart(E, j, id, bf, bv) {
  for (let i = 0; i < 5; i++) if (vide(E, j, i)) return surgir(E, j, i, id, bf, bv);
  for (let i = 0; i < 5; i++) if (libre(E, j, i)) return surgir(E, j, i, id, bf, bv);
  return null;
}
/** Relever : le cadavre (cote, i) devient un Squelette du côté de `par`, dans la même colonne. */
export function relever(E, par, cote, i, bf, bv) {
  if (cadavre(E, cote, i) === null || !libre(E, par, i)) return null;
  retirerCadavre(E, par, cote, i);
  E.j[par].releves++;
  return surgir(E, par, i, 'squelette', bf || 0, bv || 0);
}
/** Ranimer : la créature du cadavre revient du côté de `par`, même colonne, avec `vie` vies (99 : toutes). */
export function ranimer(E, par, cote, i, vie, bf, bv) {
  if (cadavre(E, cote, i) === null || !libre(E, par, i)) return null;
  const x = E.j[cote].table[i];
  E.j[cote].table[i] = null;
  E.j[par].retires++; E.j[par].releves++;
  if (J) J.push({ t: 'retire', par, j: cote, i, id: x.id, n: x.n });
  let sous = null;
  if (cadavre(E, par, i) !== null) { sous = oter(E, par, i); if (J) J.push({ t: 'enterre', j: par, i, id: sous.id, n: sous.n }); }
  const d = DEFS[x.c];
  const c = piece('c', { id: x.id, alt: x.alt, c: x.c, n: x.n, fin: x.fin, p: x.p, jt: x.jt, dc: x.dc, bf: x.hf, bv: x.hv }, d);
  c.vu = 1; c.x = x.x;
  if (bf) c.bf += bf;
  if (bv) { c.vm += bv; c.vie += bv; }
  if (vie < c.vie) c.vie = vie;
  E.j[par].table[i] = c;
  if (J) J.push({ t: 'ranime', j: par, i, n: c.n, id: c.id, alt: c.alt, fin: c.fin, force: d.force + c.bf, vie: c.vie });
  if (sous !== null) signalerEnterre(E, par, sous);
  if (E.mods !== null) { appelMods(E, 'surRetrait', par, cote, i, x); appelMods(E, 'surSurgit', par, c); }
  return c;
}

// ————————————————— Main, deck, Bourses —————————————————
export function mettreEnMain(E, j, k) {
  const p = E.j[j];
  if (p.main.length >= E.regles.mainMax) {
    if (k.jt) return false;
    p.deck.push(k);
    if (J) J.push({ t: 'mainPleine', j, n: k.n });
    return false;
  }
  p.main.push(k);
  return true;
}
export function gagnerBourses(E, j, nb) {
  let recues = 0;
  for (let k = 0; k < nb; k++) if (mettreEnMain(E, j, nouvelleCarte(E, 'bourse', null, j, 1))) recues++;
  if (J && recues) J.push({ t: 'bourse', j, nb: recues });
}
/** Demande nb pioches. Le joueur choisira 1 carte sur 2 à la fin de l'action. de : propriétaire du deck. */
export function piocher(E, j, nb, de, rabais) {
  const p = E.j[j];
  for (let k = 0; k < nb; k++) p.attente.push({ type: 'pioche', de: de === undefined ? j : de, rabais: rabais || 0, cartes: null });
  preparerAttente(E, j);
}
/** Montre les cartes de la prochaine pioche en attente (ou la résout seule s'il n'y a rien à choisir). */
export function preparerAttente(E, j) {
  const p = E.j[j];
  while (p.attente.length > 0) {
    const a = p.attente[0];
    if (a.type !== 'pioche' || a.cartes !== null) return;
    const deck = E.j[a.de].deck;
    if (deck.length === 0) {
      p.attente.shift();
      if (a.de === j && p.total > 0) { // un adversaire de campagne sans deck ne se fatigue pas
        p.fatigue++;
        if (J) J.push({ t: 'fatigue', j, nb: p.fatigue });
        perdreVie(E, j, p.fatigue, 'fatigue');
      }
      continue;
    }
    const vues = Math.min(p.vues || E.regles.piocheVue, deck.length);
    if (vues === 1) { p.attente.shift(); prendre(E, j, a, deck.shift()); continue; }
    a.cartes = deck.splice(0, vues);
    if (J) J.push({ t: 'choix', j, de: a.de, cartes: a.cartes.map((k) => ({ id: k.id, alt: k.alt, n: k.n, fin: k.fin })) });
    return;
  }
}
function prendre(E, j, a, k) {
  let carte = k;
  if (a.de !== j || a.rabais) {
    carte = { id: k.id, alt: k.alt, c: k.c, n: k.n, fin: k.fin, p: j, jt: k.jt, dc: k.dc - a.rabais, bf: k.bf, bv: k.bv };
    if (a.de !== j && !k.jt) { E.j[k.p].total--; E.j[j].total++; }
  }
  if (J) J.push({ t: 'pioche', j, de: a.de, n: k.n, id: k.id, alt: k.alt, fin: k.fin });
  mettreEnMain(E, j, carte);
}
export function garder(E, j, i) {
  const a = E.j[j].attente.shift();
  for (let k = 0; k < a.cartes.length; k++) if (k !== i) E.j[a.de].deck.push(a.cartes[k]);
  prendre(E, j, a, a.cartes[i]);
  preparerAttente(E, j);
}

/** Une créature retourne dans la main de son maître ; elle redevient neuve. */
export function renvoyer(E, j, i, surcout) {
  const c = creature(E, j, i);
  if (c === null) return false;
  E.j[j].table[i] = null;
  if (J) J.push({ t: 'retourne', j, i, vers: c.p, n: c.n, id: c.id, jeton: c.jt });
  if (!c.jt) mettreEnMain(E, c.p, { id: c.id, alt: c.alt, c: c.c, n: c.n, fin: c.fin, p: c.p, jt: 0, dc: c.dc + (surcout || 0), bf: c.hf, bv: c.hv });
  return true;
}
/** La pièce quitte la table sans mourir : ni Trépas, ni cadavre. */
export function congedier(E, j, i) {
  const c = E.j[j].table[i];
  if (c === null) return;
  E.j[j].table[i] = null;
  sortir(E, c);
  if (J) J.push({ t: 'congedie', j, i, n: c.n, id: c.id });
}

// ————————————————— Déplacements —————————————————
/** Déplace une pièce vers un emplacement libre de son camp (un cadavre y est enterré). */
export function deplacer(E, j, de, vers) {
  const T = E.j[j].table, c = T[de];
  if (c === null || !libre(E, j, vers)) return false;
  let x = null;
  if (cadavre(E, j, vers) !== null) { x = oter(E, j, vers); if (J) J.push({ t: 'enterre', j, i: vers, id: x.id, n: x.n }); }
  T[de] = null; T[vers] = c;
  if (J) J.push({ t: 'deplace', j, de, vers, n: c.n });
  if (x !== null) signalerEnterre(E, j, x);
  if (c.m === 1 && !couverte(E, vers) && !DEFS[c.c].tenace) demasquer(E, j, vers, 'brume');
  return true;
}
export function echanger(E, j, a, b) {
  const T = E.j[j].table, x = T[a];
  T[a] = T[b]; T[b] = x;
  if (J) J.push({ t: 'echange', j, a, b });
}
/** La créature (j, i) passe dans le camp adverse, sur l'emplacement `vers` (libre). */
export function changerCamp(E, j, i, vers) {
  const c = creature(E, j, i), autre = 1 - j;
  if (c === null || !libre(E, autre, vers)) return false;
  let x = null;
  if (cadavre(E, autre, vers) !== null) { x = oter(E, autre, vers); if (J) J.push({ t: 'enterre', j: autre, i: vers, id: x.id, n: x.n }); }
  E.j[j].table[i] = null;
  E.j[autre].table[vers] = c;
  if (c.contrat === 1 + autre) { c.contrat = 0; c.prime = 0; }
  if (J) J.push({ t: 'changeCamp', j, i, vers, n: c.n });
  if (x !== null) signalerEnterre(E, autre, x);
  return true;
}

// ————————————————— La Brume —————————————————
export function couverte(E, i) {
  if (!E.regles.brume) return false;
  const b = E.brume;
  if (b.levee > 0) return false;
  if (b.nuit > 0) return true;
  return i >= b.p && i < b.p + E.regles.brumeLargeur;
}
/** Avance d'une colonne sur son trajet, en rebondissant aux bords. */
export function avancerBrume(E) {
  const b = E.brume, max = 5 - E.regles.brumeLargeur;
  if (max <= 0) return;
  if (b.d === 0) { b.d = b.p <= 0 ? 1 : -1; return; } // retenue contre un bord : elle y reste cette fois, et repartira la suivante
  if (b.p + b.d < 0 || b.p + b.d > max) b.d = -b.d;
  b.p += b.d;
}
/** La Brume fait demi-tour. Contre un bord il n'y a rien derrière elle : elle y reste une manche (d = 0) ; un second demi-tour la libère. */
export function retournerBrume(E) {
  const b = E.brume, max = 5 - E.regles.brumeLargeur;
  if (b.p > 0 && b.p < max) b.d = -b.d;
  else b.d = b.d === 0 ? (b.p <= 0 ? 1 : -1) : 0;
}
/** Les prochaines positions (première colonne couverte), pour l'affichage du trajet. */
export function trajetBrume(E, nb) {
  const max = 5 - E.regles.brumeLargeur, r = [];
  let { p, d } = E.brume;
  for (let k = 0; k < nb; k++) {
    if (max > 0 && d === 0) d = p <= 0 ? 1 : -1;
    else if (max > 0) { if (p + d < 0 || p + d > max) d = -d; p += d; }
    r.push(p);
  }
  return r;
}
export function demasquer(E, j, i, raison) {
  const c = E.j[j].table[i];
  if (c === null || c.m === 0) return false;
  c.m = 0; c.vu = 1;
  if (J) J.push({ t: 'demasque', j, i, n: c.n, id: c.id, alt: c.alt, fin: c.fin, type: c.t, raison });
  if (c.t === 'c') {
    const d = DEFS[c.c];
    if (c.a === 1) { c.a = 0; declencher(E, 'arrivee', j, i, c, d); }
    const pos = position(E, c);
    if (pos >= 0 && d.e.embuscade !== undefined && vivante(c)) declencher(E, 'embuscade', pos >= 5 ? 1 : 0, pos % 5, c, d);
  }
  signaler(E, j, 'surDemasque', c);
  if (E.mods !== null) appelMods(E, 'surDemasque', j, c);
  regler(E);
  return true;
}
export function masquer(E, j, i) {
  const c = creature(E, j, i);
  if (c === null || (E.brume.levee > 0 && !DEFS[c.c].tenace)) return false;   // Brume levée : rien ne se cache, sinon deux Modeleuses se remasqueraient sans fin
  c.m = 1; c.vu = 1;
  c.a = DEFS[c.c].e.arrivee !== undefined ? 1 : 0;
  if (J) J.push({ t: 'masque', j, i, n: c.n });
  return true;
}
/** Démasque tout ce que la Brume ne couvre plus. */
export function demasquerDecouvertes(E) {
  for (let s = 0; s < 2; s++) {
    const j = s === 0 ? E.lanterne : 1 - E.lanterne;
    for (let i = 0; i < 5; i++) {
      const c = E.j[j].table[i];
      if (c !== null && c.m === 1 && !DEFS[c.c].tenace && !couverte(E, i)) demasquer(E, j, i, 'brume');
    }
  }
}

// ————————————————— Déclencheurs —————————————————
/** Exécute un effet propre à une pièce (arrivee, embuscade, debut, fin…), puis traite les mortes. */
export function declencher(E, moment, j, i, c, d) {
  const f = d.e[moment];
  if (f === undefined) return;
  if (J) J.push({ t: 'effet', moment, j, i, n: c.n, id: c.id });
  f(E, j, i, c, d);
  regler(E);
}
/** Prévient les créatures visibles d'un joueur (« quand ton héros récupère de la vie »…). */
export function signaler(E, j, evt, arg) {
  const T = E.j[j].table;
  for (let i = 0; i < 5; i++) {
    const c = T[i];
    if (c !== null && c.t === 'c' && c.m === 0) {
      const d = DEFS[c.c];
      if (d.e[evt] !== undefined && vivante(c)) d.e[evt](E, j, i, c, d, arg);
    }
  }
}
/** « Début de manche » et « Fin de manche » : porteur de la Lanterne d'abord, de gauche à droite. */
function tousDeclencher(E, moment) {
  const file = [];
  for (let s = 0; s < 2; s++) {
    const j = s === 0 ? E.lanterne : 1 - E.lanterne;
    for (let i = 0; i < 5; i++) {
      const c = E.j[j].table[i];
      if (c === null || c.m === 1) continue;
      const e = DEFS[c.c].e;
      if (c.t === 'c' ? e[moment] !== undefined : (c.t === 'x' && moment === 'debut' && e.debutCadavre !== undefined)) file.push(c);
    }
  }
  for (const c of file) {
    const pos = position(E, c);
    if (pos < 0 || c.m === 1) continue;
    const d = DEFS[c.c], j = pos >= 5 ? 1 : 0, i = pos % 5;
    if (c.t === 'c') { if (vivante(c)) declencher(E, moment, j, i, c, d); }
    else { d.e.debutCadavre(E, j, i, c, d); regler(E); }
  }
}

// ————————————————— Les mortes, vague après vague —————————————————
export function regler(E) {
  for (;;) {
    while (blessees.length > 0) {
      const c = blessees.shift();
      const pos = position(E, c);
      if (pos >= 0 && vivante(c)) { const d = DEFS[c.c]; d.e.blesse(E, pos >= 5 ? 1 : 0, pos % 5, c, d); }
    }
    const L = E.lanterne;
    let mortes = null;
    for (let s = 0; s < 2; s++) {
      const j = s === 0 ? L : 1 - L, T = E.j[j].table;
      for (let i = 0; i < 5; i++) {
        const c = T[i];
        if (c !== null && c.t === 'c' && (c.vie <= 0 || c.det === 1)) {
          if (mortes === null) mortes = [];
          mortes.push({ j, i, c, force: forceDe(E, j, i) });
        }
      }
    }
    if (mortes === null) return;
    // 1. Toutes tombent ensemble.
    for (const m of mortes) {
      const c = m.c, d = DEFS[c.c], laisse = !d.sansCadavre && c.sc === 0;
      E.j[m.j].table[m.i] = laisse ? cadavreDe(c) : null;
      E.j[m.j].pertes++;
      if (!laisse && d.e.revient === undefined) sortir(E, c);
      if (J) J.push({ t: 'mort', j: m.j, i: m.i, n: c.n, id: c.id, cadavre: laisse ? 1 : 0 });
    }
    // 2. Puis une par une : Trépas, contagion, Contrat, regards des survivantes.
    for (const m of mortes) {
      const { j, i, c } = m, d = DEFS[c.c];
      if (d.e.trepas !== undefined) {
        if (J) J.push({ t: 'effet', moment: 'trepas', j, i, n: c.n, id: c.id });
        d.e.trepas(E, j, i, c, d, m.force);
      }
      if (c.peste > 0) {
        infecter(E, j, i - 1, E.regles.contagion);
        infecter(E, j, i + 1, E.regles.contagion);
      }
      if (c.contrat > 0) {
        const par = c.contrat - 1;
        if (J) J.push({ t: 'prime', par, j, i, n: c.n, nb: c.prime });
        piocher(E, par, c.prime);
        signaler(E, par, 'surPrime', c);
        if (E.mods !== null) appelMods(E, 'surPrime', par, c);
      }
      for (let s = 0; s < 2; s++) {
        const k = s === 0 ? L : 1 - L, T = E.j[k].table;
        for (let e = 0; e < 5; e++) {
          const o = T[e];
          if (o !== null && o.t === 'c' && o.m === 0) {
            const od = DEFS[o.c];
            if (od.e.surMort !== undefined && vivante(o)) od.e.surMort(E, k, e, o, od, m);
          }
        }
      }
      if (E.mods !== null) appelMods(E, 'surMort', m);
    }
  }
}

// ————————————————— L'Assaut —————————————————
export function degatsDe(E, j, i, c, d, cible) {
  let f = forceDe(E, j, i);
  if (d.e.frappe !== undefined) f = d.e.frappe(E, j, c, d, cible, f);
  return f;
}
function frapper(E, sj, sc, tj, ti, tc, n, enAttaque, col) {
  const avant = tc.vie;
  const fait = blesser(E, tj, ti, n, sj, sc);
  if (enAttaque && fait > avant && aPercee(E, sj, sc)) {
    const reste = blesserHeros(E, tj, fait - avant, sj, null, col);
    if (reste > 0) { const d = DEFS[sc.c]; if (d.e.blesseHeros !== undefined) d.e.blesseHeros(E, sj, col, sc, d); }
  }
}
function combattre(E, aj, ai, a, bj, bi, b) {
  const da = DEFS[a.c], db = DEFS[b.c];
  if (J) J.push({ t: 'attaque', j: aj, i: ai, n: a.n, cible: 'creature', ci: bi, cn: b.n });
  const pa = aPreste(a), pb = aPreste(b);
  if (pa === pb) {
    const fa = degatsDe(E, aj, ai, a, da, b), fb = degatsDe(E, bj, bi, b, db, a);
    frapper(E, aj, a, bj, bi, b, fa, true, ai);
    frapper(E, bj, b, aj, ai, a, fb, false, ai);
  } else if (pa) {
    frapper(E, aj, a, bj, bi, b, degatsDe(E, aj, ai, a, da, b), true, ai);
    if (vivante(b)) frapper(E, bj, b, aj, ai, a, degatsDe(E, bj, bi, b, db, a), false, ai);
  } else {
    frapper(E, bj, b, aj, ai, a, degatsDe(E, bj, bi, b, db, a), false, ai);
    if (vivante(a)) frapper(E, aj, a, bj, bi, b, degatsDe(E, aj, ai, a, da, b), true, ai);
  }
  const mortA = !vivante(a), mortB = !vivante(b);
  regler(E);
  if (mortB && da.e.aTue !== undefined) { da.e.aTue(E, aj, position(E, a), a, da); regler(E); }
  if (mortA && db.e.aTue !== undefined) { db.e.aTue(E, bj, position(E, b), b, db); regler(E); }
}
/** Colonne par colonne, de gauche à droite. q : emplacements des attaquantes. */
export function lancerAssaut(E, j, q) {
  const o = 1 - j, T = E.j[j].table, U = E.j[o].table;
  let restantes = q.map((i) => T[i].n);
  if (J) J.push({ t: 'assaut', j, q });
  if (E.mods !== null) appelMods(E, 'avantAssaut', j, q);
  for (let i = 0; i < 5; i++) {
    const a = T[i];
    if (a === null || a.t !== 'c' || !restantes.includes(a.n)) continue;
    if (a.m === 1) demasquer(E, j, i, 'combat');
    if (T[i] !== a) { // morte ou déplacée par son propre effet
      if (T[i] !== null && T[i].t === 'c' && restantes.includes(T[i].n)) i--;
      continue;
    }
    if (U[i] !== null && U[i].m === 1) demasquer(E, o, i, 'combat');
    if (T[i] !== a || !vivante(a)) continue;
    restantes = restantes.filter((n) => n !== a.n);
    const b = U[i];
    if (b !== null && b.t === 'c' && b.m === 0) { combattre(E, j, i, a, o, i, b); continue; }
    if (b !== null && b.t === 'p') {
      if (J) J.push({ t: 'attaque', j, i, n: a.n, cible: 'piege', ci: i, cn: b.n });
      U[i] = null; sortir(E, b);
      if (J) J.push({ t: 'piege', j: o, i, n: b.n, id: b.id, alt: b.alt, sur: a.n });
      const d = DEFS[b.c];
      d.e.piege(E, o, i, b, d, a);
      regler(E);
      continue;
    }
    const g = creature(E, o, i - 1) !== null && aGarde(U[i - 1]) ? i - 1 : (creature(E, o, i + 1) !== null && aGarde(U[i + 1]) ? i + 1 : -1);
    if (g >= 0) { combattre(E, j, i, a, o, g, U[g]); continue; }
    if (J) J.push({ t: 'attaque', j, i, n: a.n, cible: 'heros' });
    const d = DEFS[a.c];
    const n = blesserHeros(E, o, degatsDe(E, j, i, a, d, null), j, a, i);
    if (n > 0 && d.e.blesseHeros !== undefined) d.e.blesseHeros(E, j, i, a, d);
    regler(E);
  }
  E.j[j].assauts++;
  if (E.mods !== null) { appelMods(E, 'apresAssaut', j); regler(E); }
}

// ————————————————— Le déroulé d'une manche —————————————————
export function debutManche(E) {
  const R = E.regles;
  E.manche++;
  if (E.manche > 1) { if (E.gardeLanterne) E.gardeLanterne = 0; else E.lanterne = 1 - E.lanterne; }
  if (E.mods !== null) E.lanterne = valeurMods(E, 'lanterne', E.lanterne);
  E.tour = E.lanterne; E.passes = 0; E.phase = 'aube';
  if (J) J.push({ t: 'manche', n: E.manche, lanterne: E.lanterne });
  for (let j = 0; j < 2; j++) {
    const p = E.j[j];
    p.pouvoirs = 0; p.glisses = 0; p.glisseBonus = 0; p.assauts = 0; p.assautBonus = 0; p.saignees = 0;
    p.jouees = 0; p.subis = 0; p.pertes = 0;
    p.manaMax = Math.min(R.manaMax, R.manaDepart + E.manche - 1);
    p.mana = p.manaMax;
  }
  if (E.mods !== null) appelMods(E, 'mana');
  if (J) for (let j = 0; j < 2; j++) J.push({ t: 'mana', j, mana: E.j[j].mana, max: E.j[j].manaMax });
  if (R.brume && E.manche > 1) {
    if (E.brume.nuit > 0) E.brume.nuit--;
    if (E.brume.levee > 0) E.brume.levee--;
    avancerBrume(E);
    if (E.mods !== null) appelMods(E, 'brume');
    if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: E.brume.levee });
    demasquerDecouvertes(E);
  }
  tousDeclencher(E, 'debut');
  if (E.mods !== null) { appelMods(E, 'debutManche'); regler(E); }
  if (R.brumeFerme > 0 && E.manche >= R.brumeFerme) {
    const n = Math.min(E.manche - R.brumeFerme + 1, Math.max(1, Math.min(E.j[0].vie, E.j[1].vie)));   // jamais plus que la vie du plus faible : à vies inégales, c'est lui qui tombe, pas les deux
    if (J) J.push({ t: 'brumeFerme', nb: n });
    perdreVie(E, E.lanterne, n, 'brume');
    perdreVie(E, 1 - E.lanterne, n, 'brume');
  }
  if (verifierFin(E)) return;
  E.phase = 'pioche';
  if (R.piocheManche > 0) { piocher(E, E.lanterne, R.piocheManche); piocher(E, 1 - E.lanterne, R.piocheManche); }
  suivre(E);
}

/** Quand plus personne n'a de choix en attente pendant l'aube, les actions commencent. */
export function suivre(E) {
  if (E.fin !== null || E.phase !== 'pioche') return;
  if (E.j[0].attente.length > 0 || E.j[1].attente.length > 0) return;
  if (verifierFin(E)) return;
  E.phase = 'actions';
  E.tour = E.lanterne; E.passes = 0;
  if (E.mods !== null) {
    appelMods(E, 'debutActions'); regler(E);
    if (verifierFin(E)) return;
  }
  if (J) J.push({ t: 'actions', tour: E.tour });
}

export function finManche(E) {
  if (J) J.push({ t: 'finManche', n: E.manche });
  E.phase = 'crepuscule';
  if (E.mods !== null) { appelMods(E, 'avantFinManche'); regler(E); }
  tousDeclencher(E, 'fin');
  let malade = false;
  for (let s = 0; s < 2; s++) {
    const j = s === 0 ? E.lanterne : 1 - E.lanterne;
    for (let i = 0; i < 5; i++) {
      const c = creature(E, j, i);
      if (c !== null && c.peste > 0) {
        if (J && !malade) J.push({ t: 'crise' });
        malade = true;
        blesser(E, j, i, c.peste, -1, null);
      }
    }
  }
  if (malade) regler(E);
  if (E.mods !== null) { appelMods(E, 'finManche'); regler(E); }
  for (let j = 0; j < 2; j++) {
    const T = E.j[j].table;
    for (let i = 0; i < 5; i++) { const c = T[i]; if (c !== null && c.t === 'c') { c.tf = 0; if (c.entrave <= E.manche) c.entrave = 0; } }
  }
  if (verifierFin(E)) return;
  if (E.manche >= E.regles.mancheMax) { terminer(E, null, 'duree'); return; }
  debutManche(E);
}

// ————————————————— Fin de partie —————————————————
export function terminer(E, gagnant, raison) {
  E.fin = { gagnant, raison };
  E.phase = 'fin';
  for (const p of E.j) if (p.vie < 0) p.vie = 0;
  if (J) J.push({ t: 'fin', gagnant, raison });
  return true;
}
export function verifierFin(E) {
  if (E.fin !== null) return true;
  if (E.mods !== null) {
    const r = valeurMods(E, 'verifierFin', null);
    if (r === false) return false; // la rencontre décide que rien n'est fini
    if (r) return terminer(E, r.gagnant, r.raison);
  }
  const a = E.j[0].vie <= 0, b = E.j[1].vie <= 0;
  if (!a && !b) return false;
  return terminer(E, a && b ? null : (a ? 1 : 0), a && b ? 'double' : 'vie');
}
