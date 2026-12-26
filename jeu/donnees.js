// Fichier fabriqué par construire.mjs : ne pas le modifier à la main. Sources : design/progression.json, design/decors.json, art/.
export const IMAGES = {"allumeur-de-falots":"mp","anselme-sans-repos":"mp","barbier-ambulant":"mp","barreau-de-herse":"","batelier-des-douves":"mp","bourreau-de-la-cour":"","bourse":"","bousculade":"mp","cadavre-anonyme":"","cage-de-fer":"","carrosse-noir":"mp","chaux-vive":"mp","cheval-calcine":"mp","chevaliere-sans-blason":"mp","chien-deterreur":"mp","chirurgienne-des-fosses":"mp","ciel-de-braises":"mp","cloche-du-couvre-feu":"","coffre-affame":"","colosse-du-charnier":"mp","colporteuse-boiteuse":"mp","comte-orsival":"mp","corbillard":"mp","corneille-des-remparts":"mp","coup-de-faux":"mp","coup-de-lancette":"mp","crieur-de-cendres":"mp","dame-du-tripot":"mp","dame-sorgue":"mp","decor-accueil-paysage":"","decor-accueil-portrait":"","decor-campagne":"","decor-cercueil-ferme":"","decor-cercueil-ouvert":"","decor-collection":"","decor-defaite":"","decor-descente":"","decor-plateau-paysage":"","decor-plateau-portrait":"","decor-victoire":"","derniere-ferveur":"mp","dime-de-sang":"mp","dogue-du-guet":"mp","dos-absinthe":"","dos-ardoise":"","dos-braise":"","dos-bure":"","dos-catalogue":"","dos-ossuaire":"","dos-saison":"","dos-velours":"","douairiere-d-ambrelac":"mp","duelliste-au-gant-noir":"mp","echansonne":"mp","eleve-anatomiste":"mp","embaumeuse-aveugle":"mp","equarrisseuse":"mp","exhumation":"mp","fagots-pieges":"mp","festin-de-minuit":"mp","fievre-des-marais":"mp","flamme-errante":"","fosse-ouverte":"mp","fourniere":"mp","garde-de-la-herse":"mp","geant-d-osier":"mp","geolier-aux-cent-clefs":"mp","glaneuse-de-dents":"mp","grande-releve":"mp","greffier-des-cages":"","guetteuse-des-toits":"mp","heros-bucher":"mp","heros-fossoyeurs":"mp","heros-lignee":"mp","heros-medecins":"mp","heros-pegre":"mp","hilaire-sept-vies":"mp","homme-sans-ombre":"mp","incendie-de-l-aile-est":"","intendant-des-vivres":"","isaure-la-consumee":"mp","juge-aux-balances":"","l-assemble":"mp","l-emmure":"mp","lanterne-aube":"","lanterne-brasero":"","lanterne-crane":"","lanterne-cristal":"","lanterne-laiton":"","lanterne-sourde":"","lavandiere-de-nuit":"mp","lecon-premier-venu":"","lecon-ramasseur":"","lecon-silhouette":"","leurre-de-paille":"mp","levrier-de-la-cour":"mp","machoire-de-fer":"mp","maitre-d-amphitheatre":"mp","malvine-orcade":"mp","mannequin-cousu":"","marchand-d-heures":"","marcheur-d-ossuaire":"mp","martyre-ardente":"mp","matriarche-vesperine":"mp","mendiante-du-parvis":"mp","meneuse-du-chenil":"","mere-linceul":"mp","mere-vermine":"","meute-du-chenil":"","miasme-rampant":"mp","miroir-de-la-duchesse":"","modeleuse-de-visages":"mp","molosse-famelique":"","monsieur-personne":"mp","muet-du-clocher":"","neuvieme-heritier":"mp","novice-a-la-torche":"mp","nuit-de-crise":"mp","nuit-des-flammes":"mp","nuit-sans-lune":"mp","ondine-derniere-lanterniere":"mp","organe-coeur":"","organe-estomac":"","organe-foie":"","organe-poumons":"","organe-rate":"","ours-de-foire":"mp","page-au-teint-de-cire":"mp","paillasse-souillee":"mp","passeur-de-minuit":"mp","patient-zero":"","pleureuse-a-gages":"mp","porte-brandon":"mp","porteuse-saine":"mp","portier-de-la-herse":"","portrait-de-l-aieule":"mp","poseuse-de-sangsues":"mp","premiere-morsure":"mp","procession-muette":"mp","racine-noire":"","rangeuse-d-os":"mp","rat-gonfle":"","rat-porteur":"mp","rat":"","recel":"mp","repas-de-deuil":"mp","roi-de-rats":"mp","semis-de-fer":"mp","soeurs-sourdine":"","solde-de-tout-compte":"mp","songe-de-fievre":"","sonneuse-de-tocsin":"mp","squelette":"","surineur-de-l-impasse":"mp","table-d-operation":"","temoin-muet":"","tete-mise-a-prix":"mp","theodule-cendremain":"mp","tison-vif":"mp","ton-double":"","transfusion":"mp","trappe-de-cave":"mp","tueuse-de-confiance":"mp","valet-du-bourreau":"","verrat-aux-yeux-blancs":"mp","veteran-rouille":"mp","vide-gousset":"mp","vieille-gueule":"mp","vieille-nourrice":"mp","vieux-terrassier":"mp","zelote":""};
export const PROVISOIRES = [];
export const CHEMIN_CAMPAGNE = [{"n":1,"x":50,"y":7},{"n":2,"x":24,"y":12.5},{"n":3,"x":62,"y":17.5},{"n":4,"x":80,"y":23},{"n":5,"x":42,"y":28.5},{"n":6,"x":19,"y":34.5},{"n":7,"x":56,"y":40},{"n":8,"x":81,"y":46},{"n":9,"x":45,"y":52},{"n":10,"x":20,"y":58},{"n":11,"x":60,"y":63.5},{"n":12,"x":81,"y":69.5},{"n":13,"x":43,"y":75.5},{"n":14,"x":22,"y":82},{"n":15,"x":52,"y":89},{"n":"descente","x":52,"y":96.5}];
export const PROGRESSION = {
 "monnaies": {
  "oboles": "Monnaie du jeu : se gagne en jouant, achète des Cercueils et des cosmétiques.",
  "cendres": "Matière pour créer une carte précise ou améliorer sa finition : vient des cartes en trop."
 },
 "depart": {
  "choixClasse": "Le joueur choisit une classe : il reçoit son deck de départ. Les quatre autres decks de départ s'ouvrent en jouant (un par leçon du prologue terminée, le dernier à la première victoire).",
  "oboles": 200,
  "cercueils": [
   "bois",
   "bois"
  ],
  "alterationsOffertes": 2,
  "alterationsTexte": "Deux altérations au choix sur les cartes du deck de départ, débloquées tout de suite."
 },
 "gains": {
  "classe": {
   "victoire": 30,
   "defaite": 12,
   "nul": 18,
   "bonusSerie": [
    0,
    0,
    5,
    5,
    10
   ],
   "bonusSerieTexte": "3e victoire de suite et suivantes"
  },
  "amical": {
   "victoire": 18,
   "defaite": 8,
   "nul": 10
  },
  "robot": {
   "victoire": 15,
   "defaite": 6,
   "nul": 8,
   "maxParJour": 12,
   "maxTexte": "Au-delà de 12 parties par jour contre les robots ou entre amis, 3 Oboles par partie."
  },
  "premiereVictoireDuJour": 40,
  "abandonAvantManche4": 0,
  "campagne": "Oboles et Cercueils indiqués par chaque rencontre (moteur/cartes/rencontres.js), la première fois seulement ; ensuite 15 Oboles.",
  "descente": {
   "obolesParScore": 0.2,
   "max": 120,
   "etages": {
    "3": "bois",
    "5": "bois",
    "8": "fer",
    "12": "plomb"
   },
   "etagesTexte": "Cercueil offert la première fois qu'on atteint cet étage avec chaque classe."
  }
 },
 "cercueils": {
  "bois": {
   "nom": "Cercueil de bois",
   "prix": 120,
   "cartes": 5,
   "chances": {
    "commune": 0.68,
    "rare": 0.24,
    "epique": 0.065,
    "legendaire": 0.015
   },
   "garantie": "rare",
   "texte": "Cinq cartes, dont au moins une rare."
  },
  "fer": {
   "nom": "Cercueil de fer",
   "prix": 300,
   "cartes": 5,
   "classeAuChoix": true,
   "chances": {
    "commune": 0.46,
    "rare": 0.34,
    "epique": 0.16,
    "legendaire": 0.04
   },
   "garantie": "epique",
   "texte": "Cinq cartes de l'ordre de ton choix ou des Errants, dont au moins une épique."
  },
  "plomb": {
   "nom": "Cercueil de plomb",
   "prix": null,
   "cartes": 5,
   "chances": {
    "commune": 0.3,
    "rare": 0.38,
    "epique": 0.24,
    "legendaire": 0.08
   },
   "garantie": "legendaire",
   "texte": "Ne se vend pas : il se mérite. Une légendaire assurée."
  }
 },
 "sansDoublon": {
  "regle": "Tant qu'il manque un exemplaire dans une rareté, une carte tirée dans cette rareté est toujours une carte manquante (2 exemplaires, 1 pour une légendaire). Ensuite, elle devient des Cendres.",
  "patience": {
   "epique": 8,
   "legendaire": 25,
   "texte": "Une épique au plus tard tous les 8 Cercueils, une légendaire au plus tard tous les 25."
  }
 },
 "cendres": {
  "enTrop": {
   "commune": 5,
   "rare": 20,
   "epique": 80,
   "legendaire": 300
  },
  "creer": {
   "commune": 35,
   "rare": 90,
   "epique": 300,
   "legendaire": 1000
  },
  "parVictoireClassee": 5
 },
 "finitions": {
  "regle": "La finition est tirée à part de la rareté, carte par carte. Elle ne change rien au jeu.",
  "chances": {
   "normale": 0.84,
   "brillante": 0.1,
   "enluminee": 0.04,
   "vivante": 0.017,
   "maudite": 0.003
  },
  "chancesPlomb": {
   "normale": 0.6,
   "brillante": 0.22,
   "enluminee": 0.11,
   "vivante": 0.055,
   "maudite": 0.015
  },
  "ameliorer": {
   "brillante": 60,
   "enluminee": 160,
   "vivante": 420,
   "maudite": null,
   "texte": "Coût en Cendres pour passer une carte possédée à cette finition. La Maudite ne se fabrique pas : elle se trouve, ou se gagne à la Maîtrise 4."
  },
  "doublon": "Une finition plus belle que celle qu'on possède n'est jamais un doublon : elle s'ajoute à la collection."
 },
 "maitrise": {
  "points": {
   "carteJoueeDefaite": 1,
   "carteJoueeVictoire": 2,
   "maxParPartie": 2,
   "texte": "Une carte gagne ses points si elle a été jouée au moins une fois dans la partie, quel que soit le mode."
  },
  "niveaux": [
   {
    "niveau": 1,
    "points": 4,
    "gain": "alteration",
    "texte": "Choisis une altération, A ou B : elle est débloquée."
   },
   {
    "niveau": 2,
    "points": 12,
    "gain": "alteration",
    "texte": "L'autre altération est débloquée."
   },
   {
    "niveau": 3,
    "points": 40,
    "gain": "finition:enluminee",
    "texte": "La carte devient Enluminée."
   },
   {
    "niveau": 4,
    "points": 150,
    "gain": "finition:maudite",
    "texte": "La carte devient Maudite."
   }
  ],
  "raccourci": {
   "oboles": 60,
   "texte": "Débloquer tout de suite une altération d'une carte qu'on possède."
  },
  "rappel": "Un deck ne porte jamais plus de 6 cartes altérées : tout débloquer donne du choix, pas de la puissance."
 },
 "maitriseDeClasse": {
  "points": "1 par partie jouée avec la classe, 3 par victoire.",
  "niveaux": [
   {
    "niveau": 2,
    "points": 6,
    "gain": "bois"
   },
   {
    "niveau": 4,
    "points": 25,
    "gain": "dos"
   },
   {
    "niveau": 6,
    "points": 60,
    "gain": "fer"
   },
   {
    "niveau": 8,
    "points": 120,
    "gain": "lanterne"
   },
   {
    "niveau": 10,
    "points": 220,
    "gain": "portrait"
   }
  ]
 },
 "compteurs": {
  "victoires": "fin.gagnant === moi",
  "parties": "une partie terminée",
  "victoiresClassees": "idem, en classé",
  "cadavresRetires": "événements retire où par = moi",
  "cadavresEnterres": "événements enterre où j = moi",
  "pouvoirs": "événements pouvoir où j = moi",
  "demasquees": "événements demasque où j = moi",
  "pieges": "événements piege où j = moi",
  "saignees": "événements perteVie de cause saignee où j = moi",
  "assauts": "événements assaut où j = moi",
  "degatsHeros": "somme des nb de degatsHeros où j = adversaire",
  "tuees": "événements mort où j = adversaire",
  "peste": "somme des nb de peste où j = adversaire",
  "contrats": "événements prime où par = moi",
  "releves": "événements surgit (squelette) et ranime où j = moi",
  "soins": "somme des nb de soinHeros où j = moi",
  "sacrifices": "événements sacrifie où j = moi",
  "glissements": "actions glisser",
  "altereesJouees": "événements joue avec alt",
  "finitionsJouees": "événements joue avec fin",
  "rencontres": "combats de campagne gagnés",
  "etages": "étage atteint en Descente",
  "gardiens": "Gardiens vaincus"
 },
 "quetes": {
  "jour": {
   "nombre": 3,
   "changement": 1,
   "oboles": 35,
   "texte": "Trois quêtes par jour, une échange gratuit. Elles se font en deux ou trois parties, dans n'importe quel mode.",
   "liste": [
    {
     "id": "j-victoires",
     "texte": "Gagne 2 parties",
     "compteur": "victoires",
     "but": 2
    },
    {
     "id": "j-cadavres",
     "texte": "Retire 8 cadavres",
     "compteur": "cadavresRetires",
     "but": 8
    },
    {
     "id": "j-terre",
     "texte": "Enterre 8 cadavres",
     "compteur": "cadavresEnterres",
     "but": 8
    },
    {
     "id": "j-pouvoir",
     "texte": "Sers-toi 10 fois de ton pouvoir",
     "compteur": "pouvoirs",
     "but": 10
    },
    {
     "id": "j-brume",
     "texte": "Démasque 8 de tes cartes",
     "compteur": "demasquees",
     "but": 8
    },
    {
     "id": "j-pieges",
     "texte": "Déclenche 3 pièges",
     "compteur": "pieges",
     "but": 3
    },
    {
     "id": "j-saignee",
     "texte": "Sers-toi 5 fois de la saignée",
     "compteur": "saignees",
     "but": 5
    },
    {
     "id": "j-assaut",
     "texte": "Lance 10 Assauts",
     "compteur": "assauts",
     "but": 10
    },
    {
     "id": "j-degats",
     "texte": "Inflige 60 dégâts aux héros adverses",
     "compteur": "degatsHeros",
     "but": 60
    },
    {
     "id": "j-tuer",
     "texte": "Tue 20 créatures",
     "compteur": "tuees",
     "but": 20
    },
    {
     "id": "j-glisser",
     "texte": "Glisse 12 fois",
     "compteur": "glissements",
     "but": 12
    },
    {
     "id": "j-soins",
     "texte": "Récupère 25 vies",
     "compteur": "soins",
     "but": 25
    },
    {
     "id": "j-peste",
     "texte": "Donne 15 points de Peste",
     "compteur": "peste",
     "but": 15,
     "classe": "medecins"
    },
    {
     "id": "j-contrats",
     "texte": "Touche 5 Contrats",
     "compteur": "contrats",
     "but": 5,
     "classe": "pegre"
    },
    {
     "id": "j-releves",
     "texte": "Relève ou ranime 12 morts",
     "compteur": "releves",
     "but": 12,
     "classe": "fossoyeurs"
    },
    {
     "id": "j-sacrifices",
     "texte": "Sacrifie 6 créatures",
     "compteur": "sacrifices",
     "but": 6,
     "classe": "bucher"
    }
   ],
   "regleClasse": "Une quête liée à une classe n'est proposée que si le joueur a joué cette classe dans les 7 derniers jours."
  },
  "semaine": {
   "nombre": 2,
   "cercueil": "bois",
   "oboles": 100,
   "liste": [
    {
     "id": "s-victoires",
     "texte": "Gagne 10 parties",
     "compteur": "victoires",
     "but": 10
    },
    {
     "id": "s-classes",
     "texte": "Gagne avec 3 ordres différents",
     "compteur": "victoiresParClasse",
     "but": 3
    },
    {
     "id": "s-classe",
     "texte": "Joue 12 matchs classés",
     "compteur": "partiesClassees",
     "but": 12
    },
    {
     "id": "s-descente",
     "texte": "Atteins l'étage 3 de la Descente",
     "compteur": "etages",
     "but": 3
    },
    {
     "id": "s-cadavres",
     "texte": "Retire 50 cadavres",
     "compteur": "cadavresRetires",
     "but": 50
    },
    {
     "id": "s-gardiens",
     "texte": "Vaincs 3 Gardiens",
     "compteur": "gardiens",
     "but": 3
    }
   ]
  }
 },
 "succes": [
  {
   "id": "premier-sang",
   "nom": "Premier sang",
   "texte": "Gagne une partie",
   "compteur": "victoires",
   "but": 1,
   "oboles": 50
  },
  {
   "id": "personne-ne-sort",
   "nom": "Personne ne sort",
   "texte": "Termine le prologue",
   "compteur": "acte",
   "but": 0,
   "cercueil": "bois"
  },
  {
   "id": "cour-traversee",
   "nom": "La cour traversée",
   "texte": "Termine l'acte I",
   "compteur": "acte",
   "but": 1,
   "oboles": 100
  },
  {
   "id": "salles-basses",
   "nom": "Les salles basses",
   "texte": "Termine l'acte II",
   "compteur": "acte",
   "but": 2,
   "oboles": 150
  },
  {
   "id": "le-ciel",
   "nom": "Le ciel",
   "texte": "Vaincs le Patient Zéro",
   "compteur": "acte",
   "but": 3,
   "cosmetique": "lanterne-aube"
  },
  {
   "id": "sans-une-egratignure",
   "nom": "Sans une égratignure",
   "texte": "Gagne une rencontre de campagne sans blessure de ton héros",
   "compteur": "rencontreIntacte",
   "but": 1,
   "oboles": 100
  },
  {
   "id": "cent-morts",
   "nom": "Cent morts",
   "texte": "Tue 100 créatures",
   "compteur": "tuees",
   "but": 100,
   "oboles": 60
  },
  {
   "id": "mille-morts",
   "nom": "Mille morts",
   "texte": "Tue 1 000 créatures",
   "compteur": "tuees",
   "but": 1000,
   "oboles": 200
  },
  {
   "id": "fossoyeur-honoraire",
   "nom": "Fossoyeur honoraire",
   "texte": "Enterre 200 cadavres",
   "compteur": "cadavresEnterres",
   "but": 200,
   "oboles": 100
  },
  {
   "id": "rien-dans-les-mains",
   "nom": "Rien dans les mains",
   "texte": "Déclenche 50 pièges",
   "compteur": "pieges",
   "but": 50,
   "oboles": 100
  },
  {
   "id": "coupelle-pleine",
   "nom": "La coupelle pleine",
   "texte": "Sers-toi 100 fois de la saignée",
   "compteur": "saignees",
   "but": 100,
   "oboles": 100
  },
  {
   "id": "a-un-fil",
   "nom": "À un fil",
   "texte": "Gagne une partie avec 1 vie",
   "compteur": "victoireUneVie",
   "but": 1,
   "oboles": 80
  },
  {
   "id": "cinq-ordres",
   "nom": "Les cinq ordres",
   "texte": "Gagne avec les 5 ordres",
   "compteur": "victoiresParClasse",
   "but": 5,
   "cercueil": "fer"
  },
  {
   "id": "main-experte",
   "nom": "Main experte",
   "texte": "Débloque 20 altérations",
   "compteur": "alterations",
   "but": 20,
   "oboles": 150
  },
  {
   "id": "plus-bas",
   "nom": "Plus bas",
   "texte": "Atteins l'étage 5 de la Descente",
   "compteur": "etages",
   "but": 5,
   "oboles": 150
  },
  {
   "id": "encore-plus-bas",
   "nom": "Encore plus bas",
   "texte": "Atteins l'étage 10 de la Descente",
   "compteur": "etages",
   "but": 10,
   "cercueil": "plomb"
  },
  {
   "id": "maudit",
   "nom": "Maudit",
   "texte": "Trouve une carte Maudite",
   "compteur": "finitionMaudite",
   "but": 1,
   "oboles": 100
  },
  {
   "id": "bibliotheque",
   "nom": "La bibliothèque des morts",
   "texte": "Possède les 100 cartes",
   "compteur": "cartesUniques",
   "but": 100,
   "cosmetique": "dos-catalogue"
  }
 ],
 "rangs": {
  "texte": "Récompense de fin de saison selon le meilleur rang atteint.",
  "parRang": {
   "1": {
    "oboles": 100
   },
   "2": {
    "oboles": 150
   },
   "3": {
    "oboles": 200,
    "cercueil": "bois"
   },
   "4": {
    "oboles": 300,
    "cercueil": "bois"
   },
   "5": {
    "oboles": 400,
    "cercueil": "fer"
   },
   "6": {
    "oboles": 500,
    "cercueil": "plomb"
   },
   "7": {
    "oboles": 600,
    "cercueil": "plomb",
    "cosmetique": "dos-saison"
   }
  }
 },
 "cosmetiques": {
  "texte": "Achetés en Oboles ou gagnés. Jamais aucun effet sur le jeu.",
  "dos": [
   {
    "id": "dos-bure",
    "nom": "Bure",
    "prix": 0
   },
   {
    "id": "dos-absinthe",
    "nom": "Absinthe",
    "prix": 250
   },
   {
    "id": "dos-ardoise",
    "nom": "Ardoise mouillée",
    "prix": 250
   },
   {
    "id": "dos-ossuaire",
    "nom": "Ossuaire",
    "prix": 250
   },
   {
    "id": "dos-velours",
    "nom": "Velours noir",
    "prix": 250
   },
   {
    "id": "dos-braise",
    "nom": "Braise",
    "prix": 250
   },
   {
    "id": "dos-catalogue",
    "nom": "Catalogue",
    "prix": null
   },
   {
    "id": "dos-saison",
    "nom": "Sceau de la saison",
    "prix": null
   }
  ],
  "lanternes": [
   {
    "id": "lanterne-laiton",
    "nom": "Laiton",
    "prix": 0
   },
   {
    "id": "lanterne-sourde",
    "nom": "Lampe sourde",
    "prix": 350
   },
   {
    "id": "lanterne-crane",
    "nom": "Crâne",
    "prix": 350
   },
   {
    "id": "lanterne-cristal",
    "nom": "Cristal de Morsang",
    "prix": 500
   },
   {
    "id": "lanterne-brasero",
    "nom": "Braséro",
    "prix": 500
   },
   {
    "id": "lanterne-aube",
    "nom": "L'aube",
    "prix": null
   }
  ],
  "portraits": "Un second portrait par héros (maîtrise de classe 10), et la version Maudite de chaque héros pour 900 Oboles."
 }
};
