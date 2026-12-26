// LAZARET — le code des cartes.
// Une entrée par carte ; « id:A » ou « id:B » remplace entièrement l'entrée de base quand l'altération
// change la mécanique (si elle ne change que des nombres, l'entrée de base suffit : les nombres sont dans d.v).
//
// Moments possibles :
//   arrivee, embuscade, debut, fin      (E, j, i, c, d)
//   trepas                              (E, j, i, c, d, forceAuMomentDeMourir)
//   debutCadavre                        (E, j, i, cadavre, d)      — le cadavre lui-même agit
//   piege                               (E, j, i, c, d, attaquante) — joueur et emplacement du piège
//   rituel                              (E, j, cible, d, carte)    — cible {j, e} ou null
//   surMort                             (E, j, i, c, d, {j, i, c, force}) — une créature est morte
//   surEnterre, surSquelette, surSoin, surPerte, surPrime, surDemasque, surBourse, surSaignee, surPouvoir, surGlisse
//   blesse, aTue(…, position), blesseHeros
//   valeurs calculées : force, aura, percee, frappe, cout, saignee, pouvoir, compteur
// Les effets ne traitent pas les morts eux-mêmes : le noyau s'en charge juste après.
import { DEFS } from './cartes.js';
import {
  J, creature, cadavre, libre, vide, vivante, exsangue, forceDe, position as ou,
  blesser, blesserHeros, perdreVie, soigner, soignerCreature, renforcer,
  infecter, guerir, poserContrat, entraver, detruire, sacrifier,
  retirerCadavre, enterrer, deposerCadavre, surgir, surgirQuelquePart, relever, ranimer,
  mettreEnMain, gagnerBourses, piocher, renvoyer, deplacer, echanger, changerCamp,
  avancerBrume, retournerBrume, demasquer, demasquerDecouvertes, masquer, regler,
} from './noyau.js';

const VIDE = Object.freeze({});
const TOUTE = 99;

// ————— Raccourcis —————
const voisins = [-1, 1];
const adv = (j) => 1 - j;
/** Applique f à chaque créature visible d'un camp, de gauche à droite. */
function chacune(E, j, f) { for (let k = 0; k < 5; k++) { const o = creature(E, j, k); if (o !== null) f(k, o); } }
function voisines(E, j, i, f) { for (const s of voisins) { const o = creature(E, j, i + s); if (o !== null) f(i + s, o); } }
const infecterEnFace = (E, j, i, n) => infecter(E, adv(j), i, n);
const compterCadavres = (E, j) => { let n = 0; for (let k = 0; k < 5; k++) if (cadavre(E, j, k) !== null) n++; return n; };
/** Retire un cadavre d'en face, puis (si permis) voisin de gauche, puis de droite. */
function prendreCadavre(E, j, i, aussiVoisins) {
  if (cadavre(E, adv(j), i) !== null) { retirerCadavre(E, j, adv(j), i); return true; }
  if (aussiVoisins) for (const s of voisins) if (cadavre(E, j, i + s) !== null) { retirerCadavre(E, j, j, i + s); return true; }
  return false;
}
/** Emplacement voisin libre : vide d'abord (gauche puis droite), sinon avec un cadavre. */
function voisinLibre(E, j, i) {
  for (const s of voisins) if (vide(E, j, i + s)) return i + s;
  for (const s of voisins) if (libre(E, j, i + s)) return i + s;
  return -1;
}
const surContrat = (j, o) => o !== null && o.contrat === 1 + j;
const zelotesAutour = (E, j, i) => { for (const s of voisins) surgir(E, j, i + s, 'zelote'); };

export const EFFETS = {
  // ═══════════════════ MÉDECINS ═══════════════════
  'rat-porteur': { arrivee: (E, j, i, c, d) => infecterEnFace(E, j, i, d.v.peste) },
  'rat-porteur:B': { trepas: (E, j, i, c, d) => infecterEnFace(E, j, i, d.v.peste) },

  'eleve-anatomiste': { arrivee(E, j, i, c, d) { if (prendreCadavre(E, j, i, false)) piocher(E, j, d.v.cartes); } },
  'eleve-anatomiste:A': { arrivee(E, j, i, c, d) { if (prendreCadavre(E, j, i, true)) piocher(E, j, d.v.cartes); } },
  'eleve-anatomiste:B': { arrivee(E, j, i, c, d) { infecter(E, j, i, d.v.peste); if (prendreCadavre(E, j, i, false)) piocher(E, j, d.v.cartes); } },

  'porteuse-saine': { arrivee: (E, j, i, c, d) => infecter(E, j, i, d.v.peste) },
  'porteuse-saine:A': {
    arrivee: (E, j, i, c, d) => infecter(E, j, i, d.v.peste),
    trepas: (E, j, i, c, d) => infecterEnFace(E, j, i, d.v.adieu),
  },
  'porteuse-saine:B': {
    arrivee: (E, j, i, c, d) => infecter(E, j, i, d.v.peste),
    force: (E, j, i, c, d) => (c.peste > 0 ? d.v.bonus : 0),
  },

  'coup-de-lancette': { rituel(E, j, x, d) { const o = creature(E, x.j, x.e); blesser(E, x.j, x.e, o.peste > 0 ? d.v.infectee : d.v.degats, j, null); } },
  'coup-de-lancette:A': { rituel(E, j, x, d) { blesser(E, x.j, x.e, d.v.degats, j, null); infecter(E, x.j, x.e, d.v.peste); } },

  'fievre-des-marais': { rituel: (E, j, x, d) => infecter(E, x.j, x.e, d.v.peste) },
  'fievre-des-marais:A': { rituel(E, j, x, d) { infecter(E, x.j, x.e, d.v.peste); voisines(E, x.j, x.e, (k) => infecter(E, x.j, k, d.v.voisines)); } },
  'fievre-des-marais:B': { rituel(E, j, x, d) { infecter(E, x.j, x.e, d.v.peste); piocher(E, j, d.v.cartes); } },

  'nuit-de-crise': { rituel(E, j, x, d) { for (const k of [E.lanterne, 1 - E.lanterne]) chacune(E, k, (i, o) => { if (o.peste > 0) blesser(E, k, i, o.peste * d.v.fois, j, null); }); } },
  'nuit-de-crise:B': { rituel(E, j, x, d) { chacune(E, adv(j), (i, o) => { if (o.peste > 0) blesser(E, adv(j), i, o.peste * d.v.fois, j, null); }); chacune(E, j, (i) => guerir(E, j, i)); } },

  'chirurgienne-des-fosses': { surMort(E, j, i, c, d, m) { if (m.c.peste > 0) soigner(E, j, d.v.soin); } },
  'chirurgienne-des-fosses:A': { surMort(E, j, i, c, d, m) { if (m.c.peste > 0 && c.z !== E.manche) { c.z = E.manche; piocher(E, j, d.v.cartes); } } },

  'paillasse-souillee': { piege(E, j, i, c, d, a) { const p = ou(E, a); infecter(E, adv(j), p % 5, d.v.peste); voisines(E, adv(j), p % 5, (k) => infecter(E, adv(j), k, d.v.peste)); } },
  'paillasse-souillee:A': { piege: (E, j, i, c, d, a) => infecter(E, adv(j), ou(E, a) % 5, d.v.peste) },
  'paillasse-souillee:B': { piege(E, j, i, c, d, a) { const p = ou(E, a) % 5; infecter(E, adv(j), p, d.v.peste); voisines(E, adv(j), p, (k) => infecter(E, adv(j), k, d.v.peste)); soigner(E, j, d.v.soin); } },

  'poseuse-de-sangsues': { arrivee: (E, j, i) => deplacerPeste(E, j, i) },
  'poseuse-de-sangsues:A': { arrivee(E, j, i, c, d) { deplacerPeste(E, j, i); soigner(E, j, d.v.soin); } },
  'poseuse-de-sangsues:B': { fin: (E, j, i, c, d) => infecterEnFace(E, j, i, d.v.peste) },

  'miasme-rampant': { rituel: (E, j, x, d) => chacune(E, adv(j), (i) => infecter(E, adv(j), i, d.v.peste)) },
  'miasme-rampant:A': { rituel(E, j, x, d) { chacune(E, adv(j), (i) => infecter(E, adv(j), i, d.v.peste)); piocher(E, j, d.v.cartes); } },
  'miasme-rampant:B': { rituel(E, j, x, d) { for (const k of [0, 1]) chacune(E, k, (i) => infecter(E, k, i, d.v.peste)); } },

  'maitre-d-amphitheatre': { pouvoir: { classe: 'medecins' } },
  'maitre-d-amphitheatre:A': { pouvoir: { classe: 'medecins' }, surPouvoir(E, j, i, c, d) { if (E.j[j].classe === 'medecins') infecterEnFace(E, j, i, d.v.peste); } },

  'l-assemble': { arrivee: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus * E.j[j].retires), compteur: (E, j) => E.j[j].retires },
  'l-assemble:B': { arrivee: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus * E.j[j].retires), trepas: (E, j, i, c, d, f) => soigner(E, j, f), compteur: (E, j) => E.j[j].retires },

  'malvine-orcade': {
    arrivee(E, j, i, c, d) {
      let morte = false;
      chacune(E, adv(j), (k, o) => { if (o.peste > 0) { blesser(E, adv(j), k, o.peste * d.v.fois, j, null); if (!vivante(o)) morte = true; } });
      if (morte) piocher(E, j, d.v.cartes);
    },
  },
  'malvine-orcade:A': { arrivee(E, j, i, c, d) { chacune(E, adv(j), (k) => infecter(E, adv(j), k, d.v.peste)); chacune(E, adv(j), (k, o) => blesser(E, adv(j), k, o.peste * d.v.fois, j, null)); } },
  'malvine-orcade:B': { debut: (E, j, i, c, d) => chacune(E, adv(j), (k, o) => { if (o.peste > 0) blesser(E, adv(j), k, o.peste * d.v.fois, j, null); }) },

  'roi-de-rats': { surMort(E, j, i, c, d, m) { if (m.c.peste > 0) surgirQuelquePart(E, j, 'rat'); } },
  'roi-de-rats:A': { surMort(E, j, i, c, d, m) { if (m.c.peste > 0) grandir(E, j, i, d.v.bonus); } },
  'roi-de-rats:B': { arrivee(E, j, i) { for (const s of voisins) surgir(E, j, i + s, 'rat'); } },

  // ═══════════════════ PÈGRE ═══════════════════
  'vide-gousset': { blesseHeros: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },
  'vide-gousset:A': { arrivee: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },
  'vide-gousset:B': { embuscade: (E, j, i, c, d) => renforcer(E, j, i, d.v.bonus, 0) },

  'guetteuse-des-toits': { embuscade: (E, j, i) => poserContrat(E, adv(j), i, j, 1) },
  'guetteuse-des-toits:A': { arrivee: (E, j, i) => poserContrat(E, adv(j), i, j, 1) },
  'guetteuse-des-toits:B': { embuscade: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },

  'surineur-de-l-impasse': { embuscade: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },
  'surineur-de-l-impasse:A': { embuscade(E, j, i, c, d) { poserContrat(E, adv(j), i, j, 1); blesser(E, adv(j), i, d.v.degats, j, c); } },
  'surineur-de-l-impasse:B': { embuscade: (E, j, i, c, d) => renforcer(E, j, i, d.v.bonus, 0, true) },

  'tete-mise-a-prix': { rituel(E, j, x, d) { poserContrat(E, x.j, x.e, j, 1); blesser(E, x.j, x.e, d.v.degats, j, null); } },
  'tete-mise-a-prix:A': { rituel: (E, j, x, d) => poserContrat(E, x.j, x.e, j, d.v.prime) },
  'tete-mise-a-prix:B': { rituel(E, j, x) { poserContrat(E, x.j, x.e, j, 1); voisines(E, x.j, x.e, (k) => poserContrat(E, x.j, k, j, 1)); } },

  'machoire-de-fer': { piege: (E, j, i, c, d, a) => blesser(E, adv(j), ou(E, a) % 5, d.v.degats, j, null) },
  'machoire-de-fer:B': { piege(E, j, i, c, d, a) { blesser(E, adv(j), ou(E, a) % 5, d.v.degats, j, null); gagnerBourses(E, j, d.v.bourses); } },

  'tueuse-de-confiance': { frappe: (E, j, c, d, o, f) => (surContrat(j, o) ? f * d.v.fois : f) },
  'tueuse-de-confiance:A': { frappe: (E, j, c, d, o, f) => (surContrat(j, o) ? f * d.v.fois : f), embuscade: (E, j, i) => poserContrat(E, adv(j), i, j, 1) },
  'tueuse-de-confiance:B': { aTue: (E, j, pos, c, d) => gagnerBourses(E, j, d.v.bourses) },

  recel: { rituel(E, j, x, d) { piocher(E, j, d.v.cartes, adv(j), d.v.rabais); if (d.v.bourses) gagnerBourses(E, j, d.v.bourses); } },

  'trappe-de-cave': { piege: (E, j, i, c, d, a) => renvoyer(E, adv(j), ou(E, a) % 5, d.v.surcout) },
  'trappe-de-cave:B': { piege: (E, j, i, c, d, a) => detruire(E, adv(j), ou(E, a) % 5, true) },

  'passeur-de-minuit': { surDemasque: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },
  'passeur-de-minuit:A': { surDemasque(E, j, i, c, d, o) { const p = ou(E, o); if (p >= 0 && o.t === 'c') grandir(E, j, p % 5, d.v.bonus); } },
  'passeur-de-minuit:B': { surDemasque: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },

  'homme-sans-ombre': { embuscade: (E, j, i, c, d) => renforcer(E, j, i, d.v.bonus, 0) },
  'homme-sans-ombre:A': {},
  'homme-sans-ombre:B': { aTue(E, j, pos, c) { if (pos >= 0 && vivante(c)) masquer(E, j, pos % 5); } },

  'solde-de-tout-compte': { rituel(E, j, x, d) { if (surContrat(j, creature(E, x.j, x.e))) detruire(E, x.j, x.e); else blesser(E, x.j, x.e, d.v.degats, j, null); } },
  'solde-de-tout-compte:A': { rituel: (E, j, x) => detruire(E, x.j, x.e, true) },
  'solde-de-tout-compte:B': { rituel(E, j, x, d) { const o = creature(E, x.j, x.e); blesser(E, x.j, x.e, d.v.degats, j, null); if (!vivante(o)) gagnerBourses(E, j, d.v.bourses); } },

  'dame-du-tripot': { debut: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },
  'dame-du-tripot:A': { arrivee: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses), surBourse: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },
  'dame-du-tripot:B': { arrivee: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses), surBourse: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus) },

  'dame-sorgue': {
    arrivee: (E, j) => chacune(E, adv(j), (k) => poserContrat(E, adv(j), k, j, 1)),
    surPrime: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses),
  },
  'dame-sorgue:A': { arrivee: (E, j, i, c, d) => chacune(E, adv(j), (k) => { poserContrat(E, adv(j), k, j, 1); blesser(E, adv(j), k, d.v.degats, j, c); }) },
  'dame-sorgue:B': { arrivee: (E, j, i) => poserContrat(E, adv(j), i, j, 1), surPrime: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },

  'monsieur-personne': { embuscade(E, j, i) { const v = voisinLibre(E, j, i); if (v >= 0) changerCamp(E, adv(j), i, v); } },
  'monsieur-personne:A': { embuscade(E, j, i, c) { const o = creature(E, adv(j), i); if (o !== null) copier(E, j, i, c, o); } },
  'monsieur-personne:B': { arrivee(E, j, i, c, d) { const v = voisinLibre(E, j, i); if (v >= 0 && creature(E, adv(j), i) !== null && forceDe(E, adv(j), i) <= d.v.seuil) changerCamp(E, adv(j), i, v); } },

  // ═══════════════════ FOSSOYEURS ═══════════════════
  'chien-deterreur': { arrivee(E, j, i, c, d) { let n = d.v.cadavres; for (const s of voisins) if (n > 0 && deposerCadavre(E, j, i + s, 'cadavre-anonyme')) n--; } },
  'chien-deterreur:B': { arrivee(E, j, i, c, d) { for (const s of voisins) if (cadavre(E, j, i + s) !== null) { retirerCadavre(E, j, j, i + s); renforcer(E, j, i, d.v.bf, d.v.bv); return; } } },

  'vieux-terrassier': { surEnterre: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus) },
  'vieux-terrassier:B': { surEnterre: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },

  'pleureuse-a-gages': { surMort(E, j, i, c, d, m) { if (m.j === j) soigner(E, j, d.v.soin); } },
  'pleureuse-a-gages:A': { surMort(E, j, i, c, d, m) { if (m.j === j) blesserHeros(E, adv(j), d.v.degats, j, null); } },
  'pleureuse-a-gages:B': { surMort(E, j, i, c, d, m) { if (m.j === j) grandir(E, j, i, d.v.bonus); } },

  'marcheur-d-ossuaire': {
    trepas(E, j, i, c, d) {
      remplacer(E, j, i, 'squelette', d.v.bonus);
      if (d.v.squelettes > 1) for (const s of voisins) if (vide(E, j, i + s)) { surgir(E, j, i + s, 'squelette', d.v.bonus, d.v.bonus); return; }
    },
  },

  exhumation: { rituel: (E, j, x, d) => ranimer(E, j, x.j, x.e, d.v.vie) },
  'exhumation:B': { rituel(E, j, x) { const k = retirerCadavre(E, j, x.j, x.e); reprendre(E, j, k, 0); } },

  'rangeuse-d-os': { surSquelette(E, j, i, c, d, o) { const p = ou(E, o); if (p >= 0) renforcer(E, j, p % 5, d.v.bf, d.v.bv); } },
  'rangeuse-d-os:B': { arrivee(E, j, i) { for (const s of voisins) relever(E, j, j, i + s); } },

  'procession-muette': { rituel(E, j, x, d) { for (let k = 0; k < 5; k++) relever(E, j, j, k, d.v.bonus, d.v.bonus); } },
  'procession-muette:B': { rituel(E, j) { for (let k = 0; k < 5; k++) relever(E, j, j, k); for (let k = 0; k < 5; k++) relever(E, j, adv(j), k); } },

  'fosse-ouverte': { piege(E, j, i, c, d, a) { blesser(E, adv(j), ou(E, a) % 5, d.v.degats, j, null); if (!vivante(a)) surgir(E, j, i, 'squelette'); } },
  'fosse-ouverte:B': { piege(E, j, i) { surgir(E, j, i, 'squelette'); for (const s of voisins) if (vide(E, j, i + s)) surgir(E, j, i + s, 'squelette'); } },

  corbillard: { arrivee(E, j, i, c, d) { grandir(E, j, i, d.v.bonus * toutEnterrer(E, j, false)); } },
  'corbillard:A': { arrivee(E, j, i, c, d) { grandir(E, j, i, d.v.bonus * toutEnterrer(E, j, true)); } },
  'corbillard:B': { arrivee(E, j, i, c, d) { soigner(E, j, d.v.soin * toutEnterrer(E, j, false)); } },

  'embaumeuse-aveugle': { arrivee(E, j, i, c, d) { for (const s of voisins) ranimer(E, j, j, i + s, d.v.vie, d.v.bonus || 0); } },
  'embaumeuse-aveugle:A': { arrivee(E, j, i, c, d) { for (const s of voisins) if (ranimer(E, j, j, i + s, d.v.vie) !== null) return; } },

  'colosse-du-charnier': { cout: (E, j, d) => d.v.rabais * (E.j[j].enterres + E.j[j].releves), compteur: (E, j) => E.j[j].enterres + E.j[j].releves },

  'grande-releve': { rituel(E, j, x, d) { for (let k = 0; k < 5; k++) ranimer(E, j, j, k, d.v.vie); } },
  'grande-releve:A': { rituel(E, j, x, d) { for (let k = 0; k < 5; k++) ranimer(E, j, j, k, d.v.vie); for (let k = 0; k < 5; k++) ranimer(E, j, adv(j), k, d.v.vie); } },

  'mere-linceul': { fin(E, j) { for (let k = 0; k < 5; k++) relever(E, j, j, k); } },
  'mere-linceul:A': {
    fin(E, j, i, c, d) {
      for (let k = 0; k < 5; k++) if (relever(E, j, j, k) !== null) break;
      chacune(E, j, (k, o) => { if (o.id === 'squelette') renforcer(E, j, k, d.v.bonus, d.v.bonus); });
    },
  },
  'mere-linceul:B': { arrivee(E, j, i, c, d) { for (let k = 0; k < 5; k++) relever(E, j, j, k, d.v.bonus, d.v.bonus); } },

  'anselme-sans-repos': {
    debutCadavre(E, j, i, c, d) {
      const bonus = c.hf + d.v.bonus; // le bonus s'accumule sur la carte elle-même
      const o = ranimer(E, j, j, i, TOUTE);
      E.j[j].retires--; E.j[j].releves--; // il se relève seul : personne n'a rien consommé
      if (o !== null && d.v.bonus) { o.hf = bonus; o.hv = bonus; renforcer(E, j, i, d.v.bonus, d.v.bonus); }
    },
  },

  // ═══════════════════ LIGNÉE ═══════════════════
  'page-au-teint-de-cire': { arrivee: (E, j, i, c, d) => perdreVie(E, j, d.v.perte, 'carte') },
  'page-au-teint-de-cire:A': { force: (E, j, i, c, d) => (exsangue(E, j) ? d.v.bonus : 0) },
  'page-au-teint-de-cire:B': { arrivee(E, j, i, c, d) { perdreVie(E, j, d.v.perte, 'carte'); piocher(E, j, d.v.cartes); } },

  'echansonne:B': { arrivee: (E, j, i, c, d) => perdreVie(E, j, d.v.perte, 'carte') },

  'duelliste-au-gant-noir': { arrivee: (E, j, i, c, d) => perdreVie(E, j, d.v.perte, 'carte') },
  'duelliste-au-gant-noir:A': {},
  'duelliste-au-gant-noir:B': { force: (E, j, i, c, d) => (exsangue(E, j) ? d.v.bonus : 0) },

  'dime-de-sang': { rituel(E, j, x, d) { perdreVie(E, j, d.v.perte, 'carte'); piocher(E, j, d.v.cartes); } },

  'premiere-morsure': { rituel(E, j, x, d) { blesser(E, x.j, x.e, d.v.degats, j, null); soigner(E, j, d.v.soin); } },
  'premiere-morsure:B': { rituel: (E, j, x, d) => blesser(E, x.j, x.e, exsangue(E, j) ? d.v.affame : d.v.degats, j, null) },

  'levrier-de-la-cour': { force: (E, j, i, c, d) => (exsangue(E, j) ? d.v.bonus : 0), percee: (E, j) => exsangue(E, j) },
  'levrier-de-la-cour:A': { force: (E, j, i, c, d) => (exsangue(E, j) ? d.v.bonus : 0) },
  'levrier-de-la-cour:B': { arrivee: (E, j, i, c, d) => perdreVie(E, j, d.v.perte, 'carte') },

  'douairiere-d-ambrelac': { surSoin: (E, j, i, c, d) => renforcer(E, j, i, d.v.bonus, 0) },
  'douairiere-d-ambrelac:A': { surSoin: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },

  'portrait-de-l-aieule': { piege(E, j, i, c, d, a) { renforcer(E, adv(j), ou(E, a) % 5, -d.v.force, 0); soigner(E, j, d.v.soin); } },
  'portrait-de-l-aieule:A': { piege(E, j, i, c, d, a) { const p = ou(E, a) % 5; blesser(E, adv(j), p, forceDe(E, adv(j), p), j, null); } },
  'portrait-de-l-aieule:B': { piege: (E, j, i, c, d, a) => soigner(E, j, forceDe(E, adv(j), ou(E, a) % 5)) },

  transfusion: { rituel(E, j, x, d) { perdreVie(E, j, d.v.perte, 'carte'); renforcer(E, x.j, x.e, d.v.bf, d.v.bv); } },
  'transfusion:A': { rituel(E, j, x, d) { perdreVie(E, j, d.v.perte, 'carte'); renforcer(E, x.j, x.e, d.v.bf, d.v.bv); const o = creature(E, x.j, x.e); if (o) o.so = 1; } },
  'transfusion:B': { rituel(E, j, x, d) { blesser(E, x.j, x.e, d.v.degats, j, null); soigner(E, j, d.v.soin); } },

  'neuvieme-heritier': { surPerte: (E, j, i, c, d) => renforcer(E, j, i, d.v.bf, d.v.bv) },
  'neuvieme-heritier:B': { debut(E, j, i, c, d) { perdreVie(E, j, d.v.perte, 'rente'); renforcer(E, j, i, d.v.bf, d.v.bv); } },

  'carrosse-noir': { cout: (E, j, d) => Math.floor(Math.max(0, E.j[j].vieMax - E.j[j].vie) / d.v.tranche), compteur: (E, j, d) => Math.floor(Math.max(0, E.j[j].vieMax - E.j[j].vie) / d.v.tranche) },

  'festin-de-minuit': {
    rituel(E, j, x, d) {
      let n = blesser(E, x.j, x.e, d.v.degats, j, null) > 0 ? 1 : 0;
      voisines(E, x.j, x.e, (k) => { if (blesser(E, x.j, k, d.v.degats, j, null) > 0) n++; });
      soigner(E, j, n * d.v.soin);
    },
  },

  'comte-orsival:B': { arrivee: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },

  'matriarche-vesperine': { arrivee(E, j, i, c, d) { const n = exsangue(E, j) ? d.v.affame : d.v.vol; soigner(E, j, blesserHeros(E, adv(j), n, j, null)); } },
  'matriarche-vesperine:B': { arrivee(E, j, i, c, d) { const x = exsangue(E, j); soigner(E, j, blesserHeros(E, adv(j), d.v.vol, j, null)); if (x) detruire(E, adv(j), i); } },

  // ═══════════════════ BÛCHER ═══════════════════
  'novice-a-la-torche': { trepas: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },
  'novice-a-la-torche:B': { trepas: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, null) },

  'porte-brandon': { arrivee: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },
  'porte-brandon:B': {},

  'crieur-de-cendres': { arrivee: (E, j, i, c, d) => voisines(E, j, i, (k) => renforcer(E, j, k, d.v.bonus, 0, true)) },
  'crieur-de-cendres:A': { arrivee: (E, j, i) => zelotesAutour(E, j, i) },
  'crieur-de-cendres:B': { arrivee: (E, j, i, c, d) => voisines(E, j, i, (k) => renforcer(E, j, k, d.v.bonus, d.v.bonus)) },

  'tison-vif': { rituel(E, j, x, d) { if (x.e < 0) blesserHeros(E, x.j, d.v.heros, j, null); else blesser(E, x.j, x.e, d.v.degats, j, null); } },

  'derniere-ferveur': {
    rituel(E, j, x, d) {
      sacrifier(E, j, x.e); regler(E);
      const o = E.j[adv(j)].table[x.e];
      if (o === null || o.t === 'x') blesserHeros(E, adv(j), d.v.degats, j, null, x.e);
      else blesser(E, adv(j), x.e, d.v.degats, j, null);
    },
  },
  'derniere-ferveur:A': { rituel(E, j, x, d) { sacrifier(E, j, x.e); regler(E); piocher(E, j, d.v.cartes); } },
  'derniere-ferveur:B': { rituel(E, j, x, d) { sacrifier(E, j, x.e); regler(E); chacune(E, j, (k) => grandir(E, j, k, d.v.bonus)); } },

  fourniere: { surMort(E, j, i, c, d, m) { if (m.j === j) blesserHeros(E, adv(j), d.v.degats, j, null); } },
  'fourniere:A': { surMort(E, j, i, c, d, m) { if (m.j === j) renforcer(E, j, i, d.v.bonus, 0); } },
  'fourniere:B': { surMort(E, j, i, c, d, m) { if (m.j === j) blesser(E, adv(j), i, d.v.degats, j, c); } },

  'cheval-calcine': { trepas: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, null) },
  'cheval-calcine:A': {},
  'cheval-calcine:B': { trepas: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },

  'fagots-pieges': {
    piege(E, j, i, c, d, a) {
      const p = ou(E, a) % 5;
      blesser(E, adv(j), p, d.v.degats, j, null);
      if (d.v.voisines) voisines(E, adv(j), p, (k) => blesser(E, adv(j), k, d.v.voisines, j, null));
      if (d.v.heros) blesserHeros(E, adv(j), d.v.heros, j, null);
    },
  },

  'ciel-de-braises': { rituel(E, j, x, d) { chacune(E, adv(j), (k) => blesser(E, adv(j), k, d.v.degats, j, null)); if (d.v.heros) blesserHeros(E, adv(j), d.v.heros, j, null); } },
  'ciel-de-braises:B': { rituel(E, j, x, d) { for (const k of [0, 1]) chacune(E, k, (i) => blesser(E, k, i, d.v.degats, j, null)); } },

  'martyre-ardente:B': { trepas: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },

  'geant-d-osier': {
    arrivee(E, j, i, c, d) {
      let n = 0;
      voisines(E, j, i, (k) => { if (sacrifier(E, j, k) !== null) n++; });
      if (n === 0) return;
      regler(E);
      const p = ou(E, c);
      if (p >= 0) grandir(E, j, p % 5, n * d.v.bonus);
      if (d.v.degats) blesserHeros(E, adv(j), n * d.v.degats, j, null);
    },
  },
  'geant-d-osier:B': { trepas(E, j, i) { remplacer(E, j, i, 'zelote', 0); for (const s of voisins) if (vide(E, j, i + s)) surgir(E, j, i + s, 'zelote'); } },

  'nuit-des-flammes': { rituel(E, j, x, d) { const n = toutRetirer(E, j, 2); if (n) blesserHeros(E, adv(j), n * d.v.degats, j, null); } },
  'nuit-des-flammes:A': { rituel(E, j, x, d) { const n = toutRetirer(E, j, 2); if (n) chacune(E, adv(j), (k) => blesser(E, adv(j), k, n * d.v.degats, j, null)); } },
  'nuit-des-flammes:B': { rituel(E, j, x, d) { const n = toutRetirer(E, j, 1); if (n) blesserHeros(E, adv(j), n * d.v.degats, j, null); } },

  'isaure-la-consumee': { surMort: (E, j, i, c, d) => blesserHeros(E, adv(j), d.v.degats, j, null) },
  'isaure-la-consumee:A': { surMort: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus) },
  'isaure-la-consumee:B': { pouvoir: { classe: 'bucher' } },

  'theodule-cendremain': {
    arrivee(E, j, i, c, d) {
      E.j[j].assautBonus++;
      if (J) J.push({ t: 'assautBonus', j });
      if (d.v.bonus) chacune(E, j, (k) => { if (k !== i) renforcer(E, j, k, d.v.bonus, 0, true); });
    },
  },

  // ═══════════════════ NEUTRES ═══════════════════
  'corneille-des-remparts': { arrivee: (E, j, i) => demasquer(E, adv(j), i, 'effet') },
  'corneille-des-remparts:A': { arrivee(E, j, i, c, d) { demasquer(E, adv(j), i, 'effet'); if (vivante(c)) blesser(E, adv(j), i, d.v.degats, j, c); } },
  'corneille-des-remparts:B': { arrivee(E, j, i, c, d) { if (demasquer(E, adv(j), i, 'effet')) piocher(E, j, d.v.cartes); } },

  'mendiante-du-parvis': { trepas: (E, j, i, c, d) => soigner(E, j, d.v.soin) },
  'mendiante-du-parvis:A': { arrivee: (E, j, i, c, d) => soigner(E, j, d.v.soin) },
  'mendiante-du-parvis:B': { trepas: (E, j, i, c, d) => gagnerBourses(E, j, d.v.bourses) },

  'glaneuse-de-dents': { arrivee(E, j, i, c, d) { if (prendreCadavre(E, j, i, false)) renforcer(E, j, i, d.v.bf, d.v.bv); } },
  'glaneuse-de-dents:A': { arrivee(E, j, i, c, d) { if (prendreCadavre(E, j, i, true)) renforcer(E, j, i, d.v.bf, d.v.bv); } },
  'glaneuse-de-dents:B': { arrivee(E, j, i, c, d) { if (prendreCadavre(E, j, i, false)) gagnerBourses(E, j, d.v.bourses); } },

  'lavandiere-de-nuit': { arrivee: (E, j, i, c, d) => voisines(E, j, i, (k) => { guerir(E, j, k); soignerCreature(E, j, k, d.v.soin); }) },
  'lavandiere-de-nuit:A': { arrivee: (E, j, i, c, d) => voisines(E, j, i, (k) => { guerir(E, j, k); renforcer(E, j, k, 0, d.v.bonus); }) },
  'lavandiere-de-nuit:B': { arrivee(E, j, i, c, d) { voisines(E, j, i, (k) => guerir(E, j, k)); soigner(E, j, d.v.soin); } },

  'batelier-des-douves': { arrivee(E, j, i, c, d) { E.j[j].glisseBonus += d.v.glisse; } },
  'batelier-des-douves:A': { surGlisse(E, j, i, c, d, o) { if (o === c) grandir(E, j, i, d.v.bonus); } },
  'batelier-des-douves:B': { arrivee(E, j, i) { if (creature(E, j, i - 1) !== null && creature(E, j, i + 1) !== null) echanger(E, j, i - 1, i + 1); } },

  'colporteuse-boiteuse': { arrivee: (E, j, i, c, d) => piocher(E, j, d.v.cartes) },

  equarrisseuse: { arrivee: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },
  'equarrisseuse:A': { embuscade: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, c) },
  'equarrisseuse:B': { aTue(E, j, pos, c, d) { if (pos >= 0 && vivante(c)) grandir(E, j, pos % 5, d.v.bonus); } },

  'chaux-vive': { rituel(E, j, x, d) { toutRetirer(E, j, 2); piocher(E, j, d.v.cartes); } },
  'chaux-vive:A': { rituel(E, j, x, d) { retirerCadavre(E, j, x.j, x.e); piocher(E, j, d.v.cartes); } },
  'chaux-vive:B': { rituel(E, j, x, d) { soigner(E, j, d.v.soin * toutRetirer(E, j, 2)); } },

  bousculade: { rituel(E, j, x, d) { deplacer(E, x.j, x.e, x.v); blesser(E, x.j, x.v, d.v.degats, j, null); } },
  'bousculade:B': { rituel(E, j, x, d) { deplacer(E, x.j, x.e, x.v); grandir(E, x.j, x.v, d.v.bonus); } },

  'semis-de-fer': {
    piege(E, j, i, c, d, a) {
      const p = ou(E, a) % 5;
      blesser(E, adv(j), p, d.v.degats, j, null);
      if (d.v.voisines) voisines(E, adv(j), p, (k) => blesser(E, adv(j), k, d.v.voisines, j, null));
      if (d.v.cartes) piocher(E, j, d.v.cartes);
    },
  },

  'barbier-ambulant': { saignee: { rabais: true } },
  'barbier-ambulant:A': { surSaignee: (E, j, i, c, d) => grandir(E, j, i, d.v.bonus) },
  'barbier-ambulant:B': { saignee: { fois: true } },

  'allumeur-de-falots': {
    arrivee(E) {
      if (!E.regles.brume) return;
      if (E.brume.d === 0) avancerBrume(E); // retenue par un demi-tour : la pousser la libère d'abord
      avancerBrume(E);
      if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: E.brume.levee });
      demasquerDecouvertes(E);
    },
  },
  'allumeur-de-falots:A': { arrivee(E) { retournerBrume(E); if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: E.brume.levee }); } },
  'allumeur-de-falots:B': { arrivee(E, j) { for (let k = 0; k < 5; k++) demasquer(E, adv(j), k, 'effet'); } },

  'vieille-nourrice': { fin: (E, j, i, c, d) => grandir(E, j, i - 1, d.v.bonus) },
  'vieille-nourrice:A': { fin(E, j, i, c, d) { voisines(E, j, i, (k) => renforcer(E, j, k, 0, d.v.bonus)); soigner(E, j, d.v.soin); } },
  'vieille-nourrice:B': { arrivee: (E, j, i, c, d) => grandir(E, j, i - 1, d.v.bonus) },

  'geolier-aux-cent-clefs': { arrivee: (E, j, i) => entraver(E, adv(j), i) },
  'geolier-aux-cent-clefs:A': { arrivee: (E, j, i, c, d) => renforcer(E, adv(j), i, -d.v.force, 0) },
  'geolier-aux-cent-clefs:B': { arrivee(E, j, i) { if (entraver(E, adv(j), i)) voisines(E, adv(j), i, (k) => entraver(E, adv(j), k)); } },

  'sonneuse-de-tocsin': { arrivee: (E, j, i, c, d) => chacune(E, j, (k) => { if (k !== i) grandir(E, j, k, d.v.bonus); }) },
  'sonneuse-de-tocsin:A': { arrivee: (E, j, i, c, d) => chacune(E, j, (k) => { if (k !== i) renforcer(E, j, k, d.v.bonus, 0, true); }) },
  'sonneuse-de-tocsin:B': { arrivee: (E, j, i, c, d) => chacune(E, j, (k) => { if (k !== i) renforcer(E, j, k, 0, d.v.bonus); }) },

  'ours-de-foire': { blesse: (E, j, i, c, d) => renforcer(E, j, i, d.v.bonus, 0) },

  'repas-de-deuil': { rituel(E, j, x, d) { soigner(E, j, Math.min(d.v.max, d.v.soin * (compterCadavres(E, 0) + compterCadavres(E, 1)))); if (d.v.cartes) piocher(E, j, d.v.cartes); } },
  'repas-de-deuil:B': { rituel(E, j, x, d) { chacune(E, j, (k) => { guerir(E, j, k); soignerCreature(E, j, k, d.v.soin); }); } },

  'leurre-de-paille': { piege: (E, j, i, c, d) => piocher(E, j, d.v.cartes) },
  'leurre-de-paille:A': { piege: (E, j, i, c, d, a) => entraver(E, adv(j), ou(E, a) % 5) },
  'leurre-de-paille:B': { piege: (E, j, i, c, d) => soigner(E, j, d.v.soin) },

  'nuit-sans-lune': {
    rituel(E, j, x, d) {
      E.brume.levee = 0; E.brume.nuit = Math.max(E.brume.nuit, d.v.manches);
      if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: E.brume.nuit, levee: 0 });
      if (d.v.cartes) piocher(E, j, d.v.cartes);
    },
  },
  'nuit-sans-lune:B': {
    rituel(E, j, x, d) {
      E.brume.nuit = 0; E.brume.levee = d.v.manches;
      if (J) J.push({ t: 'brume', p: E.brume.p, d: E.brume.d, nuit: 0, levee: E.brume.levee });
      for (const k of [E.lanterne, 1 - E.lanterne]) for (let i = 0; i < 5; i++) demasquer(E, k, i, 'effet');
    },
  },

  'modeleuse-de-visages': { arrivee: (E, j, i) => voisines(E, j, i, (k) => masquer(E, j, k)) },
  'modeleuse-de-visages:A': { arrivee: (E, j, i, c, d) => voisines(E, j, i, (k) => { grandir(E, j, k, d.v.bonus); masquer(E, j, k); }) },
  'modeleuse-de-visages:B': { arrivee(E, j, i, c, d) { demasquer(E, adv(j), i, 'effet'); if (vivante(c)) renforcer(E, adv(j), i, -d.v.force, 0); } },

  'chevaliere-sans-blason:B': { arrivee(E, j, i, c, d) { E.j[j].glisseBonus += d.v.glisse; } },

  'l-emmure:A': { fin: (E, j, i, c, d) => soignerCreature(E, j, i, d.v.soin) },
  'l-emmure:B': { trepas: (E, j, i, c, d) => blesser(E, adv(j), i, d.v.degats, j, null) },

  'coup-de-faux': { rituel(E, j, x, d) { for (const k of [0, 1]) chacune(E, k, (i) => blesser(E, k, i, d.v.degats, j, null)); } },
  'coup-de-faux:A': { rituel(E, j, x, d) { for (const k of [0, 1]) for (let i = 0; i < 5; i++) if (creature(E, k, i) !== null && forceDe(E, k, i) >= d.v.seuil) detruire(E, k, i); } },

  'hilaire-sept-vies': { revient: true, trepas: (E, j, i, c, d) => { if (!c.jt) reprendre(E, j, { ...c, hf: c.hf + d.v.bonus, hv: c.hv + d.v.bonus }, d.v.surcout); } },

  'ondine-derniere-lanterniere': { arrivee(E, j) { if (E.lanterne === j) { E.gardeLanterne = 1; if (J) J.push({ t: 'gardeLanterne', j }); } } },
  'ondine-derniere-lanterniere:B': { aura: (E, j, i, c, d) => (E.lanterne === j ? d.v.bonus : 0) },

  'vieille-gueule': { arrivee: (E, j, i) => detruire(E, adv(j), i, true) },
  'vieille-gueule:A': {
    arrivee(E, j, i) {
      const o = creature(E, adv(j), i);
      if (o === null) return;
      const f = forceDe(E, adv(j), i), v = Math.max(0, o.vie);
      detruire(E, adv(j), i, true);
      renforcer(E, j, i, f, v);
    },
  },
  'vieille-gueule:B': { arrivee(E, j, i, c, d) { const o = creature(E, adv(j), i); if (o !== null && o.vie <= d.v.seuil) detruire(E, adv(j), i, true); } },

  // ═══════════════════ JETONS ═══════════════════
  rat: { trepas: (E, j, i, c, d) => infecterEnFace(E, j, i, d.v.peste) },
  bourse: { rituel(E, j, x, d) { E.j[j].mana += d.v.mana; if (J) J.push({ t: 'manaPlus', j, nb: d.v.mana, mana: E.j[j].mana }); } },
};

// ————— Gestes composés —————
function grandir(E, j, i, n) { renforcer(E, j, i, n, n); }

function deplacerPeste(E, j, i) {
  if (creature(E, adv(j), i) === null) return;
  let n = 0;
  chacune(E, j, (k) => { n += guerir(E, j, k); });
  infecter(E, adv(j), i, n);
}
/** Le jeton prend la place de la morte : son cadavre disparaît (il n'est pas enterré). */
function remplacer(E, j, i, id, bonus) {
  const x = cadavre(E, j, i);
  if (x !== null) { E.j[j].table[i] = null; if (!x.jt) E.j[x.p].hors++; }
  if (E.j[j].table[i] === null) surgir(E, j, i, id, bonus, bonus);
}
function toutEnterrer(E, j, partout) {
  let n = 0;
  for (let k = 0; k < 5; k++) if (enterrer(E, j, k)) n++;
  if (partout) for (let k = 0; k < 5; k++) if (enterrer(E, adv(j), k, j)) n++;
  return n;
}
function toutRetirer(E, j, camps) {
  let n = 0;
  for (let k = 0; k < 5; k++) if (retirerCadavre(E, j, j, k) !== null) n++;
  if (camps === 2) for (let k = 0; k < 5; k++) if (retirerCadavre(E, j, adv(j), k) !== null) n++;
  return n;
}
/** La carte d'une pièce sortie de table revient dans la main de j (qui en devient le maître). */
function reprendre(E, j, k, surcout) {
  const maitre = E.j[k.p];
  // retirerCadavre l'avait comptée comme sortie ; Hilaire (« revient ») ne l'a pas été.
  if (k.t === 'x') maitre.hors--;
  if (k.p !== j) { maitre.total--; E.j[j].total++; }
  if (J) J.push({ t: 'retourne', j, i: -1, vers: j, n: k.n, id: k.id, jeton: 0 });
  mettreEnMain(E, j, { id: k.id, alt: k.alt, c: k.c, n: k.n, fin: k.fin, p: j, jt: 0, dc: k.dc + surcout, bf: k.hf, bv: k.hv });
}
/** Devient une copie neuve de o, en gardant son numéro et son maître. */
function copier(E, j, i, c, o) {
  const d = DEFS[o.c];
  c.id = o.id; c.alt = o.alt; c.c = o.c; c.fin = o.fin;
  c.vm = d.vie; c.vie = d.vie; c.bf = 0; c.hf = 0; c.hv = 0; c.dc = 0;
  if (J) J.push({ t: 'copie', j, i, n: c.n, id: c.id, alt: c.alt, fin: c.fin, force: d.force, vie: d.vie });
}

// ————— Accrochage aux définitions —————
export function attacherEffets() {
  for (const cle in DEFS) {
    const d = DEFS[cle];
    d.e = EFFETS[cle] || EFFETS[d.id] || VIDE;
  }
}
attacherEffets();
export { grandir, voisines, chacune, voisinLibre, compterCadavres, toutRetirer, remplacer };
