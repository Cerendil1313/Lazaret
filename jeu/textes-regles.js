// LAZARET — les phrases de l'écran Règles et du lexique, sans rien d'affiché : jeu/essais/nombres.test.mjs les relit.
// Tout nombre qui peut changer à l'équilibrage est lu dans les données, jamais écrit ici.
import { JETONS } from '../moteur/cartes.js';
import { REGLES as R } from '../moteur/moteur.js';

const MOTS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'], lettres = n => MOTS[n] || String(n), S = JETONS.squelette, B = JETONS.bourse;

/** les mots de la table : [icône, nom, texte] */
export const AUTRES = [
  ['cadavre', 'Cadavre', "Ce que laisse une créature morte. Les deux joueurs peuvent s'en servir."],
  ['enterrer', 'Enterrer', 'Poser ou glisser une carte sur un de tes cadavres : il disparaît.'],
  ['relever', 'Relever', `Le cadavre disparaît, un Squelette ${S.force}/${S.vie} se dresse dans sa colonne, de ton côté.`],
  ['ranimer', 'Ranimer', "La créature morte revient dans sa colonne, de ton côté, avec les vies que dit la carte. Son Arrivée ne se reproduit pas."],
  ['masquee', 'Masquée', "Posée dans la Brume : l'adversaire ne voit que son coût, et rien ne la touche sauf un Assaut."],
  ['entrave', 'Entravée', 'Ne peut ni attaquer ni glisser.'],
  ['piege', 'Piège', 'Absorbe le coup de la première attaquante, puis se déclenche.'],
  ['rituel', 'Rituel', 'Effet immédiat, puis la carte disparaît.'],
  ['bourse', 'Bourse', `Carte gratuite, qui se garde en main : +${B.v.mana} mana cette manche. La jouer ne prend pas ton action.`],
];

/** les chapitres de l'écran Règles : [icône, titre, texte] */
export const CHAPITRES = [
  ['duel', 'Le but', `Fais tomber à 0 les ${R.vie} vies du héros adverse. Vous jouez une action chacun, à tour de rôle.`],
  ['main', 'Ta main', `Tu commences avec ${R.mainDepart} cartes. Avant la première manche, rends celles que tu veux : tu en reçois autant d'autres, une seule fois. Au-delà de ${R.mainMax} cartes en main, ce que tu pioches va sous ton deck.`],
  ['manche', 'Une manche', `Au début, ton mana remonte (${R.manaDepart} à la première manche, puis 1 de plus à chaque fois, ${R.manaMax} au plus) et tu regardes ${R.piocheVue} cartes de ton deck : tu en gardes une, l'autre va dessous. La manche s'achève quand vous passez tous les deux à la suite.`],
  ['pouvoir', 'Tes actions', "Jouer une carte. Glisser une carte, une fois par manche. Te servir de ton pouvoir, une fois par manche. Lancer l'Assaut si tu tiens la Lanterne. Passer : si l'autre agit ensuite, tu peux rejouer."],
  ['glisser', 'Poser et glisser', "Tes créatures et tes pièges se posent sur tes cinq places. Posée sur un cadavre, la carte l'enterre. Posée sur une de tes cartes, elle prend sa place : l'ancienne quitte la table sans mourir, donc sans Trépas ni cadavre. Glisser est gratuit et mène à une place voisine libre. Une créature entravée ne glisse pas, un piège que l'adversaire voit non plus."],
  ['assaut', "La Lanterne et l'Assaut", "La Lanterne change de camp à chaque manche. Qui la tient joue en premier et peut lancer l'Assaut, une fois. Chaque attaquante frappe ce qui lui fait face, colonne après colonne, de gauche à droite. En face d'une place vide, elle frappe le héros."],
  ['cadavre', 'Les morts restent', "Une créature morte laisse un cadavre. Il n'appartient à personne : ton pouvoir peut le consommer, le sien aussi. Avant de tuer, demande-toi qui agira ensuite."],
  ['brume', 'La Brume', `Elle couvre ${lettres(R.brumeLargeur)} colonnes et avance d'une par manche ; son trajet est toujours affiché. Une carte que tu y poses est masquée : l'adversaire voit son coût, rien d'autre. Elle se démasque quand elle attaque, quand on l'attaque, ou quand la Brume la quitte.`],
  ['saignee', 'La saignée', `Une fois par manche, joue une carte alors qu'il te manque ${R.saigneeMax === 2 ? '1 ou 2' : '1 à ' + R.saigneeMax} mana. Chaque mana manquant coûte ${R.saigneeCout} vies.`],
  ['deck', 'Ton deck', `${R.deck} cartes de ton ordre ou des Errants. Deux exemplaires au plus d'une carte, un seul d'une légendaire, trois légendaires au plus, six cartes altérées au plus.`],
  ['aube', 'La fin', `À partir de la manche ${R.brumeFerme} (plus tard dans l'histoire et dans la Descente), la Brume se referme : les deux héros perdent 1 vie, puis 2, puis 3, jusqu'à ce que le plus faible tombe. Un deck vide fait perdre des vies de la même façon.`],
];
