// LAZARET — ce qu'une partie raconte. Rejoue la configuration et les actions, et compte ce dont les quêtes, les succès et la maîtrise ont besoin.
// Les compteurs portent les noms de design/progression.json.
import { creerPartie, jouer } from '../moteur/moteur.js';
import { DEFS } from '../moteur/cartes.js';
import '../moteur/campagne.js';
import '../moteur/descente.js';

export function compter(config, actions, moi = 0) {
  const E = creerPartie(config), lui = 1 - moi, C = {}, jouees = new Set(), plus = (k, n = 1) => { C[k] = (C[k] || 0) + n; }; let intact = true;
  for (const a of actions) {
    if (a.t === 'glisser' && a.j === moi) plus('glissements');
    for (const e of jouer(E, a)) switch (e.t) {
      case 'retire': if (e.par === moi) plus('cadavresRetires'); break;
      case 'enterre': if (e.j === moi) plus('cadavresEnterres'); break;
      case 'pouvoir': if (e.j === moi) plus('pouvoirs'); break;
      case 'demasque': if (e.j === moi) plus('demasquees'); break;
      case 'piege': if (e.j === moi) plus('pieges'); break;
      case 'perteVie': if (e.j === moi && e.cause === 'saignee') plus('saignees'); break;
      case 'assaut': if (e.j === moi) plus('assauts'); break;
      case 'degatsHeros': if (e.j === lui) plus('degatsHeros', e.nb); else intact = false; break;
      case 'mort': if (e.j === lui) plus('tuees'); break;
      case 'peste': if (e.j === lui) plus('peste', e.nb); break;
      case 'prime': if (e.par === moi) plus('contrats'); break;
      case 'surgit': if (e.j === moi && DEFS[e.id]?.id === 'squelette') plus('releves'); break;
      case 'ranime': if (e.j === moi) plus('releves'); break;
      case 'soinHeros': if (e.j === moi) plus('soins', e.nb); break;
      case 'sacrifie': if (e.j === moi) plus('sacrifices'); break;
      case 'joue': if (e.j === moi) { jouees.add(e.id); if (e.alt) plus('altereesJouees'); if (e.fin) plus('finitionsJouees'); } break;
    }
  }
  const g = E.fin ? E.fin.gagnant : null;
  return { compteurs: C, jouees: [...jouees], manche: E.manche, vie: E.j[moi].vie, intact, resultat: g === moi ? 'victoire' : g === lui ? 'defaite' : 'nul', abandon: E.fin?.raison === 'abandon' && g === lui, etat: E };
}
