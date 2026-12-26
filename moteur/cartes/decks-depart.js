// LAZARET — les 5 decks de départ : jouables tout de suite, sans altération, une légendaire au plus.
// Format court : 'identifiant' ou 'identifiant x2'.
export default {
  medecins: {
    nom: 'Première tournée', style: 'contagion',
    conseil: "Infecte la créature du milieu : quand elle meurt, ses voisines tombent malades.",
    liste: `rat-porteur x2, coup-de-lancette x2, mendiante-du-parvis x1, eleve-anatomiste x2, fievre-des-marais x2, nuit-de-crise x1,
      lavandiere-de-nuit x2, semis-de-fer x1, porteuse-saine x1, garde-de-la-herse x2, colporteuse-boiteuse x2, paillasse-souillee x1,
      batelier-des-douves x1, corneille-des-remparts x1, chirurgienne-des-fosses x2, veteran-rouille x2, verrat-aux-yeux-blancs x1, equarrisseuse x2, miasme-rampant x1, malvine-orcade x1`,
  },
  pegre: {
    nom: 'Rue sans réverbère', style: 'embuscade',
    conseil: "Pose dans la Brume : l'adversaire hésite, et tes Embuscades frappent quand il vient.",
    liste: `vide-gousset x2, tete-mise-a-prix x2, machoire-de-fer x2, guetteuse-des-toits x2, dogue-du-guet x2, recel x1,
      surineur-de-l-impasse x2, batelier-des-douves x1, passeur-de-minuit x1, garde-de-la-herse x2, colporteuse-boiteuse x2,
      tueuse-de-confiance x2, homme-sans-ombre x1, verrat-aux-yeux-blancs x2, veteran-rouille x2, equarrisseuse x2, solde-de-tout-compte x1, dame-sorgue x1`,
  },
  fossoyeurs: {
    nom: 'Terre fraîche', style: 'maree',
    conseil: "Chaque mort est une recrue : relève un cadavre par manche, et remplis la table.",
    liste: `chien-deterreur x2, mendiante-du-parvis x2, vieux-terrassier x2, dogue-du-guet x1, exhumation x2, marcheur-d-ossuaire x2,
      pleureuse-a-gages x2, garde-de-la-herse x2, colporteuse-boiteuse x2, batelier-des-douves x2, lavandiere-de-nuit x2,
      veteran-rouille x2, verrat-aux-yeux-blancs x1, equarrisseuse x2, corbillard x1, embaumeuse-aveugle x1, colosse-du-charnier x1, mere-linceul x1`,
  },
  lignee: {
    nom: 'Premier sang', style: 'exsangue',
    conseil: "Dépense ta vie tôt pour prendre la table, puis bois pour revenir.",
    liste: `page-au-teint-de-cire x2, echansonne x1, dogue-du-guet x2, barbier-ambulant x1, levrier-de-la-cour x1, dime-de-sang x2, premiere-morsure x2,
      transfusion x1, portrait-de-l-aieule x1, duelliste-au-gant-noir x2, garde-de-la-herse x2, batelier-des-douves x1, colporteuse-boiteuse x2,
      douairiere-d-ambrelac x2, verrat-aux-yeux-blancs x2, neuvieme-heritier x1, equarrisseuse x2, ours-de-foire x1, carrosse-noir x1, matriarche-vesperine x1`,
  },
  bucher: {
    nom: 'Première étincelle', style: 'zele',
    conseil: "Attaque les colonnes vides, puis brûle ce qui est tombé pour finir le travail.",
    liste: `novice-a-la-torche x2, mendiante-du-parvis x1, porte-brandon x2, dogue-du-guet x2, tison-vif x2, derniere-ferveur x2, crieur-de-cendres x1,
      fourniere x1, colporteuse-boiteuse x2, batelier-des-douves x2, garde-de-la-herse x2, fagots-pieges x1, cheval-calcine x2, verrat-aux-yeux-blancs x2, veteran-rouille x1,
      equarrisseuse x2, sonneuse-de-tocsin x1, nuit-des-flammes x1, isaure-la-consumee x1`,
  },
};
