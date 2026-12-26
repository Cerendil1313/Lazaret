// LAZARET — l'économie : fonctions pures sur la sauvegarde S (voir sauvegarde.js). Aucun DOM, aucune horloge, aucun Math.random.
// Tous les nombres viennent de design/progression.json (recopié dans donnees.js par construire.mjs).
import { CARTES, DECKS_DEPART, CLASSES_JOUABLES } from '../moteur/cartes.js';
import { PROGRESSION as P } from './donnees.js';

// ————————————————— hasard à graine : il vit dans la sauvegarde —————————————————
export function alea(S) { S.graine = (S.graine + 0x6D2B79F5) | 0; let t = Math.imul(S.graine ^ S.graine >>> 15, 1 | S.graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
export const entier = (S, n) => Math.floor(alea(S) * n);

// ————————————————— cartes possédées —————————————————
export const ORDRE_FINITIONS = ['normale', 'brillante', 'enluminee', 'vivante', 'maudite'];
export const maxCopies = id => CARTES[id]?.rarete === 'legendaire' ? 1 : 2;
export const exemplaires = (S, id) => S.cartes[id]?.n || 0;
export const finitions = (S, id) => exemplaires(S, id) ? ['normale', ...(S.cartes[id].f || [])] : [];
export const finitionPortee = (S, id) => S.cartes[id]?.x || 'normale';
export const alterations = (S, id) => S.cartes[id]?.a || '';
const ligne = (S, id) => (S.cartes[id] ||= { n: 0, f: [], x: null, a: '', p: 0, d: 0 });

/** Ajoute une carte. Rend { id, finition, nouvelle, copie, cendres, finitionNouvelle }. */
export function recevoirCarte(S, id, fin = 'normale') {
  const c = ligne(S, id), max = maxCopies(id), avait = c.n, meilleure = Math.max(...finitions(S, id).map(f => ORDRE_FINITIONS.indexOf(f)), -1), r = { id, finition: fin, nouvelle: avait === 0, copie: Math.min(max, avait + 1), cendres: 0, finitionNouvelle: false };
  if (fin !== 'normale' && !c.f.includes(fin)) { c.f.push(fin); r.finitionNouvelle = true; if (ORDRE_FINITIONS.indexOf(fin) > ORDRE_FINITIONS.indexOf(c.x || 'normale')) c.x = fin; }
  if (avait < max) c.n++; else if (ORDRE_FINITIONS.indexOf(fin) <= meilleure) { r.cendres = P.cendres.enTrop[CARTES[id].rarete]; S.cendres += r.cendres; }
  return r;
}

// ————————————————— decks —————————————————
let nDeck = 0;
export const nouvelId = S => { let id; do id = 'd' + (Object.keys(S.decks).length + 1 + nDeck++); while (S.decks.some(d => d.id === id)); return id; };
export const deckChoisi = S => S.decks.find(d => d.id === S.deck) || S.decks[0] || null;
/** cartes d'un deck prêtes pour le moteur, avec la finition que porte chacune */
export const pourLeMoteur = (S, cartes) => cartes.map(k => { const f = finitionPortee(S, k.id); return { id: k.id, alt: k.alt || null, ...(f !== 'normale' ? { fin: f } : {}) }; });
/** un deck de départ : ses cartes entrent dans la collection, son deck dans la liste. Ne fait rien si déjà reçu. */
export function recevoirDepart(S, classe) {
  if (S.departs.includes(classe)) return null; const D = DECKS_DEPART[classe], nb = {}; S.departs.push(classe);
  for (const k of D.cartes) nb[k.id] = (nb[k.id] || 0) + 1; let neuves = 0;
  for (const id in nb) { const c = ligne(S, id), avant = c.n; c.n = Math.max(c.n, nb[id]); if (!avant) neuves++; }
  const d = { id: nouvelId(S), nom: D.nom, classe, depart: 1, cartes: D.cartes.map(k => ({ id: k.id, alt: null })) }; S.decks.push(d); S.deck ||= d.id; return { deck: d, neuves };
}
/** tout premier choix : l'ordre du joueur */
export function choisirOrdre(S, classe) {
  if (S.etape) return null; const r = recevoirDepart(S, classe); S.etape = 1; S.deck = r.deck.id; S.campagne.classe = classe; S.offertes += P.depart.alterationsOffertes;
  S.oboles += P.depart.oboles; S.gagne += P.depart.oboles; for (const c of P.depart.cercueils) S.cercueils[c]++; return r;
}

const gagner = (S, n) => { S.oboles += n; S.gagne += n; };

// ————————————————— Cercueils —————————————————
const RARES = ['commune', 'rare', 'epique', 'legendaire'];
const tirerDans = (S, chances) => { let x = alea(S); for (const [k, p] of Object.entries(chances)) { x -= p; if (x < 0) return k; } return Object.keys(chances)[0]; };
/** Une carte de cette rareté : toujours une carte manquante tant qu'il en manque. `sauf` : cartes déjà sorties de ce Cercueil. */
function carteDe(S, rarete, classe, sauf) {
  const toutes = Object.values(CARTES).filter(c => c.rarete === rarete && (!classe || c.classe === classe || c.classe === 'neutre')), manque = toutes.filter(c => exemplaires(S, c.id) < maxCopies(c.id));
  const l = manque.length ? manque : toutes, neuves = l.filter(c => !sauf.has(c.id)), pool = neuves.length ? neuves : l; return pool[entier(S, pool.length)].id;
}
export const patience = (S, r) => P.sansDoublon.patience[r] - S.patience[r];     // Cercueils avant la prochaine assurée
/** Ouvre un Cercueil possédé. Rend les cinq cartes (voir recevoirCarte), la plus belle en dernier. */
export function ouvrirCercueil(S, type, { classe = null } = {}) {
  const T = P.cercueils[type]; if (!T || !(S.cercueils[type] > 0)) return null; S.cercueils[type]--; S.ouverts++;
  const r = Array.from({ length: T.cartes }, () => tirerDans(S, T.chances)), rang = x => RARES.indexOf(x), max = () => Math.max(...r.map(rang)); let mini = rang(T.garantie);
  S.patience.epique++; S.patience.legendaire++; if (S.patience.legendaire >= P.sansDoublon.patience.legendaire) mini = 3; else if (S.patience.epique >= P.sansDoublon.patience.epique) mini = Math.max(mini, 2);
  if (max() < mini) r[r.map(rang).indexOf(Math.min(...r.map(rang)))] = RARES[mini];
  if (max() >= 2) S.patience.epique = 0; if (max() >= 3) S.patience.legendaire = 0;
  const vus = new Set(), chances = type === 'plomb' ? P.finitions.chancesPlomb : P.finitions.chances;
  return r.sort((a, b) => rang(a) - rang(b)).map(x => { const id = carteDe(S, x, T.classeAuChoix ? classe : null, vus); vus.add(id); return recevoirCarte(S, id, tirerDans(S, chances)); });
}
export function acheterCercueil(S, type) { const p = P.cercueils[type]?.prix; if (!p || S.oboles < p) return false; S.oboles -= p; S.cercueils[type]++; return true; }

// ————————————————— Cendres, finitions, altérations —————————————————
export const prixCarte = id => P.cendres.creer[CARTES[id].rarete];
export function creerCarte(S, id) { const p = prixCarte(id); if (exemplaires(S, id) >= maxCopies(id) || S.cendres < p) return null; S.cendres -= p; return recevoirCarte(S, id); }
export const prixFinition = fin => P.finitions.ameliorer[fin] ?? null;
export function ameliorer(S, id, fin) { const p = prixFinition(fin); if (!p || !exemplaires(S, id) || finitions(S, id).includes(fin) || S.cendres < p) return false; S.cendres -= p; const c = ligne(S, id); c.f.push(fin); c.x = fin; return true; }
export function porterFinition(S, id, fin) { if (!finitions(S, id).includes(fin)) return false; ligne(S, id).x = fin === 'normale' ? null : fin; return true; }
/** comment on peut débloquer une altération : 'due' (gagnée par la maîtrise), 'offerte' (au départ), 'oboles', ou null si on n'a pas la carte */
export function moyenAlteration(S, id) { const c = S.cartes[id]; if (c?.d > 0) return 'due'; if (!exemplaires(S, id)) return null; return S.offertes > 0 ? 'offerte' : 'oboles'; }
export const prixAlteration = P.maitrise.raccourci.oboles;
export function debloquer(S, id, alt) {
  const c = ligne(S, id), m = moyenAlteration(S, id); if (!m || (alt !== 'A' && alt !== 'B') || c.a.includes(alt)) return false;
  if (m === 'due') c.d--; else if (m === 'offerte') S.offertes--; else if (S.oboles < prixAlteration) return false; else S.oboles -= prixAlteration;
  c.a = [...c.a, alt].sort().join(''); return m;
}

// ————————————————— maîtrise —————————————————
export const niveauCarte = p => P.maitrise.niveaux.filter(n => p >= n.points).length;
export const suivantCarte = p => P.maitrise.niveaux.find(n => p < n.points) || null;
/** points gagnés par les cartes jouées ; rend celles qui passent un niveau */
function maitriser(S, ids, victoire) {
  const r = []; for (const id of ids) {
    if (!CARTES[id]) continue; const c = ligne(S, id), a = niveauCarte(c.p); c.p += Math.min(P.maitrise.points.maxParPartie, victoire ? P.maitrise.points.carteJoueeVictoire : P.maitrise.points.carteJoueeDefaite);
    for (let n = a + 1; n <= niveauCarte(c.p); n++) {
      const g = P.maitrise.niveaux[n - 1].gain, x = { id, niveau: n, gain: g }; r.push(x);
      if (g === 'alteration') { if (c.a.length + c.d >= 2) { gagner(S, prixAlteration); x.oboles = prixAlteration; } else if (++c.d + c.a.length === 2) { c.a = 'AB'; c.d = 0; x.tout = true; } }   // déjà tout débloqué : on rend le prix
      else { const f = g.split(':')[1]; if (!c.f.includes(f)) c.f.push(f); if (ORDRE_FINITIONS.indexOf(f) > ORDRE_FINITIONS.indexOf(c.x || 'normale')) c.x = f; }
    }
  } return r;
}
export const niveauClasse = p => P.maitriseDeClasse.niveaux.reduce((n, x) => p >= x.points ? x.niveau : n, 0);
export const suivantClasse = p => P.maitriseDeClasse.niveaux.find(n => p < n.points) || null;
const DE_CLASSE = { medecins: { dos: 'dos-absinthe', lanterne: 'lanterne-sourde' }, pegre: { dos: 'dos-ardoise', lanterne: 'lanterne-sourde' }, fossoyeurs: { dos: 'dos-ossuaire', lanterne: 'lanterne-crane' }, lignee: { dos: 'dos-velours', lanterne: 'lanterne-cristal' }, bucher: { dos: 'dos-braise', lanterne: 'lanterne-brasero' } };
/** ce que rapporte un palier de maîtrise de classe */
export const gainPalier = (classe, gain) => gain === 'portrait' ? 'portrait-' + classe : DE_CLASSE[classe]?.[gain] || gain;
function maitriserClasse(S, classe, victoire) {
  const a = S.maitrise[classe] || 0, b = S.maitrise[classe] = a + (victoire ? 3 : 1);
  return P.maitriseDeClasse.niveaux.filter(n => a < n.points && b >= n.points).map(n => { const g = gainPalier(classe, n.gain); return { niveau: n.niveau, ...donner(S, S.cercueils[g] !== undefined ? { cercueil: g } : { cosmetique: g }) }; });
}

// ————————————————— cosmétiques —————————————————
export const PRIX_PORTRAIT = 900;
export const COSMETIQUES = [...P.cosmetiques.dos.map(x => ({ ...x, genre: 'dos' })), ...P.cosmetiques.lanternes.map(x => ({ ...x, genre: 'lanterne' })), ...CLASSES_JOUABLES.map(c => ({ id: 'portrait-' + c, nom: 'Portrait maudit', prix: PRIX_PORTRAIT, genre: 'portrait', classe: c }))];
export const cosmetique = id => COSMETIQUES.find(c => c.id === id);
export const aCosmetique = (S, id) => cosmetique(id)?.prix === 0 || S.cosmetiques.a.includes(id);
/** donne une récompense { oboles, cercueil, cosmetique } ; un cosmétique déjà possédé devient son prix en Oboles */
export function donner(S, g) {
  const r = {}; if (g.oboles) { gagner(S, g.oboles); r.oboles = g.oboles; } if (g.cercueil) { S.cercueils[g.cercueil]++; r.cercueil = g.cercueil; }
  if (g.cosmetique) { if (aCosmetique(S, g.cosmetique)) { const n = cosmetique(g.cosmetique)?.prix || 100; gagner(S, n); r.oboles = (r.oboles || 0) + n; } else { S.cosmetiques.a.push(g.cosmetique); r.cosmetique = g.cosmetique; } } return r;
}
export function acheterCosmetique(S, id) { const c = cosmetique(id); if (!c || !c.prix || aCosmetique(S, id) || S.oboles < c.prix) return false; S.oboles -= c.prix; S.cosmetiques.a.push(id); porter(S, id); return true; }
export function porter(S, id) { const c = cosmetique(id); if (!c || !aCosmetique(S, id)) return false; if (c.genre === 'portrait') S.cosmetiques.portraits[c.classe] = S.cosmetiques.portraits[c.classe] ? null : 'heros-' + c.classe + '.m'; else S.cosmetiques[c.genre] = id; return true; }

// ————————————————— jours, quêtes, succès —————————————————
/** 'AAAA-MM-JJ' → numéro de jour, et semaine ('AAAA-Sn', du lundi au dimanche) */
export const numeroJour = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5);
export const semaineDe = d => 'S' + Math.floor((numeroJour(d) + 3) / 7);
export const QUETE = Object.fromEntries([...P.quetes.jour.liste, ...P.quetes.semaine.liste].map(q => [q.id, q]));
/** une quête n'est proposée que si le joueur peut la faire : ordre joué récemment, déjà en ligne, puits ouvert */
const jouable = (S, q, jour) => (q.compteur !== 'partiesClassees' || S.lp !== undefined) && (!['etages', 'gardiens'].includes(q.compteur) || !!S.campagne.faites['patient-zero']) && (!q.classe || S.jouees[q.classe] && numeroJour(jour) - numeroJour(S.jouees[q.classe]) <= 7);
function tirerQuetes(S, liste, nb, sauf = []) { const l = liste.filter(q => !sauf.includes(q.id)), r = []; while (r.length < nb && l.length) r.push({ id: l.splice(entier(S, l.length), 1)[0].id, n: 0, paye: 0 }); return r; }
export const queteFaite = q => q.n >= QUETE[q.id].but;
function payer(S, q, g) { if (q.paye || !queteFaite(q)) return null; q.paye = 1; return donner(S, g); }
const PRIME_JOUR = { oboles: P.quetes.jour.oboles }, PRIME_SEMAINE = { oboles: P.quetes.semaine.oboles, cercueil: P.quetes.semaine.cercueil };
/** À appeler à l'ouverture et après chaque partie : nouvelles quêtes si le jour ou la semaine a changé. Rend les Oboles de quêtes oubliées. */
export function preparerJour(S, jour) {
  const Q = S.quetes, s = semaineDe(jour), oublie = { oboles: 0 }; if (S.jour.d !== jour) S.jour = { d: jour, robots: 0, gagne: 0 };
  if (Q.d !== jour) { for (const q of Q.jour) if (QUETE[q.id]) oublie.oboles += payer(S, q, PRIME_JOUR)?.oboles || 0; Q.jour = tirerQuetes(S, P.quetes.jour.liste.filter(q => jouable(S, q, jour)), P.quetes.jour.nombre, Q.jour.map(q => q.id)); Q.echange = P.quetes.jour.changement; Q.d = jour; }
  if (Q.s !== s) { for (const q of Q.semaine) if (QUETE[q.id]) { const g = payer(S, q, PRIME_SEMAINE); if (g) { oublie.oboles += g.oboles; oublie.cercueil = g.cercueil; } } Q.semaine = tirerQuetes(S, P.quetes.semaine.liste.filter(q => jouable(S, q, jour)), P.quetes.semaine.nombre, Q.semaine.map(q => q.id)); Q.s = s; }
  return oublie.oboles || oublie.cercueil ? oublie : null;
}
export function changerQuete(S, i, jour) { const Q = S.quetes, q = Q.jour[i]; if (!q || q.paye || queteFaite(q) || Q.echange < 1) return false; const n = tirerQuetes(S, P.quetes.jour.liste.filter(x => jouable(S, x, jour)), 1, Q.jour.map(x => x.id))[0]; if (!n) return false; Q.jour[i] = n; Q.echange--; return true; }
export const reclamer = (S, genre, i) => { const q = S.quetes[genre][i]; return q ? payer(S, q, genre === 'jour' ? PRIME_JOUR : PRIME_SEMAINE) : null; };
export const aReclamer = S => [...S.quetes.jour, ...S.quetes.semaine].filter(q => QUETE[q.id] && !q.paye && queteFaite(q)).length;
function avancerQuetes(S, C, { classe, victoire }) {
  const r = []; for (const q of [...S.quetes.jour, ...S.quetes.semaine]) {
    const D = QUETE[q.id]; if (!D || q.paye) continue; const avant = q.n;
    if (D.compteur === 'victoiresParClasse') { if (victoire && classe && !(q.c ||= []).includes(classe)) { q.c.push(classe); q.n++; } } else if (D.compteur === 'etages') q.n = Math.max(q.n, C.etages || 0); else q.n += C[D.compteur] || 0;
    q.n = Math.min(q.n, D.but); if (q.n !== avant) r.push({ id: q.id, texte: D.texte, avant, n: q.n, but: D.but, faite: q.n >= D.but });
  } return r;
}
/** valeur actuelle d'un compteur de succès */
export function valeurCompteur(S, c) {
  if (c === 'victoiresParClasse') return Object.values(S.victoiresParClasse).filter(n => n > 0).length; if (c === 'cartesUniques') return Object.keys(S.cartes).filter(id => CARTES[id] && S.cartes[id].n > 0).length;
  if (c === 'alterations') return Object.values(S.cartes).reduce((t, x) => t + (x.a?.length || 0), 0); if (c === 'finitionMaudite') return Object.values(S.cartes).some(x => x.f?.includes('maudite')) ? 1 : 0;
  return S.compteurs[c] ?? (c === 'acte' ? -1 : 0);
}
export const SUCCES = P.succes;
/** donne les succès tout juste atteints */
export function verifierSucces(S) { const r = []; for (const s of SUCCES) if (!S.succes[s.id] && valeurCompteur(S, s.compteur) >= s.but) { S.succes[s.id] = 1; r.push({ ...s, gain: donner(S, s) }); } return r; }

// ————————————————— après une partie —————————————————
/**
 * b : bilan de bilan.js { compteurs, jouees, manche, vie, intact, resultat: 'victoire' | 'defaite' | 'nul', abandon }
 * o : { genre: 'robot' | 'classe' | 'amical' | 'campagne' | 'descente', classe, jour, rencontre?: { id, oboles, cercueil, lecon, acteFini } }
 * Rend tout ce qu'il faut montrer : { lignes: [[texte, oboles]], oboles, cendres, cercueils, cartes, classe, quetes, succes, depart }
 */
export function crediter(S, b, o) {
  const G = P.gains, v = b.resultat === 'victoire', r = { lignes: [], oboles: 0, cendres: 0, cercueils: [], cartes: [], paliers: [], quetes: [], succes: [], depart: null };
  const oubli = preparerJour(S, o.jour), plus = (t, n) => { if (n > 0) { gagner(S, n); r.lignes.push([t, n]); r.oboles += n; } }, coffre = c => { S.cercueils[c]++; r.cercueils.push(c); }; if (oubli) { r.lignes.push(["Quêtes d'hier", oubli.oboles]); r.oboles += oubli.oboles; }
  const court = b.abandon && b.manche < 4, mot = { victoire: 'Victoire', defaite: 'Défaite', nul: 'Égalité' }[b.resultat];
  if (o.classe) S.jouees[o.classe] = o.jour;
  const neuf = v && o.rencontre && !S.campagne.faites[o.rencontre.id], refaite = !!o.rencontre?.lecon && !neuf;   // une leçon refaite ne rapporte rien ; une rencontre refaite compte comme une partie contre un robot
  if (o.genre === 'campagne') { const R = o.rencontre; if (neuf) { S.campagne.faites[R.id] = 1; plus(R.lecon ? 'Leçon apprise' : 'Rencontre vaincue', R.oboles); if (R.cercueil) coffre(R.cercueil); } else if (!refaite && !court) { S.jour.robots++; plus(v ? 'Déjà vaincu' : mot, S.jour.robots > G.robot.maxParJour ? 3 : G.robot[b.resultat]); } }
  else if (o.genre !== 'descente' && !court) { let n = G[o.genre][b.resultat]; if (o.genre === 'robot' || o.genre === 'amical') { S.jour.robots++; if (S.jour.robots > G.robot.maxParJour) n = 3; } plus(mot, n); }   // entre amis, le même plafond que contre les robots
  if (o.genre === 'classe') { S.serie = v ? S.serie + 1 : b.resultat === 'nul' ? S.serie : 0; if (v) { plus(`${S.serie} victoires de suite`, G.classe.bonusSerie[Math.min(S.serie, G.classe.bonusSerie.length) - 1]); S.cendres += P.cendres.parVictoireClassee; r.cendres += P.cendres.parVictoireClassee; } }
  if (v && !S.jour.gagne && !refaite && o.genre !== 'descente') { S.jour.gagne = 1; plus('Première victoire du jour', G.premiereVictoireDuJour); }
  if (court || refaite) return r;
  // compteurs
  const C = { ...b.compteurs, parties: 1, ...(v ? { victoires: 1 } : {}), ...(o.genre === 'classe' ? { partiesClassees: 1, ...(v ? { victoiresClassees: 1 } : {}) } : {}), ...(o.genre === 'campagne' && v ? { rencontres: 1, ...(b.intact && !o.rencontre.lecon ? { rencontreIntacte: 1 } : {}) } : {}), ...(v && b.vie === 1 ? { victoireUneVie: 1 } : {}), ...(o.plus || {}) };
  for (const k in C) S.compteurs[k] = k === 'etages' ? Math.max(S.compteurs[k] || 0, C[k]) : (S.compteurs[k] || 0) + C[k];
  if (o.rencontre?.acteFini !== undefined && v) S.compteurs.acte = Math.max(S.compteurs.acte ?? -1, o.rencontre.acteFini);
  if (v && o.classe) S.victoiresParClasse[o.classe] = (S.victoiresParClasse[o.classe] || 0) + 1;
  // decks de départ : un par leçon apprise, le dernier à la première victoire
  const suivant = CLASSES_JOUABLES.find(c => !S.departs.includes(c)); if (v && suivant && (o.rencontre?.lecon ? neuf : !S.victoireDepart)) { if (!o.rencontre?.lecon) S.victoireDepart = 1; r.depart = suivant; recevoirDepart(S, suivant); }
  r.cartes = maitriser(S, b.jouees, v); if (o.classe) r.paliers = maitriserClasse(S, o.classe, v); for (const x of r.paliers) if (x.cercueil) r.cercueils.push(x.cercueil);
  r.quetes = avancerQuetes(S, C, { classe: o.classe, victoire: v }); r.succes = verifierSucces(S); return r;
}
/** fin d'une Descente : Oboles selon le score, Cercueil la première fois qu'un étage est atteint avec cette classe */
export function crediterDescente(S, { classe, score, etage, gardiens = 0, jour }) {
  preparerJour(S, jour); const D = P.gains.descente, r = { oboles: Math.min(D.max, Math.round(score * D.obolesParScore)), cercueils: [], record: false, quetes: [], succes: [] }; gagner(S, r.oboles);
  const vus = (S.descente.etages[classe] ||= []); for (const e in D.etages) if (etage >= +e && !vus.includes(+e)) { vus.push(+e); S.cercueils[D.etages[e]]++; r.cercueils.push(D.etages[e]); }
  const R = S.descente.records[classe]; if (!R || score > R.score) { S.descente.records[classe] = { score, etage }; r.record = true; }
  S.compteurs.etages = Math.max(S.compteurs.etages || 0, etage); S.compteurs.gardiens = (S.compteurs.gardiens || 0) + gardiens; r.quetes = avancerQuetes(S, { etages: etage, gardiens }, {}); r.succes = verifierSucces(S); return r;
}
/** saison = mois civil. `palier` : 1 à 7, rang atteint maintenant (null : rien joué). Rend la récompense de la saison passée, s'il y en a une. */
export function saison(S, mois, palier = null) {
  let r = null; if (S.saison.d !== mois) { const g = P.rangs.parRang[S.saison.max]; if (S.saison.d && g) r = { mois: S.saison.d, rang: S.saison.max, ...donner(S, g) }; S.saison = { d: mois, max: 0, rendu: '' }; }
  if (palier) S.saison.max = Math.max(S.saison.max, palier); return r;
}
export { CLASSES_JOUABLES, P as PROGRESSION };
