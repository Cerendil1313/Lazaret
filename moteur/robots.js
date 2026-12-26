// LAZARET — robots. Quatre niveaux :
//   0 Novice   compte les vies et les forces, hésite, ne voit venir ni l'Assaut, ni la Peste, ni les cadavres.
//   1 Adepte   juge bien une table (poids appris par auto-affrontement), mais ne regarde qu'un coup.
//   2 Expert   cherche la réponse visible de l'adversaire, puis déroule la fin de la manche pour quelques coups.
//   3 Maître   fait de même plus large et plus souvent, en imaginant à chaque fois d'autres cartes cachées.
//
// Un robot ne triche pas : il réfléchit sur vue(etat, j), où ce que j ne doit pas voir est caché.
// Il est déterministe : même état, même niveau, même coup.
//
//   choisir(etat, j, { niveau }) → action
//   classerActions(etat, j, { niveau }) → { V, l:[{ a, C, note }] }   toutes les actions, de la meilleure à la pire
//   evaluer(etat, j, poids?) → note du point de vue de j (plus haut = mieux ; une carte en main vaut environ 2 points)
//   chances(note) → probabilité de gagner entre 0 et 1
//   oublierMemo() → à rappeler si l'on change les nombres des cartes en cours de route
//
// Les poids sont dans robots-poids.js, écrit par sim/apprendre.mjs : ne pas les régler à la main.
import { DEFS, CARTES, JETONS, CLASSES_JOUABLES } from './cartes.js';
import { cloner, jouer, actionsLegales, vue, assautsRestants, coutDe, infoPouvoir, trajetBrume } from './moteur.js';
import { forceDe, aGarde, aPercee, aPreste, aSoif, cuirasseDe, entravee, libre, alea, ACCROCHES } from './noyau.js';
import APPRIS from './robots-poids.js';

// ═════════════════════════════ 1. CE QUE LE ROBOT REGARDE ═════════════════════════════
// Une position est résumée par une centaine de traits. La note est leur somme pondérée : c'est tout.

const NOMS = [];
const un = (nom) => NOMS.push(nom) - 1;
const plusieurs = (nom, l) => { const d = NOMS.length; for (const x of l) NOMS.push(nom + '.' + x); return d; };
const PALIERS = ['0-5', '5-10', '10-15', '15-20', '20+'], QUAND = ['maintenant', 'bientot', 'prochaine', 'ensuite'], ETAT = ['mourante', 'malade', 'saine'];
const CL = Object.fromEntries(CLASSES_JOUABLES.map((c, i) => [c, i]));

const VIE = plusieurs('vie', PALIERS), VIE_LIGNEE = plusieurs('vieLignee', PALIERS), VIE_BUCHER = plusieurs('vieContreBucher', PALIERS), VIE_TARD = un('vieTard');
const NB = plusieurs('nb', ETAT), FORCE = plusieurs('force', ETAT), CORPS = plusieurs('corps', ETAT), EQUILIBRE = un('equilibre'), INFECTEE = un('infectee'), LENTE = un('pesteLente'), TABLE_TARD = un('tableTard');
const GARDE = un('garde'), GARDE_VIE = un('gardeVie'), PRESTE = un('presteForce'), PERCEE = un('perceeForce'), SOIF = un('soifForce'), CUIRASSE = un('cuirasse');
const ENTRAVE = un('entraveForce'), CONTRAT = un('contrat'), CONTRAT_MORT = un('contratMourant'), CONTAGION = un('contagion');
const MASQUE = un('masque'), MASQUE_SORT = un('masqueSort'), ARRIVEE = un('arriveeEnAttente'), EMBUSCADE = un('embuscade'), INCONNU = un('inconnu'), INCONNU_K = un('inconnuCout');
const PIEGE = un('piege'), PIEGE_CACHE = un('piegeCache'), PIEGE_FACE = un('piegeFace');
const DEGATS = plusieurs('assautDegats', QUAND), PART = plusieurs('assautPart', QUAND), MORTEL = plusieurs('assautMortel', QUAND), ECHANGES = plusieurs('assautEchanges', QUAND);
const MAIN = un('main'), MAIN1 = un('mainPremiere'), MAIN3 = un('mainTrois'), MAIN_TARD = un('mainTard'), PIOCHE_DUE = un('piocheDue'), BOURSE1 = un('bourse'), BOURSE2 = un('boursesEnPlus');
const TROP_CHER = un('tropCher'), SANS_CREATURE = un('sansCreature'), PEU_CREATURES = un('peuDeCreatures'), CARTE_INCONNUE = un('carteInconnue');
const DEPENSE = un('depensePossible'), DEPENSE_SUIV = un('depenseSuivante'), DEPENSE_LUI = un('depenseAdverse');
const JE_PASSE = un('jePasse'), JE_PASSE_MANA = un('jePasseMana'), JE_PASSE_LUI = un('jePasseManaAdverse'), IL_PASSE = un('ilPasse');
const POUVOIR = plusieurs('pouvoir', CLASSES_JOUABLES), CADAVRES = plusieurs('cadavres', CLASSES_JOUABLES), CAD_SIENS = un('cadavresChezLui'), CAD_CORPS = un('cadavreBeau');
const RETIRES = un('retiresMedecins'), RELEVES = un('relevesFossoyeurs'), PLEIN = un('tablePleine'), PRESQUE_PLEIN = un('tablePresquePleine');
const TOUR = un('tour'), LANTERNE = un('lanterne'), LANTERNE_AUBE = un('lanterneAube'), CLASSE = plusieurs('classe', CLASSES_JOUABLES);
const ND = NOMS.length;

// À ces traits s'ajoute, pour chaque carte posée ou tenue en main, un petit écart appris (« vaut plus que ses nombres »).
const IDS = [...Object.keys(CARTES), ...Object.keys(JETONS)].sort(), RANG = new Map(IDS.map((id, i) => [id, i]));
const BLOC = 3 * IDS.length, NT = ND + 2 * BLOC;
/** Rangs des écarts d'une carte : [table, table altérée ou -1, main, main altérée ou -1]. */
const fiches = new Map();
function fiche(d) {
  let f = fiches.get(d);
  if (f === undefined) {
    const r = RANG.get(d.id);
    f = r === undefined ? null : {
      t: ND + 3 * r, ta: d.alt ? ND + 3 * r + (d.alt === 'A' ? 1 : 2) : -1,
      m: ND + BLOC + 3 * r, ma: d.alt ? ND + BLOC + 3 * r + (d.alt === 'A' ? 1 : 2) : -1,
      emb: d.e.embuscade !== undefined,
    };
    fiches.set(d, f);
  }
  return f;
}
export function oublierMemo() { fiches.clear(); }

const F = new Float64Array(ND), SI = new Int32Array(160), SG = new Float64Array(160);
let nS = 0;
const FO = [new Float64Array(5), new Float64Array(5)];   // force de chaque créature
const RE = [new Int32Array(5), new Int32Array(5)];       // manches de vie restantes sous la Peste (99 : saine)
const palier = (r, v, s) => {
  F[r] += s * (v < 5 ? v : 5);
  if (v > 5) F[r + 1] += s * (v < 10 ? v - 5 : 5);
  if (v > 10) F[r + 2] += s * (v < 15 ? v - 10 : 5);
  if (v > 15) F[r + 3] += s * (v < 20 ? v - 15 : 5);
  if (v > 20) F[r + 4] += s * (v < 45 ? v - 20 : 25);
};

// Ce que rapporterait un Assaut de k lancé sur la table actuelle : dégâts au héros, bilan des échanges.
let degats = 0, echanges = 0;
function estimerAssaut(E, k) {
  const o = 1 - k, T = E.j[k].table, U = E.j[o].table, f = FO[k], g = FO[o];
  degats = 0; echanges = 0;
  for (let i = 0; i < 5; i++) {
    const c = T[i];
    if (c === null || c.t !== 'c' || f[i] <= 0 || entravee(E, c)) continue;
    let b = U[i], bi = i;
    if (b !== null && b.t === 'p') continue;
    if (b === null || b.t === 'x') {
      bi = -1;
      if (i > 0 && U[i - 1] !== null && U[i - 1].t === 'c' && U[i - 1].m === 0 && aGarde(U[i - 1])) bi = i - 1;
      else if (i < 4 && U[i + 1] !== null && U[i + 1].t === 'c' && U[i + 1].m === 0 && aGarde(U[i + 1])) bi = i + 1;
      if (bi < 0) { degats += f[i]; continue; }
      b = U[bi];
    }
    const pa = aPreste(c), pb = aPreste(b), coup = f[i] - cuirasseDe(b), retour = g[bi] - cuirasseDe(c);
    let tue = coup >= b.vie, meurt = retour >= c.vie, blesse = retour > 0 ? retour : 0, touche = coup > 0 ? coup : 0;
    if (pa && !pb && tue) { meurt = false; blesse = 0; }
    if (pb && !pa && meurt) { tue = false; touche = 0; }
    const gagne = tue ? 1 + g[bi] + b.vie : 0.45 * touche, perd = meurt ? 1 + f[i] + c.vie : 0.45 * blesse;
    if (gagne > perd) echanges += gagne - perd;
    if (tue && coup > b.vie && aPercee(E, k, c)) degats += coup - b.vie;
  }
}

/** Traits du camp k, comptés avec le signe s (+1 pour le joueur qui réfléchit, −1 pour l'autre). */
function camp(E, k, s, nCad, nCote, beau, brumeSuivante, tard) {
  const p = E.j[k], o = 1 - k, T = p.table, U = E.j[o].table, cl = CL[p.classe], co = CL[E.j[o].classe];
  const vie = p.vie > 0 ? p.vie : 0;
  palier(VIE, vie, s);
  if (cl === 3) palier(VIE_LIGNEE, vie, s);
  if (co === 4) palier(VIE_BUCHER, vie, s);
  F[VIE_TARD] += s * vie * tard;
  if (cl !== undefined) F[CLASSE + cl] += s;

  let libres = 0, somme = 0;
  for (let i = 0; i < 5; i++) {
    const c = T[i];
    if (c === null || c.t === 'x') { libres++; continue; }
    const d = DEFS[c.c];
    if (c.t === 'p') {
      F[PIEGE] += s;
      if (c.m === 1) F[PIEGE_CACHE] += s;
      F[PIEGE_FACE] += s * (FO[o][i] < 7 ? FO[o][i] : 7);
      const w = fiche(d);
      if (w !== null) { SI[nS] = w.t; SG[nS++] = s; if (w.ta >= 0) { SI[nS] = w.ta; SG[nS++] = s; } }
      continue;
    }
    const f = FO[k][i] - c.tf > 0 ? FO[k][i] - c.tf : 0, v = c.vie, r = RE[k][i], g = r <= 1 ? 0 : r === 2 ? 1 : 2;
    F[NB + g] += s; F[FORCE + g] += s * f; F[CORPS + g] += s * v;
    if (g === 0) {
      // Elle meurt ce soir : ses voisines encore saines tombent malades, et une prime tombe s'il y a un Contrat.
      for (let e = i - 1; e <= i + 1; e += 2) if (e >= 0 && e < 5 && T[e] !== null && T[e].t === 'c' && T[e].m === 0 && RE[k][e] > 1) F[CONTAGION] += s;
      if (c.contrat === 1 + o) F[CONTRAT_MORT] += s * c.prime;
      continue;
    }
    somme += f + v;
    F[EQUILIBRE] += s * (f < v ? f : v);
    if (r < 99) { F[INFECTEE] += s; F[LENTE] += s * (f + v) / r; }
    if (aGarde(c)) { F[GARDE] += s; F[GARDE_VIE] += s * v; }
    if (aPreste(c)) F[PRESTE] += s * f;
    if (aPercee(E, k, c)) F[PERCEE] += s * f;
    if (aSoif(c)) F[SOIF] += s * f;
    const cu = cuirasseDe(c);
    if (cu > 0) F[CUIRASSE] += s * cu;
    if (c.entrave > 0 && entravee(E, c)) F[ENTRAVE] += s * f;
    if (c.contrat === 1 + o) F[CONTRAT] += s * c.prime;
    if (c.m === 1) {
      F[MASQUE] += s;
      if (!d.tenace && !(i >= brumeSuivante && i < brumeSuivante + E.regles.brumeLargeur)) F[MASQUE_SORT] += s;
      if (c.id === '?') { F[INCONNU] += s; F[INCONNU_K] += s * c.k; continue; }
      if (c.a === 1) F[ARRIVEE] += s;
    }
    const w = fiche(d);
    if (w !== null) {
      if (c.m === 1 && w.emb) F[EMBUSCADE] += s;
      SI[nS] = w.t; SG[nS++] = s;
      if (w.ta >= 0) { SI[nS] = w.ta; SG[nS++] = s; }
    }
  }
  F[TABLE_TARD] += s * somme * tard;
  if (libres === 0) F[PLEIN] += s; else if (libres === 1) F[PRESQUE_PLEIN] += s;

  // Main : le nombre, pour les deux ; le détail viendra pour la sienne.
  let n = 0, b = 0;
  for (const c of p.main) if (c.id === 'bourse') b++; else n++;
  F[MAIN] += s * n; if (n > 0) F[MAIN1] += s; F[MAIN3] += s * (n < 3 ? n : 3); F[MAIN_TARD] += s * n * tard;
  F[PIOCHE_DUE] += s * p.attente.length;
  if (b > 0) { F[BOURSE1] += s; F[BOURSE2] += s * (b - 1); }

  // Cadavres : chaque classe n'en fait pas le même usage.
  if (cl !== undefined) {
    if (nCad > 0) {
      const w = infoPouvoir(E, k);
      let utile = nCad;
      if (cl === 2) { utile = 0; for (let i = 0; i < 5; i++) if (libre(E, k, i)) { if (T[i] !== null) utile++; if (U[i] !== null && U[i].t === 'x') utile++; } }
      if (w !== null && w.reste > 0 && w.cout <= p.mana && utile > 0) F[POUVOIR + cl] += s;
      F[CADAVRES + cl] += s * (utile < 4 ? utile : 4);
      if (cl === 2) { F[CAD_SIENS] += s * nCote[k]; F[CAD_CORPS] += s * beau; }
    }
    if (cl === 0) F[RETIRES] += s * (p.retires < 8 ? p.retires : 8);
    if (cl === 2) { const x = p.enterres + p.releves; F[RELEVES] += s * (x < 9 ? x : 9); }
  }

  // L'Assaut qui vient : tout de suite, après un coup de l'autre, à la prochaine manche, ou à la suivante.
  estimerAssaut(E, k);
  const q = E.fin === null && assautsRestants(E, k) > 0 ? (E.tour === k ? 0 : 1) : ((E.gardeLanterne ? E.lanterne : 1 - E.lanterne) === k ? 2 : 3);
  const cible = E.j[o].vie > 0 ? E.j[o].vie : 1;
  F[DEGATS + q] += s * (degats < cible ? degats : cible);
  F[PART + q] += s * (degats < cible ? degats / cible : 1);
  if (degats >= cible) F[MORTEL + q] += s;
  F[ECHANGES + q] += s * echanges;
}

const nCote = [0, 0];
/** Remplit F (traits) et SI/SG (écarts de cartes) pour le joueur j. */
function regarder(E, j) {
  F.fill(0); nS = 0;
  let nCad = 0, beau = 0;
  nCote[0] = nCote[1] = 0;
  for (let k = 0; k < 2; k++) {
    const T = E.j[k].table;
    for (let i = 0; i < 5; i++) {
      const c = T[i];
      FO[k][i] = 0; RE[k][i] = 99;
      if (c === null) continue;
      if (c.t === 'c') {
        FO[k][i] = forceDe(E, k, i);
        if (c.peste > 0) { const q = c.peste - cuirasseDe(c); if (q > 0) RE[k][i] = Math.ceil(c.vie / q); }
      } else if (c.t === 'x') {
        nCad++; nCote[k]++;
        const d = DEFS[c.c], v = d.force + d.vie + c.hf + c.hv;
        if (v > beau) beau = v;
      }
    }
  }
  const o = 1 - j, tard = (E.manche - 5) / 5, brume = E.regles.brume ? trajetBrume(E, 1)[0] : -9;
  camp(E, j, 1, nCad, nCote, beau, brume, tard);
  camp(E, o, -1, nCad, nCote, beau, brume, tard);

  // Sa propre main, carte par carte.
  const p = E.j[j], R = E.regles, mana = p.mana < 12 ? p.mana : 12, m1 = p.manaMax < R.manaMax ? p.manaMax + 1 : p.manaMax;
  let sommes = 1, creatures = 0, connues = 0;
  for (const c of p.main) {
    if (c.id === 'bourse') continue;
    if (c.id === '?') { F[CARTE_INCONNUE]++; continue; }
    const d = DEFS[c.c], cout = coutDe(E, j, c);
    connues++;
    if (d.creature) creatures++;
    if (cout > m1) F[TROP_CHER] += cout - m1;
    if (cout < 13) sommes = (sommes | (sommes << cout)) & 0x1fff;
    const w = fiche(d);
    if (w !== null) { SI[nS] = w.m; SG[nS++] = 1; if (w.ma >= 0) { SI[nS] = w.ma; SG[nS++] = 1; } }
  }
  const plusGrande = (m) => 31 - Math.clz32(sommes & ((2 << m) - 1));
  const depense = plusGrande(mana);
  F[DEPENSE] = depense; F[DEPENSE_SUIV] = plusGrande(m1 < 12 ? m1 : 12);
  if (connues > 0) { if (creatures === 0) F[SANS_CREATURE] = 1; else if (creatures === 1) F[PEU_CREATURES] = 1; }
  const q = E.j[o], sienne = Math.min(q.mana, 2.3 * q.main.length);
  F[DEPENSE_LUI] = sienne;

  if (E.phase === 'actions') {
    F[TOUR] = E.tour === j ? 1 : -1;
    F[LANTERNE] = E.lanterne === j ? 1 : -1;
    if (E.passes === 1) {
      if (E.tour === o) { F[JE_PASSE] = 1; F[JE_PASSE_MANA] = depense; F[JE_PASSE_LUI] = sienne; } else F[IL_PASSE] = 1;
    }
  } else F[LANTERNE_AUBE] = E.lanterne === j ? 1 : -1;
}

/** Pour l'apprentissage : les traits de la position, sous forme creuse. */
export function traits(E, j) {
  regarder(E, j);
  const i = [], x = [];
  for (let k = 0; k < ND; k++) if (F[k] !== 0) { i.push(k); x.push(F[k]); }
  for (let k = 0; k < nS; k++) { i.push(SI[k]); x.push(SG[k]); }
  return { i, x };
}
/** Nom de chaque trait, dans l'ordre des rangs. */
export function nomsTraits() {
  const r = NOMS.slice();
  for (const ou of ['table', 'main']) for (const id of IDS) r.push(ou + '/' + id, ou + '/' + id + ':A', ou + '/' + id + ':B');
  return r;
}

// ═════════════════════════════ 2. LA NOTE ═════════════════════════════

const ECHELLE = 8;               // points par unité de logarithme de cote : une carte en main vaut environ 2 points
const FIN = 1000;                // partie gagnée

/** Transforme { nom: poids } (robots-poids.js) en tableau de nombres. */
export function lirePoids(table) {
  const W = new Float64Array(NT), noms = nomsTraits();
  for (let k = 0; k < NT; k++) if (table[noms[k]] !== undefined) W[k] = table[noms[k]] * ECHELLE;
  return W;
}
export let POIDS = lirePoids(APPRIS);
/** Remplace les poids courants (bancs d'essai). */
export function chargerPoids(table) { POIDS = table instanceof Float64Array ? table : lirePoids(table); return POIDS; }

export const chances = (note) => 1 / (1 + Math.exp(-note / ECHELLE));

export function evaluer(E, j, poids) {
  if (E.fin !== null) return E.fin.gagnant === null ? 0 : (E.fin.gagnant === j ? FIN - E.manche : -FIN + E.manche);
  const W = poids instanceof Float64Array ? poids : POIDS;
  regarder(E, j);
  let v = 0;
  for (let k = 0; k < ND; k++) v += F[k] * W[k];
  for (let k = 0; k < nS; k++) v += SG[k] * W[SI[k]];
  if (E.mods !== null) for (const m of E.mods) { const h = ACCROCHES[m.id]; if (h && h.evaluer) v += h.evaluer(E, m, j); }
  return v;
}

/** Le regard d'un débutant : des vies, des forces, des cartes. Rien d'autre. */
function evaluerNaif(E, j) {
  if (E.fin !== null) return evaluer(E, j);
  let v = 0;
  for (const k of [0, 1]) {
    const p = E.j[k], s = k === j ? 1 : -1;
    v += s * (0.8 * p.vie + 1.6 * p.main.length + 1.8 * p.attente.length);
    for (let i = 0; i < 5; i++) { const c = p.table[i]; if (c !== null && c.t !== 'x') v += s * (c.t === 'p' ? 1 + DEFS[c.c].cout : 0.8 + forceDe(E, k, i) + 0.8 * c.vie); }
  }
  if (E.mods !== null) for (const m of E.mods) { const h = ACCROCHES[m.id]; if (h && h.evaluer) v += h.evaluer(E, m, j); }
  return v;
}

/** Intérêt d'une carte pour la main (pioche) : la note de la position avec elle. */
export function valeurEnMain(E, j, k, poids) {
  const p = E.j[j], main = p.main;
  p.main = [...main, k];
  const v = evaluer(E, j, poids);
  p.main = main;
  return v;
}

// ═════════════════════════════ 3. CHERCHER ═════════════════════════════

/** Une seule action par carte identique : inutile de réfléchir deux fois à la même. */
function sansDoublons(E, j, l) {
  const premier = new Set(), garde = new Set();
  for (const k of E.j[j].main) {
    if (k.id === '?') continue; // une carte pas encore vue ne se joue pas
    const cle = k.c + '|' + k.dc + '|' + k.bf;
    if (!premier.has(cle)) { premier.add(cle); garde.add(k.n); }
  }
  return l.filter((a) => a.t !== 'jouer' || garde.has(a.n));
}
const SILENCE = { muet: true, sur: true };
export function essayer(V, a) { const C = cloner(V); jouer(C, a, SILENCE); return C; }

/** Note chaque action par la position qu'elle laisse. */
function unCoup(V, j, noter, W) {
  const r = [];
  for (const a of sansDoublons(V, j, actionsLegales(V, j))) { const C = essayer(V, a); r.push({ a, C, note: noter(C, j, W) }); }
  return r.sort((x, y) => y.note - x.note);
}

/** Part de la meilleure réponse visible dans le jugement d'un coup (le reste : la note moyenne). */
export const PRUDENCE = { reponse: 0.6, largeur: 10 };
/** Meilleure réponse de l'adversaire avec ce qu'on voit de lui : Assaut, glissement, pouvoir, ou rien. */
function apresReponse(C, j, W, note) {
  const o = 1 - j;
  if (C.fin !== null || C.tour !== o || C.phase !== 'actions' || C.j[0].attente.length > 0 || C.j[1].attente.length > 0) return note;
  let pire = note;
  for (const a of actionsLegales(C, o)) {
    if (a.t === 'jouer') continue; // sa main est inconnue
    const v = evaluer(essayer(C, a), j, W);
    if (v < pire) pire = v;
  }
  return pire;
}
function deuxCoups(l, j, W) {
  const n = Math.min(l.length, PRUDENCE.largeur);
  for (let k = 0; k < n; k++) l[k].note = (1 - PRUDENCE.reponse) * l[k].note + PRUDENCE.reponse * apresReponse(l[k].C, j, W, l[k].note);
  // Les coups non approfondis restent derrière.
  for (let k = n; k < l.length; k++) l[k].note = Math.min(l[k].note, l[n - 1].note) - 0.01;
  return l.sort((x, y) => y.note - x.note);
}

// ——— Le Maître : mains possibles, puis la manche jusqu'au bout ———

/** Cartes plausibles d'une classe : [définition, poids]. On connaît le jeu, pas le deck de l'autre. */
const reserves = new Map();
function reserve(classe) {
  let r = reserves.get(classe);
  if (r === undefined) {
    r = { tout: [], parCout: Array.from({ length: 13 }, () => []) };
    for (const id in CARTES) {
      const c = CARTES[id];
      if (c.classe !== classe && c.classe !== 'neutre') continue;
      const nb = (c.rarete === 'legendaire' ? 1 : 2) * (c.classe === classe ? 3 : 1);
      for (let k = 0; k < nb; k++) { r.tout.push(id); if (c.type !== 'rituel') r.parCout[Math.min(12, c.cout)].push(id); }
    }
    reserves.set(classe, r);
  }
  return r;
}
/** Remplace ce qui est caché par des cartes plausibles. h : hasard à graine propre au robot. */
function imaginer(V, j, h) {
  const D = cloner(V), o = 1 - j, lui = D.j[o], r = reserve(lui.classe);
  let n = 900000;
  const carte = (id) => ({ id, alt: null, c: id, n: n++, fin: null, p: o, jt: 1, dc: 0, bf: 0, bv: 0 });
  lui.main = lui.main.map((k) => (k.id === '?' ? carte(r.tout[Math.floor(alea(h) * r.tout.length)]) : k));
  for (let i = 0; i < 5; i++) {
    const c = lui.table[i];
    if (c === null || c.id !== '?') continue;
    const l = r.parCout[Math.min(12, Math.max(0, c.k))];
    if (l.length === 0) continue;
    const id = l[Math.floor(alea(h) * l.length)], d = DEFS[id];
    lui.table[i] = { ...c, t: d.piege ? 'p' : 'c', id, alt: null, c: id, vie: d.vie, vm: d.vie, a: d.creature && d.e.arrivee !== undefined ? 1 : 0, jt: 1 };
  }
  return D;
}
/** Joue la fin de la manche (les deux camps au jugé), puis renvoie les chances de j. */
function derouler(C, j, W, pasMax, WA) {
  const m = C.manche;
  for (let pas = 0; C.fin === null && C.manche === m && pas < pasMax;) {
    const k = C.j[0].attente.length > 0 ? 0 : C.j[1].attente.length > 0 ? 1 : -1;
    if (k >= 0) { jouer(C, { t: C.j[k].attente[0].type === 'pioche' ? 'garder' : 'choisir', j: k, i: 0 }, SILENCE); continue; }
    if (C.phase !== 'actions') break;
    const t = C.tour;
    let mieux = null, note = -Infinity;
    for (const a of sansDoublons(C, t, actionsLegales(C, t))) { const x = essayer(C, a), v = evaluer(x, t, W); if (v > note) { note = v; mieux = x; } }
    if (mieux === null) break;
    C = mieux; pas++;
  }
  return C.fin !== null ? (C.fin.gagnant === null ? 0.5 : C.fin.gagnant === j ? 1 : 0) : chances(evaluer(C, j, C.manche > m ? WA : W));
}
/** Étapes de la réflexion, par niveau : [coups encore en lice, mains imaginées]. */
export const REFLEXION = {
  2: { etapes: [[5, 1], [3, 2]], pas: 14, apriori: 1 },
  3: { etapes: [[8, 2], [5, 3], [3, 4]], pas: 14, apriori: 2 },
};
function maitre(V, j, l, W, R, WA) {
  const h = { rng: (V.uid * 7919 + V.manche * 104729 + V.j[j].main.length * 31 + V.j[j].mana * 131 + V.j[0].vie * 17 + V.j[1].vie) | 0 };
  let lice = l.slice(0, R.etapes[0][0]).map((x) => ({ x, somme: R.apriori * chances(x.note), n: R.apriori }));
  for (const [nb, fois] of R.etapes) {
    lice.sort((a, b) => b.somme / b.n - a.somme / a.n);
    lice = lice.slice(0, nb);
    if (lice.length < 2) break;
    for (let f = 0; f < fois; f++) {
      const D = imaginer(V, j, h);
      for (const c of lice) { const C = essayer(D, c.x.a); c.somme += derouler(C, j, W, R.pas, WA); c.n++; }
    }
  }
  lice.sort((a, b) => b.somme / b.n - a.somme / a.n);
  const rang = new Map(lice.map((c) => [c.x, c.somme / c.n]));
  // Les coups étudiés passent devant, notés d'après leurs chances ; les autres gardent leur note, derrière.
  const enPoints = (p) => ECHELLE * Math.log(Math.max(1e-6, p) / Math.max(1e-6, 1 - p));
  const bas = enPoints(lice[lice.length - 1].somme / lice[lice.length - 1].n);
  for (const x of l) x.note = rang.has(x) ? enPoints(rang.get(x)) : Math.min(x.note, bas - 0.01);
  return l.sort((a, b) => b.note - a.note);
}

/** Toutes les actions de j, de la meilleure à la pire, au regard d'un niveau (1 par défaut). */
export function classerActions(E, j, opt) {
  const niveau = opt && opt.niveau !== undefined ? opt.niveau : 1, W = opt && opt.poids instanceof Float64Array ? opt.poids : POIDS;
  const V = opt && opt.triche ? cloner(E) : vue(E, j);
  if (niveau <= 0) return { V, l: unCoup(V, j, evaluerNaif) };
  let l = unCoup(V, j, evaluer, W);
  if (niveau >= 2 && V.phase === 'actions' && V.j[j].attente.length === 0 && l.length > 1 && l[0].note < FIN / 2) {
    l = maitre(V, j, deuxCoups(l, j, W), W, (opt && opt.etude) || REFLEXION[niveau >= 3 ? 3 : 2], opt && opt.aube instanceof Float64Array ? opt.aube : W);
  }
  return { V, l };
}

function choisirRemplacement(E, j) {
  const q = [], vus = {};
  const cheres = E.j[j].main.filter((m) => !m.jt && DEFS[m.c].cout >= 4).length;
  for (const k of E.j[j].main) {
    if (k.jt) continue;
    const c = DEFS[k.c].cout;
    vus[k.id] = (vus[k.id] || 0) + 1;
    if (c >= 5 || (c === 4 && cheres > 1) || (vus[k.id] > 1 && c >= 3)) q.push(k.n);
  }
  return { t: 'remplacer', j, q };
}

export function choisir(E, j, opt) {
  const niveau = opt && opt.niveau !== undefined ? opt.niveau : 1, W = opt && opt.poids instanceof Float64Array ? opt.poids : POIDS;
  if (E.mods !== null) for (const m of E.mods) { const h = ACCROCHES[m.id]; if (h && h.conseil) { const a = h.conseil(E, m, j); if (a) return a; } }
  if (E.phase === 'remplacement') return niveau <= 0 ? { t: 'remplacer', j, q: [] } : choisirRemplacement(E, j);
  const att = E.j[j].attente;
  if (att.length > 0 && att[0].type === 'pioche') {
    const V = vue(E, j), cartes = V.j[j].attente[0].cartes;
    if (niveau <= 0) return { t: 'garder', j, i: (E.uid + E.manche) % cartes.length };
    const notes = cartes.map((k) => valeurEnMain(V, j, k, W));
    return { t: 'garder', j, i: notes.indexOf(Math.max(...notes)) };
  }
  const { l } = classerActions(E, j, opt);
  if (niveau <= 0) {
    // Un coup acceptable, pas forcément le meilleur (le choix vient de l'état : il est reproductible).
    const bons = l.filter((x) => x.note > l[0].note - 2);
    return bons[(E.uid * 7 + E.manche * 13 + E.j[j].main.length * 5 + E.j[j].vie) % bons.length].a;
  }
  return l[0].a;
}
