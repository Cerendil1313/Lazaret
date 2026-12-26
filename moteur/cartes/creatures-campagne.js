// LAZARET — cartes propres à la campagne et à la Descente (jamais dans une collection).
export default [
  {
    id: 'barreau-de-herse', nom: 'Barreau de la herse', type: 'creature', cout: 1, force: 0, vie: 3, sansCadavre: true, v: {},
    texte: 'Ne peut pas attaquer. Ne laisse pas de cadavre.',
    ambiance: 'Forgé pour retenir une armée. Il retient des boulangers.',
  },
  {
    id: 'molosse-famelique', nom: 'Molosse famélique', type: 'creature', cout: 1, force: 2, vie: 1, v: { bonus: 1 },
    texte: 'Quand un autre Molosse meurt, +{bonus} force.',
    ambiance: "On a cessé de le nourrir le jour où l'on a cessé de compter.",
  },
  {
    id: 'meneuse-du-chenil', nom: 'La Meneuse', type: 'creature', cout: 6, force: 4, vie: 9, v: { bonus: 1 },
    texte: 'Début de manche : les Molosses gagnent +{bonus} force.',
    ambiance: 'Les autres mangent après elle. Ou pas.',
  },
  {
    id: 'muet-du-clocher', nom: 'Muet du clocher', type: 'creature', cout: 3, force: 2, vie: 4, mots: ['cuirasse:1'], v: { bonus: 1 },
    texte: 'Quand la Cloche sonne, +{bonus}/+{bonus}.',
    ambiance: 'La Cloche lui a pris les oreilles, puis les mots.',
  },
  {
    id: 'coffre-affame', nom: 'Coffre affamé', type: 'creature', cout: 4, force: 3, vie: 5, v: { bonus: 2 },
    texte: 'Quand le Marchand gagne un pari, +{bonus}/+{bonus}.',
    ambiance: 'Il a des dents en or. Ce ne sont pas les siennes.',
  },
  {
    id: 'valet-du-bourreau', nom: 'Valet du bourreau', type: 'creature', cout: 3, force: 3, vie: 3, v: {},
    texte: "Arrivée : pousse la créature d'en face d'une colonne vers la hache.",
    ambiance: 'Il tient les épaules. Il parle du temps.',
  },
  {
    id: 'organe-rate', nom: 'La Rate', type: 'creature', cout: 1, force: 0, vie: 4, sansCadavre: true, v: { peste: 1 },
    texte: 'Ouverte : toutes tes créatures gagnent Peste {peste}.',
    ambiance: 'Elle garde toutes ses colères.',
  },
  {
    id: 'organe-foie', nom: 'Le Foie', type: 'creature', cout: 1, force: 0, vie: 5, sansCadavre: true, v: { perte: 3 },
    texte: 'Ouvert : ton héros perd {perte:vie}.',
    ambiance: 'Il a bu pour quarante ans de malheur.',
  },
  {
    id: 'organe-estomac', nom: "L'Estomac", type: 'creature', cout: 1, force: 0, vie: 6, sansCadavre: true, v: { degats: 2 },
    texte: 'Ouvert : {degats:dégât} à chacune de tes créatures.',
    ambiance: 'On y a retrouvé une clef et deux alliances.',
  },
  {
    id: 'organe-poumons', nom: 'Les Poumons', type: 'creature', cout: 1, force: 0, vie: 6, sansCadavre: true, v: {},
    texte: 'Ouverts : la Brume couvre toute la table pendant une manche.',
    ambiance: "La Brume en sort encore à chaque souffle.",
  },
  {
    id: 'organe-coeur', nom: 'Le Cœur', type: 'creature', cout: 1, force: 0, vie: 8, sansCadavre: true, v: {},
    texte: 'Ouvert : le patient meurt enfin.',
    ambiance: "Il bat trop lentement pour quelqu'un qui dort.",
  },
  {
    id: 'rat-gonfle', nom: 'Rat gonflé', type: 'creature', cout: 3, force: 3, vie: 3, v: {},
    texte: 'Trépas : un Rat surgit ici et sur chaque place voisine vide.',
    ambiance: 'Il en contient plusieurs.',
  },
  {
    id: 'mannequin-cousu', nom: 'Mannequin cousu', type: 'creature', cout: 2, force: 2, vie: 3, sansCadavre: true, v: { soin: 2 },
    texte: 'Trépas : la Sœur la plus blessée récupère {soin:vie}. Ne laisse pas de cadavre.',
    ambiance: 'Il porte la robe de quelqu\'un qui la réclame.',
  },
  {
    id: 'temoin-muet', nom: 'Témoin muet', type: 'creature', cout: 2, force: 1, vie: 5, mots: ['garde'], v: {},
    texte: 'Ne pèse rien dans la balance.',
    ambiance: 'Il a tout vu. On y a veillé.',
  },
  {
    id: 'flamme-errante', nom: 'Flamme errante', type: 'creature', cout: 1, force: 2, vie: 1, sansCadavre: true, v: { degats: 1 },
    texte: "Trépas : inflige {degats:dégât} à la créature d'en face. Ne laisse pas de cadavre.",
    ambiance: 'Elle hésite un peu, puis choisit la porte.',
  },
  {
    id: 'cage-de-fer', nom: 'Cage de fer', type: 'creature', cout: 2, force: 0, vie: 4, sansCadavre: true, v: {},
    texte: 'Trépas : la carte enfermée te revient et ne coûte rien.',
    ambiance: 'Numéro 611. On a perdu le registre, pas la clef.',
  },
  {
    id: 'songe-de-fievre', nom: 'Songe de fièvre', type: 'creature', cout: 3, force: 3, vie: 3, sansCadavre: true, v: {},
    texte: "Embuscade : la créature d'en face est entravée jusqu'à la fin de la manche suivante. Ne laisse pas de cadavre.",
    ambiance: 'Tu connais ce visage. Il ne devrait pas te sourire.',
  },
  {
    id: 'racine-noire', nom: 'Racine noire', type: 'creature', cout: 2, force: 1, vie: 5, sansCadavre: true, mots: ['garde'], v: { soin: 2 },
    texte: 'Fin de manche : le Patient Zéro récupère {soin:vie}. Ne laisse pas de cadavre.',
    ambiance: 'Elle ne pousse pas vers la lumière.',
  },
];
