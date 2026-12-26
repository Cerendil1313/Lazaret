// LAZARET — les cinq héros et leurs pouvoirs de classe.
export default [
  {
    id: 'heros-medecins', nom: 'Maître Evrard Corvain', type: 'heros', classe: 'medecins',
    titre: 'Premier médecin du Lazaret',
    pouvoir: { id: 'dissequer', nom: 'Disséquer', cout: 1, v: { cartes: 1 }, texte: 'Retire un cadavre. Pioche {cartes:carte}.' },
    ambiance: 'Il a promis un remède au roi. Il en est à la page neuf cents.',
  },
  {
    id: 'heros-pegre', nom: 'Ombeline Tranche-Bourse', type: 'heros', classe: 'pegre',
    titre: 'Voix des ruelles basses',
    pouvoir: { id: 'detrousser', nom: 'Détrousser', cout: 0, v: { bourses: 1 }, texte: 'Retire un cadavre. Gagne {bourses:Bourse}.' },
    ambiance: 'Elle connaît le prix de chaque homme, et la poche où il le cache.',
  },
  {
    id: 'heros-fossoyeurs', nom: 'Gaspard Terrenoire', type: 'heros', classe: 'fossoyeurs',
    titre: 'Doyen des fosses',
    pouvoir: { id: 'relever', nom: 'Relever', cout: 0, v: { bonus: 0 }, texte: 'Retire un cadavre. Un Squelette 2/2 se dresse dans sa colonne, de ton côté.' },
    ambiance: "Il a commencé par creuser. Un matin, on l'a aidé d'en bas.",
  },
  {
    id: 'heros-lignee', nom: 'Élisande de Morsang', type: 'heros', classe: 'lignee',
    titre: 'Dernière régente du donjon',
    pouvoir: { id: 'boire', nom: 'Boire', cout: 1, v: { soin: 2 }, texte: 'Retire un cadavre. Ton héros récupère {soin:vie}.' },
    ambiance: 'La peste a frappé à sa porte. Elle a fait servir un verre de plus.',
  },
  {
    id: 'heros-bucher', nom: 'Sigebert Brandeval', type: 'heros', classe: 'bucher',
    titre: 'Porteur de la première Flamme',
    pouvoir: { id: 'bruler', nom: 'Brûler', cout: 2, v: { degats: 2 }, texte: 'Retire un cadavre. {degats:dégât} au héros adverse.' },
    ambiance: 'Il voulait seulement assainir une rue.',
  },
];
