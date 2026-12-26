// LAZARET — la Descente : étages sans fin, salles au choix, reliques et malédictions.
// Le hasard y est permis, mais il vient toujours de la graine (d.rng) : même graine, mêmes choix, même descente.
//
//   nouvelleDescente(classe, graine) → d (JSON à sauvegarder). d.phase dit quoi afficher et quelle fonction appeler :
//     'portes'      d.portes = [{ type, titre, texte, … }]            → entrer(d, i)
//     'combat'      configCombat(d) → creerPartie ; à la fin          → terminerCombat(d, etat)
//     'recompense'  d.recompense = { clous, cartes, reliques }        → prendreRecompense(d, { carte, relique })   (−1 : rien)
//     'evenement'   d.evenement (id dans EVENEMENTS)                  → choisirOption(d, i) → { texte, gains }
//     'marchand'    d.marchand.articles                               → acheter(d, i), quitterMarchand(d)
//     'infirmerie'                                                    → soigner(d, 'repos'|'suture'|'lever'|'trier')
//     'designer'    d.designe = { type:'retirer'|'alterer'|'dupliquer'|'vendre' } → designer(d, rang, 'A'|'B')
//     'fin'         score(d)
import { DEFS, CARTES, lireListe } from './cartes.js';
import {
  J, ACCROCHES, accrocher, alea, entier, position, creature, cadavre, forceDe, vide,
  blesser, blesserHeros, perdreVie, soigner as soignerHeros, renforcer, infecter, detruire, regler,
  gagnerBourses, mettreEnMain, congedier, surgir,
} from './noyau.js';
import { chacune } from './effets.js';
import { configRencontre, special, RENCONTRES } from './campagne.js';
import { RELIQUES, MALEDICTIONS, EVENEMENTS, DEPARTS, ADVERSAIRES, GARDIENS, TRAITS } from './cartes/descente.js';

export { RELIQUES, MALEDICTIONS, EVENEMENTS, ADVERSAIRES, GARDIENS, TRAITS };
const parId = (l) => Object.fromEntries(l.map((x) => [x.id, x]));
const PAR_ID = { relique: parId(RELIQUES), malediction: parId(MALEDICTIONS), trait: parId(TRAITS), evenement: parId(EVENEMENTS), adversaire: parId(ADVERSAIRES) };

// ════════════════════════════ RÈGLES ACCROCHÉES ════════════════════════════
const aMoi = (f) => (E, m, v, j, ...r) => (j === m.j ? f(v, E, m, ...r) : v);
const renforcerPiece = (E, c, f, v) => { const p = position(E, c); if (p >= 0) renforcer(E, p >= 5 ? 1 : 0, p % 5, f, v); };
const visible = (c) => c !== null && c.t === 'c' && c.m === 0;

// ——— Reliques ———
const CODE = {
  'lanterne-felee': { lanterne: (E, m, l) => (E.manche <= 2 ? m.j : l) },
  'dent-noire': { force: (E, m, f, j, i, c) => (j === m.j && c.vie === 1 ? f + 2 : f) },
  'coupelle-percee': { coutSaignee: aMoi((v) => v - 1) },
  'lancettes-jumelles': { nbSaignees: aMoi((v) => v + 1) },
  'pelle-du-premier-mort': { surEnterre(E, m, j) { if (j === m.j) soignerHeros(E, j, 1); } },
  'clou-rouille': { surMort(E, m, x) { if (x.j === m.j) blesser(E, 1 - m.j, x.i, 1, m.j, null); } },
  'masque-sans-yeux': { surDemasque(E, m, j, c) { if (j === m.j && c.t === 'c') renforcerPiece(E, c, 2, 0); } },
  'cierge-double': { nbPouvoirs: aMoi((v) => v + 1) },
  'os-a-moelle': { surSurgit(E, m, j, c) { if (j === m.j && c.jt) renforcerPiece(E, c, 1, 1); } },
  'livre-de-comptes': { preparer: (E, m) => gagnerBourses(E, m.j, 2) },
  'pain-du-roi': { finManche: (E, m) => soignerHeros(E, m.j, Math.min(2, E.j[m.j].mana)) },
  'boussole-noyee': { nbGlissements: aMoi((v) => v + 2) },
  'cloche-sans-battant': {
    finManche(E, m) { if (E.manche === 3) { special('cloche', 'La cloche sans battant', 1 - m.j); chacune(E, 1 - m.j, (i) => blesser(E, 1 - m.j, i, 2, m.j, null)); } },
    affichage: (E) => (E.manche <= 3 ? { compteurs: [{ icone: 'cloche', valeur: 3 - E.manche, max: 2, titre: 'Cloche sans battant : 2 dégâts à chaque créature adverse' }] } : null),
  },
  'linceul-de-soie': {
    surMort(E, m, x) {
      const c = cadavre(E, m.j, x.i);
      if (x.j !== m.j || x.c.jt || m.d.manche === E.manche || c === null || c.n !== x.c.n) return;
      m.d.manche = E.manche;
      E.j[m.j].table[x.i] = null;
      if (J) J.push({ t: 'retourne', j: m.j, i: x.i, vers: m.j, n: c.n, id: c.id, jeton: 0 });
      mettreEnMain(E, m.j, { id: c.id, alt: c.alt, c: c.c, n: c.n, fin: c.fin, p: c.p, jt: 0, dc: c.dc, bf: c.hf, bv: c.hv });
    },
  },
  'plume-de-greffier': { cout: (E, m, n, j, k, d) => (j === m.j && d.rituel && k.id !== 'bourse' ? n - 1 : n) },
  'manteau-du-condamne': { degatsHeros: aMoi((n) => (n > 0 ? n - 1 : n)) },
  'registre-des-dettes': { surMort(E, m, x) { if (x.j !== m.j && m.d.manche !== E.manche) { m.d.manche = E.manche; gagnerBourses(E, m.j, 1); } } },
  'oeil-de-verre': { mainsOuvertes: (E, m, v, j) => v || j === m.j },
  'gants-du-chirurgien': { preparer(E, m) { E.j[m.j].vues = 3; } },
  'couronne-de-cendre': { surSaignee(E, m, j) { if (j === m.j) blesserHeros(E, 1 - j, 2, j, null); } },
  'racine-buveuse': { surRetrait(E, m, par) { if (par === m.j) soignerHeros(E, par, 1); } },
  'de-pipe': {
    debutActions(E, m) {
      const p = E.j[m.j], l = p.main.filter((k) => !k.jt && DEFS[k.c].cout + k.dc > 0);
      if (l.length === 0) return;
      const k = l[entier(E, l.length)];
      p.main = p.main.map((o) => (o === k ? { ...k, dc: k.dc - 1 } : o));
      if (J) J.push({ t: 'rabais', j: m.j, n: k.n, nb: 1 });
    },
  },
  'statuette-renversee': { force: (E, m, f, j, i) => (j === m.j && i === 2 ? f + 2 : f) },
  'aiguille-d-horloge': { mana(E, m) { E.j[m.j].mana++; E.j[m.j].manaMax++; } },
  'fiole-d-absinthe': { surPose(E, m, j, i, c) { if (j !== m.j && i >= 0 && visible(c)) infecter(E, j, i, 1); } },
  'peau-de-tambour': { avantAssaut(E, m, j, q) { if (j === m.j && q.length >= 3) for (const i of q) { const c = E.j[j].table[i]; if (c.m === 1) c.tf++; else renforcer(E, j, i, 1, 0, true); } } },
  // ——— Malédictions ———
  'toux-creuse': { debutManche(E, m) { if (E.manche > 1 && E.manche % 2 === 1) { special('toux', 'Toux creuse', m.j); perdreVie(E, m.j, 1, 'malediction'); } } },
  'semelles-de-plomb': { nbGlissements: aMoi(() => -99) },
  'mains-gourdes': { preparer(E, m) { const p = E.j[m.j], r = p.main.findIndex((k) => !k.jt); if (r >= 0) p.deck.push(p.main.splice(r, 1)[0]); } },
  'ombre-bavarde': { masquee: aMoi(() => false) },
  'dette-de-sang': { coutSaignee: aMoi((v) => v + 1) },
  'appetit-des-morts': { finManche(E, m) { for (let i = 0; i < 5; i++) if (cadavre(E, m.j, i) !== null) congedier(E, m.j, i); } },
  'voix-dans-le-mur': { preparer(E, m) { const p = E.j[1 - m.j]; if (p.deck.length > 0 && p.main.length < E.regles.mainMax) p.main.push(p.deck.shift()); } },
  'mauvais-sommeil': { preparer(E, m) { E.j[m.j].vues = 1; } },
  'marque-a-la-craie': {
    finManche(E, m) {
      if (E.manche !== 4) return;
      let k = -1, f = -1;
      chacune(E, m.j, (i) => { const n = forceDe(E, m.j, i); if (n > f) { f = n; k = i; } });
      if (k >= 0) { special('craie', 'Marque à la craie', m.j, k); detruire(E, m.j, k); }
    },
    affichage: (E) => (E.manche <= 4 ? { compteurs: [{ icone: 'marque', valeur: 4 - E.manche, max: 3, titre: 'Marque à la craie : ta créature la plus forte mourra' }] } : null),
  },
  'pain-noir': { soinHeros: aMoi((n) => n - 1) },
  // ——— Traits des adversaires ———
  'trait-avant-garde': { preparer(E, m) { if (vide(E, m.j, 2)) surgir(E, m.j, 2, m.d.carte || 'garde-de-la-herse'); } },
  'trait-peau-dure': { surPose(E, m, j, i, c) { if (j === m.j && visible(c)) renforcerPiece(E, c, 0, 1); }, surDemasque(E, m, j, c) { if (j === m.j && c.t === 'c') renforcerPiece(E, c, 0, 1); } },
  'trait-hate': { mana(E, m) { E.j[m.j].mana++; E.j[m.j].manaMax++; } },
  'trait-rancune': { surMort(E, m, x) { if (x.j === m.j) perdreVie(E, 1 - m.j, 1, 'rancune'); } },
  'trait-fureur': { force: (E, m, f, j) => (j === m.j ? f + 1 : f) },
  'trait-fievre': { surPose(E, m, j, i, c) { if (j !== m.j && i >= 0 && visible(c)) infecter(E, j, i, 1); } },
};
for (const id in CODE) accrocher(id, CODE[id]);
for (const l of [RELIQUES, MALEDICTIONS, TRAITS]) for (const x of l) if (!ACCROCHES[x.id]) throw new Error('Règle sans code : ' + x.id);

/** Les règles accrochées à une partie, pour la rangée d'icônes : [{ id, type, j, nom, texte }]. */
export function infosMods(E) {
  const r = [];
  for (const m of E.mods || []) for (const type of ['relique', 'malediction', 'trait']) { const x = PAR_ID[type][m.id]; if (x) r.push({ id: x.id, type, j: m.j, nom: x.nom, texte: x.texte }); }
  return r;
}

// ════════════════════════════ LE CHEMIN ════════════════════════════
export const SALLES = 5; // la cinquième est celle du Gardien
const tirer = (d, l) => l[entier(d, l.length)];
function pondere(d, l) { let t = alea(d) * l.reduce((s, x) => s + x[1], 0); for (const [x, p] of l) { t -= p; if (t < 0) return x; } return l[l.length - 1][0]; }

export function nouvelleDescente(classe, graine) {
  const d = {
    v: 1, classe, graine: graine || 1, rng: (graine || 1) | 0, etage: 1, salle: 1, vie: 30, vieMax: 30, clous: 20,
    deck: lireListe(DEPARTS[classe]), reliques: [], maledictions: [], vus: [], phase: 'portes', portes: [],
    piece: null, recompense: null, evenement: null, marchand: null, designe: null, retours: null,
    combats: 0, elites: 0, gardiens: 0, prixTri: 35,
  };
  ouvrirPortes(d);
  return d;
}

function traitsPour(d, nb) {
  const l = TRAITS.filter((t) => t.min <= d.etage), r = [];
  for (let k = 0; k < nb && l.length > 0; k++) r.push(l.splice(entier(d, l.length), 1)[0].id);
  return r;
}
function porteCombat(d, elite, sauf) {
  const l = ADVERSAIRES.filter((a) => a.etages[0] <= d.etage && d.etage <= a.etages[1] && !sauf.includes(a.id)), a = tirer(d, l);
  const nb = elite ? 1 + Math.floor(d.etage / 3) : (d.etage >= 3 && alea(d) < 0.35 ? 1 : 0) + (d.etage >= 7 ? 1 : 0), traits = traitsPour(d, nb);
  return { type: elite ? 'elite' : 'combat', titre: a.nom, visuel: a.visuel, adversaire: a.id, traits, texte: (traits.map((t) => PAR_ID.trait[t].nom + ' : ' + PAR_ID.trait[t].texte).join(' ') || (elite ? 'Un adversaire plus coriace.' : 'Un combat.')) + (elite ? ' Une relique à la clef.' : '') };
}
function ouvrirPortes(d) {
  d.phase = 'portes'; d.piece = null; d.recompense = null; d.evenement = null; d.marchand = null; d.designe = null; d.retours = null;
  d.portes = [];
  if (d.salle >= SALLES) {
    const l = GARDIENS.slice();
    if (d.etage % 5 === 0) l.splice(0, l.length, { rencontre: 'patient-zero', vie: 8 });
    for (let k = 0; k < 2 && l.length > 0; k++) {
      const g = l.splice(entier(d, l.length), 1)[0], r = RENCONTRES[g.rencontre];
      d.portes.push({ type: 'gardien', titre: r.nom, visuel: r.id, rencontre: r.id, traits: traitsPour(d, Math.floor((d.etage - 1) / 2)), texte: r.regle });
    }
    return;
  }
  const a = porteCombat(d, false, []);
  d.portes.push(a);
  const types = [['evenement', 34], ['combat', 22], ['elite', d.salle >= 2 ? 16 : 0], ['marchand', d.clous >= 25 ? 14 : 5], ['infirmerie', d.vie < d.vieMax * 0.6 ? 16 : 6], ['tresor', 4]];
  const pris = new Set();
  while (d.portes.length < 3) {
    const t = pondere(d, types.filter((x) => !pris.has(x[0])));
    pris.add(t);
    if (t === 'combat' || t === 'elite') d.portes.push(porteCombat(d, t === 'elite', d.portes.map((p) => p.adversaire)));
    else d.portes.push({
      evenement: { type: t, titre: 'Une porte entrouverte', texte: 'On ne sait pas ce qui attend.' }, marchand: { type: t, titre: 'Le Colporteur', texte: 'Il achète et vend, en Clous.' },
      infirmerie: { type: t, titre: "L'Infirmerie", texte: 'Un lit, du fil, un peu de silence.' }, tresor: { type: t, titre: 'Une cellule vide', texte: "Quelqu'un y a laissé ses affaires." },
    }[t]);
  }
}
function salleSuivante(d) { d.salle++; if (d.salle > SALLES) { d.salle = 1; d.etage++; } ouvrirPortes(d); }

export function entrer(d, i) {
  const p = d.portes[i];
  if (d.phase !== 'portes' || !p) throw new Error('Porte inconnue');
  d.piece = p; d.portes = [];
  if (p.type === 'combat' || p.type === 'elite' || p.type === 'gardien') d.phase = 'combat';
  else if (p.type === 'evenement') {
    let l = EVENEMENTS.filter((e) => !d.vus.includes(e.id));
    if (l.length === 0) { d.vus = []; l = EVENEMENTS; }
    d.evenement = tirer(d, l).id; d.vus.push(d.evenement); d.phase = 'evenement';
  } else if (p.type === 'marchand') { d.marchand = { articles: etal(d) }; d.phase = 'marchand'; }
  else if (p.type === 'infirmerie') d.phase = 'infirmerie';
  else { d.recompense = { clous: 10 + 5 * d.etage, cartes: null, reliques: proposerReliques(d, 2) }; d.phase = 'recompense'; }
  return d;
}

// ————————————————— Combats —————————————————
/** Niveau conseillé du robot adverse : il apprend en descendant. */
export const niveauRobot = (d) => (d.etage <= 2 ? 0 : d.etage <= 5 ? 1 : 2);
/** Vies récupérées après chaque victoire. */
export const REPIT = 4;
/** Les classes qui ne se soignent pas en combat récupèrent un peu plus entre deux portes. */
export const repit = (classe) => ({ medecins: 6, pegre: 6, bucher: 6 }[classe] || REPIT);
/** À partir de l'étage 6, chaque étage pèse de plus en plus lourd : une Descente a une fin. */
const raideur = (d) => { const n = Math.max(0, d.etage - 5); return n * (n + 3); };
export function configCombat(d) {
  const p = d.piece, g = p.type === 'gardien' ? GARDIENS.find((x) => x.rencontre === p.rencontre) || { vie: 8 } : null;
  const mods = [...d.reliques, ...d.maledictions].map((id) => ({ id, j: 0 })).concat(p.traits.map((id) => ({ id, j: 1, d: id === 'trait-avant-garde' ? { carte: d.etage >= 5 ? 'ours-de-foire' : 'garde-de-la-herse' } : {} })));
  const graine = Math.floor(alea(d) * 4294967296), commun = { graine, classe: d.classe, deck: d.deck, vie: d.vie, vieMax: d.vieMax, mods, regles: { brumeFerme: 12, bourseSecond: 0 } };
  if (g !== null) return { ...configRencontre(p.rencontre, { ...commun, vieAdverse: g.vie - 4 + 4 * (d.etage - 1) + raideur(d) }), niveau: niveauRobot(d) };
  const a = PAR_ID.adversaire[p.adversaire];
  return {
    niveau: niveauRobot(d), graine, premier: null, mods, regles: commun.regles,
    joueurs: [
      { nom: 'Toi', classe: d.classe, deck: d.deck, vie: d.vie, vieMax: d.vieMax },
      { nom: a.nom, classe: a.classe, deck: lireListe(a.deck), vues: d.etage <= 2 ? 1 : 0, // les premiers adversaires ne choisissent pas leur pioche
        vie: Math.round((6 + 3 * d.etage + Math.floor(d.salle / 2) + raideur(d)) * (p.type === 'elite' ? 1.3 : 1)) },
    ],
  };
}
export function terminerCombat(d, E) {
  if (!E.fin || E.fin.gagnant !== 0) { d.vie = 0; d.phase = 'fin'; return { victoire: false, score: score(d) }; }
  const t = d.piece.type;
  d.vie = Math.max(1, Math.min(d.vieMax, E.j[0].vie + repit(d.classe)));
  d.combats++; if (t === 'elite') d.elites++; if (t === 'gardien') d.gardiens++;
  const clous = (t === 'gardien' ? 35 : t === 'elite' ? 24 : 12) + 2 * d.etage + entier(d, 7);
  if (t === 'gardien') d.vie = Math.min(d.vieMax, d.vie + Math.round(d.vieMax * 0.3));
  d.recompense = { clous, cartes: proposerCartes(d, t === 'gardien' ? 2 : t === 'elite' ? 1 : 0), reliques: t === 'gardien' ? proposerReliques(d, 3) : t === 'elite' ? proposerReliques(d, 1) : null };
  d.phase = 'recompense';
  return { victoire: true, recompense: d.recompense };
}
function rareteTiree(d, bonus) { const e = Math.min(8, d.etage); return pondere(d, [['commune', Math.max(8, 62 - 6 * e - 18 * bonus)], ['rare', 28 + 2 * e + 4 * bonus], ['epique', 8 + 3 * e + 8 * bonus], ['legendaire', 1 + e + 4 * bonus]]); }
export function carteTiree(d, rarete, sauf) {
  const l = Object.values(CARTES).filter((c) => c.rarete === rarete && (c.classe === d.classe || c.classe === 'neutre') && !sauf.has(c.id) && !(rarete === 'legendaire' && d.deck.some((k) => k.id === c.id)));
  const classe = l.filter((c) => c.classe === d.classe), c = tirer(d, classe.length > 0 && alea(d) < 0.65 ? classe : l.length > 0 ? l : Object.values(CARTES).filter((x) => x.classe === 'neutre'));
  sauf.add(c.id);
  return { id: c.id, alt: alea(d) < 0.12 + 0.05 * Math.min(6, d.etage) ? (alea(d) < 0.5 ? 'A' : 'B') : null };
}
function proposerCartes(d, bonus) { const s = new Set(); return [0, 1, 2].map(() => carteTiree(d, rareteTiree(d, bonus), s)); }
function proposerReliques(d, nb) {
  const l = RELIQUES.filter((r) => !d.reliques.includes(r.id)), r = [];
  while (r.length < nb && l.length > 0) { const x = pondere(d, l.map((o) => [o, [0, 60, 32, 8 + 2 * d.etage][o.rarete]])); l.splice(l.indexOf(x), 1); r.push(x.id); }
  return r.length > 0 ? r : null;
}
/** choix : { carte: rang ou −1, relique: rang ou −1 } */
export function prendreRecompense(d, choix) {
  const r = d.recompense, c = choix || {};
  d.clous += r.clous;
  if (r.cartes && r.cartes[c.carte]) d.deck.push(r.cartes[c.carte]);
  if (r.reliques && r.reliques[c.relique]) d.reliques.push(r.reliques[c.relique]);
  if (d.retours) { d.phase = d.retours; d.retours = null; d.recompense = null; } else salleSuivante(d);
}

// ————————————————— Évènements —————————————————
export const optionPermise = (d, o) => !(o.exige && o.exige.clous > d.clous);
export function choisirOption(d, i) {
  const o = PAR_ID.evenement[d.evenement].options[i];
  if (d.phase !== 'evenement' || !o || !optionPermise(d, o)) throw new Error('Option impossible');
  const s = { texte: o.suite, gains: [] };
  appliquer(d, o.effets, s);
  if (d.phase === 'evenement') salleSuivante(d);
  return s;
}
function appliquer(d, f, s) {
  const gain = (type, valeur) => s.gains.push({ type, valeur });
  if (f.vieMax) { d.vieMax = Math.max(8, d.vieMax + f.vieMax); d.vie = f.vieMax > 0 ? d.vie + f.vieMax : Math.min(d.vie, d.vieMax); gain('vieMax', f.vieMax); }
  if (f.soin) { const n = Math.round((f.soin > 0 ? d.vieMax : d.vie) * f.soin); d.vie = Math.max(1, Math.min(d.vieMax, d.vie + n)); gain('vie', n); }
  if (f.vie) { d.vie = Math.max(1, Math.min(d.vieMax, d.vie + f.vie)); gain('vie', f.vie); } // un évènement ne tue jamais
  if (f.clous) { d.clous = Math.max(0, d.clous + f.clous); gain('clous', f.clous); }
  if (f.relique) { const r = f.relique === true ? (proposerReliques(d, 1) || [])[0] : f.relique; if (r) { d.reliques.push(r); gain('relique', r); } }
  if (f.malediction) { const l = MALEDICTIONS.filter((m) => !d.maledictions.includes(m.id)), m = f.malediction === true ? (l.length ? tirer(d, l).id : null) : f.malediction; if (m && !d.maledictions.includes(m)) { d.maledictions.push(m); gain('malediction', m); } }
  if (f.chance) { const r = alea(d) < f.chance.p ? f.chance.oui : f.chance.non; s.texte = r.texte; appliquer(d, r.effets, s); }
  if (f.avancer) { d.salle = Math.min(SALLES - 1, d.salle + f.avancer); gain('avancer', f.avancer); }
  if (f.carte) { const pris = new Set(); d.recompense = { clous: 0, cartes: [0, 1, 2].map(() => carteTiree(d, f.carte, pris)), reliques: null }; d.phase = 'recompense'; }
  for (const t of ['retirer', 'alterer', 'dupliquer', 'vendre']) if (f[t]) demander(d, t, t === 'vendre' ? f[t] : 0, null);
}

// ————————————————— Une carte du deck à désigner —————————————————
export const DECK_MIN = 10;
export function designables(d, type) { return d.deck.map((k, r) => r).filter((r) => (type === 'alterer' ? !d.deck[r].alt : type === 'dupliquer' ? CARTES[d.deck[r].id].rarete !== 'legendaire' : d.deck.length > DECK_MIN)); }
function demander(d, type, prix, retour) { if (designables(d, type).length === 0) return false; d.designe = { type, prix }; d.phase = 'designer'; d.retours = retour; return true; }
export function designer(d, rang, alt) {
  const { type, prix } = d.designe;
  if (d.phase !== 'designer' || !designables(d, type).includes(rang)) throw new Error('Carte impossible à désigner');
  if (type === 'retirer' || type === 'vendre') { d.deck.splice(rang, 1); if (type === 'vendre') d.clous += prix; }
  else if (type === 'alterer') d.deck[rang] = { ...d.deck[rang], alt: alt === 'B' ? 'B' : 'A' };
  else d.deck.push({ ...d.deck[rang] });
  d.designe = null;
  if (d.retours) { d.phase = d.retours; d.retours = null; } else salleSuivante(d);
}

// ————————————————— Marchand et Infirmerie —————————————————
const PRIX = { commune: 18, rare: 32, epique: 55, legendaire: 90 };
function etal(d) {
  const pris = new Set(), l = [];
  for (let k = 0; k < 4; k++) { const c = carteTiree(d, rareteTiree(d, k === 3 ? 1 : 0), pris); l.push({ type: 'carte', carte: c, prix: PRIX[CARTES[c.id].rarete] + (c.alt ? 10 : 0), vendu: false }); }
  for (const id of proposerReliques(d, 2) || []) l.push({ type: 'relique', relique: id, prix: 55 + 25 * PAR_ID.relique[id].rarete, vendu: false });
  l.push({ type: 'soin', nb: 8, texte: 'Un bol de bouillon : récupère 8 vies', prix: 25, vendu: false });
  l.push({ type: 'retirer', texte: 'Se défaire d\'une carte', prix: d.prixTri, vendu: false });
  l.push({ type: 'alterer', texte: 'Faire altérer une carte', prix: 45, vendu: false });
  return l;
}
export function acheter(d, i) {
  const a = d.marchand && d.marchand.articles[i];
  if (d.phase !== 'marchand' || !a || a.vendu || a.prix > d.clous) return false;
  if ((a.type === 'retirer' || a.type === 'alterer') && !demander(d, a.type, 0, 'marchand')) return false;
  if (a.type === 'carte') d.deck.push(a.carte);
  if (a.type === 'relique') d.reliques.push(a.relique);
  if (a.type === 'soin') d.vie = Math.min(d.vieMax, d.vie + a.nb);
  if (a.type === 'retirer') d.prixTri += 15;
  d.clous -= a.prix; a.vendu = true;
  return true;
}
export function quitterMarchand(d) { if (d.phase === 'marchand') salleSuivante(d); }
export const SOINS = [
  { id: 'repos', texte: 'Dormir : récupère 40 % de ta vie' }, { id: 'suture', texte: 'Faire altérer une carte' },
  { id: 'lever', texte: 'Lever une malédiction' }, { id: 'trier', texte: 'Retirer une carte du deck' },
];
export function soigner(d, id) {
  if (d.phase !== 'infirmerie') return false;
  if (id === 'suture' || id === 'trier') return demander(d, id === 'suture' ? 'alterer' : 'retirer', 0, null);
  if (id === 'lever') { if (d.maledictions.length === 0) return false; d.maledictions.shift(); } else d.vie = Math.min(d.vieMax, d.vie + Math.round(d.vieMax * 0.4));
  salleSuivante(d);
  return true;
}

// ————————————————— Score —————————————————
export function score(d) {
  const brut = 100 * (d.etage - 1) + 15 * (d.salle - 1) + 10 * d.combats + 30 * d.elites + 80 * d.gardiens + 5 * d.reliques.length;
  return Math.round(brut * (1 + 0.1 * d.maledictions.length));
}
export { creature };
