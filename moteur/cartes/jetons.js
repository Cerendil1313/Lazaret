// LAZARET — jetons : cartes créées en cours de partie, jamais dans un deck.
export default [
  {
    id: 'squelette', nom: 'Squelette', type: 'creature', rarete: 'jeton', classe: 'fossoyeurs',
    cout: 1, force: 2, vie: 2, sansCadavre: true, v: {},
    texte: 'Ne laisse pas de cadavre.',
    ambiance: 'Il ne doit plus rien à personne.',
  },
  {
    id: 'rat', nom: 'Rat', type: 'creature', rarete: 'jeton', classe: 'medecins',
    cout: 1, force: 1, vie: 1, v: { peste: 1 },
    texte: "Trépas : la créature d'en face gagne Peste {peste}.",
    ambiance: 'Où il y en a un.',
  },
  {
    id: 'zelote', nom: 'Zélote', type: 'creature', rarete: 'jeton', classe: 'bucher',
    cout: 1, force: 1, vie: 1, v: {},
    texte: '',
    ambiance: 'Il est venu pour la chaleur.',
  },
  {
    id: 'bourse', nom: 'Bourse', type: 'rituel', rarete: 'jeton', classe: 'pegre',
    cout: 0, v: { mana: 1 },
    texte: '+{mana} mana cette manche.',
    ambiance: "Encore tiède d'une autre poche.",
  },
  {
    id: 'cadavre-anonyme', nom: 'Mort sans nom', type: 'creature', rarete: 'jeton', classe: 'neutre',
    cout: 1, force: 2, vie: 1, sansCadavre: true, v: {},
    texte: 'Ne laisse pas de cadavre.',
    ambiance: "Personne n'est venu le reconnaître.",
  },
];
