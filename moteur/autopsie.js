// LAZARET — l'Autopsie. Rejoue un match et retrouve les coups du joueur qui ont le plus coûté, avec un meilleur coup possible.
//   autopsie({ config, actions, moi, nb = 3 }) → { coups: [{ rang, manche, joue, mieux, phraseJoue, phraseMieux, pourquoi, perte, gagnant }], decisions, justesse }
//     perte : chances de gagner perdues, en % ; rang : indice de l'action dans la liste ; l'état à montrer est rejouer(config, actions.slice(0, rang))
// Trois juges, du plus rapide au plus sûr ; un coup n'est retenu que si les trois le condamnent.
//   1. L'Adepte relit tous les coups avec ce que le joueur VOYAIT, et désigne les suspects.
//   2. L'Expert reprend chaque suspect, toujours sans voir les cartes cachées : s'il aurait joué comme le joueur, le coup est lavé. C'est lui qui dit le meilleur coup.
//   3. Le match réel : les deux coups sont joués jusqu'à la fin de la manche suivante par deux robots, et l'on compare les chances de gagner.
import { creerPartie, jouer, joueursAttendus, cloner, couverte } from './moteur.js';
import { classerActions, choisir, evaluer, chances } from './robots.js';
import { forceDe } from './noyau.js';
import { definition, CLASSES } from './cartes.js';
import './campagne.js';
import './descente.js';

const SILENCE = { muet: true, sur: true }, HORIZON = 26, SEUIL = 0.05;   // en chances de gagner, de 0 à 1
const pluriel = (n, mot) => (n === 1 ? 'une ' + mot : n + ' ' + mot + 's');   // vie, carte, créature : tous féminins
const nomDe = (k) => (k ? (k.id === '?' ? 'une carte masquée' : definition(k.id, k.alt).court || definition(k.id, k.alt).nom.split(',')[0]) : 'rien');
const enTable = (E, j, e) => (e >= 0 && e < 5 ? E.j[j].table[e] : null);
const liste = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]);

/** le même coup dans une liste où les cartes jumelles sont confondues */
function retrouver(E, j, a, l) {
  const cle = (x) => { const k = x.n !== undefined ? E.j[j].main.find((m) => m.n === x.n) : null; return JSON.stringify([x.t, k ? k.c + '|' + k.dc + '|' + k.bf : null, x.e ?? null, x.v ?? null, x.x ?? null, x.t === 'assaut' ? x.q.slice().sort() : null]); }, c = cle(a);
  return l.find((x) => cle(x.a) === c) || null;
}
/** « poser Dogue du guet en colonne 3 » ; passe : « Tu as posé… » */
export function direAction(E, a, passe = false) {
  const j = a.j, v = (infinitif, participe) => (passe ? 'Tu as ' + participe : infinitif), k = a.n !== undefined ? E.j[j].main.find((m) => m.n === a.n) : null;
  const cible = (x) => { if (!x) return ''; if (x.e === -1) return ' sur le héros adverse'; const c = enTable(E, x.j, x.e); return c ? ` sur ${c.t === 'x' ? 'le cadavre de ' : ''}${nomDe(c)}, colonne ${x.e + 1}` : ` en colonne ${x.e + 1}`; };
  switch (a.t) {
    case 'jouer': { const d = definition(k.id, k.alt); if (d.rituel) return v('jouer ', 'joué ') + nomDe(k) + cible(a.x); return `${v('poser ', 'posé ')}${nomDe(k)} en colonne ${a.e + 1}${couverte(E, a.e) ? ', dans la Brume' : ''}${a.s ? `, en saignant ${a.s} mana` : ''}`; }
    case 'pouvoir': { const w = CLASSES[E.j[j].classe]?.pouvoir?.nom || 'ton pouvoir'; return v('utiliser ', 'utilisé ') + w + cible(a.x); }
    case 'glisser': return `${v('glisser ', 'glissé ')}${nomDe(enTable(E, j, a.e))} de la colonne ${a.e + 1} à la colonne ${a.v + 1}`;
    case 'assaut': { const nb = E.j[j].table.filter((c) => c && c.t === 'c').length, q = a.q.map((e) => e + 1); return v("lancer l'Assaut", "lancé l'Assaut") + (a.q.length === nb && nb > 1 ? ' avec toutes tes créatures' : q.length > 1 ? ` avec les colonnes ${liste(q)}` : ` avec la colonne ${q[0]}`); }
    default: return v('passer', 'passé');
  }
}
/** joue le coup, puis laisse deux robots finir la manche et la suivante */
function suite(E, a) {
  const C = cloner(E), m = E.manche + 1; jouer(C, a, SILENCE);
  for (let i = 0; i < HORIZON && C.fin === null && C.manche <= m; i++) { const j = joueursAttendus(C)[0]; if (j === undefined) break; jouer(C, choisir(C, j, { niveau: 1 }), SILENCE); }
  return C;
}
const table = (E, j) => { let nb = 0, poids = 0; E.j[j].table.forEach((c, i) => { if (c && c.t === 'c') { nb++; poids += forceDe(E, j, i) + c.vie; } }); return { nb, poids }; };
/** ce que le meilleur coup aurait changé, dit avec les deux ou trois écarts les plus nets */
function expliquer(A, B, moi) {   // A : après le coup joué ; B : après le meilleur
  const lui = 1 - moi, l = []; if (B.fin && B.fin.gagnant === moi && !(A.fin && A.fin.gagnant === moi)) return { texte: B.manche === A.manche ? 'Ce coup menait droit à la victoire.' : 'De là, la victoire était à portée.', gagnant: true };
  if (A.fin && A.fin.gagnant === lui && !(B.fin && B.fin.gagnant === lui)) return { texte: 'Il te gardait en vie.', gagnant: true };
  const eux = Math.max(0, A.j[lui].vie) - Math.max(0, B.j[lui].vie), toi = Math.max(0, B.j[moi].vie) - Math.max(0, A.j[moi].vie), tA = table(A, moi), tB = table(B, moi), oA = table(A, lui), oB = table(B, lui), main = B.j[moi].main.length - A.j[moi].main.length;
  if (eux >= 1) l.push([eux * 1.1, `le héros adverse aurait ${pluriel(eux, 'vie')} de moins`]); if (toi >= 1) l.push([toi * 1.1, `tu aurais ${pluriel(toi, 'vie')} de plus`]);
  if (tB.nb > tA.nb) l.push([(tB.nb - tA.nb) * 3, `${pluriel(tB.nb - tA.nb, 'créature')} de plus de ton côté`]); else if (tB.poids - tA.poids >= 3) l.push([(tB.poids - tA.poids) * 0.8, 'des créatures plus solides de ton côté']);
  if (oB.nb < oA.nb) l.push([(oA.nb - oB.nb) * 3, `${pluriel(oA.nb - oB.nb, 'créature')} de moins en face`]); else if (oA.poids - oB.poids >= 3) l.push([(oA.poids - oB.poids) * 0.8, 'des créatures plus faibles en face']);
  if (main >= 1) l.push([main * 2, `${pluriel(main, 'carte')} de plus en main`]);
  if (!l.length) return { texte: 'La table qui suivait était meilleure pour toi.', gagnant: false };
  const r = l.sort((x, y) => y[0] - x[0]).slice(0, 2).map((x) => x[1]).sort((x, y) => /aurai[st]/.test(y) - /aurai[st]/.test(x)); return { texte: `Une manche plus tard : ${liste(r)}.`, gagnant: false };
}

export function autopsie({ config, actions, moi = 0, nb = 3 }) {
  const E = creerPartie(config), soupcons = []; let decisions = 0, justes = 0;
  for (let rang = 0; rang < actions.length; rang++) {
    const a = actions[rang];
    if (a.j === moi && E.phase === 'actions' && E.j[moi].attente.length === 0 && E.fin === null && a.t !== 'abandonner') {
      const { l } = classerActions(E, moi), mien = retrouver(E, moi, a, l);
      if (l.length > 1 && mien) { decisions++; const perte = chances(l[0].note) - chances(mien.note); if (perte < SEUIL) justes++; else soupcons.push({ rang, perte, a, mieux: l[0].a, E: cloner(E) }); }
    }
    jouer(E, a, SILENCE);
  }
  soupcons.sort((x, y) => y.perte - x.perte);
  const coups = [];
  for (const s of soupcons.slice(0, 8)) {
    const l = classerActions(s.E, moi, { niveau: 2 }).l, mien = retrouver(s.E, moi, s.a, l); s.mieux = l[0].a; if (!mien || mien === l[0]) continue;
    s.perte = Math.max(0, chances(l[0].note) - chances(mien.note)); if (s.perte < 0.02) continue;
    const A = suite(s.E, s.a), B = suite(s.E, s.mieux), reel = chances(evaluer(B, moi)) - chances(evaluer(A, moi)); if (reel < SEUIL) continue;
    const pourquoi = expliquer(A, B, moi); coups.push({ rang: s.rang, manche: s.E.manche, joue: s.a, mieux: s.mieux, phraseJoue: direAction(s.E, s.a, true) + '.', phraseMieux: 'Mieux valait ' + direAction(s.E, s.mieux) + '.', pourquoi: pourquoi.texte, gagnant: pourquoi.gagnant, perte: Math.round(50 * (s.perte + reel)) });
  }
  // une même erreur, étalée sur deux coups voisins de la même manche, ne se dit qu'une fois
  coups.sort((x, y) => y.gagnant - x.gagnant || y.perte - x.perte); const gardes = [];
  for (const c of coups) if (gardes.length < nb && !gardes.some((g) => g.manche === c.manche && Math.abs(g.rang - c.rang) <= 3)) gardes.push(c);
  return { coups: gardes.sort((x, y) => x.rang - y.rang), decisions, justesse: decisions ? Math.round((100 * justes) / decisions) : 100 };
}
