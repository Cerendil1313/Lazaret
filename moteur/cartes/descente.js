// LAZARET — la Descente : textes et données (reliques, malédictions, évènements, adversaires). Aucun code ici.
// Monnaie de la Descente : les Clous (de cercueil). Ils ne sortent pas du puits.

/** rarete : 1 courante, 2 rare, 3 exceptionnelle. */
export const RELIQUES = [
  { id: 'lanterne-felee', nom: 'Lanterne fêlée', rarete: 2, texte: "Tu tiens la Lanterne pendant les deux premières manches.", ambiance: "Elle éclaire surtout ce qu'on voudrait taire." },
  { id: 'dent-noire', nom: 'Dent noire', rarete: 1, texte: "Tes créatures à qui il ne reste qu'une vie ont +2 force.", ambiance: 'On mord mieux quand on a tout perdu.' },
  { id: 'coupelle-percee', nom: 'Coupelle percée', rarete: 1, texte: 'Ta saignée coûte 1 vie de moins par mana manquant.', ambiance: 'La moitié tombe à côté. Personne ne la réclame.' },
  { id: 'lancettes-jumelles', nom: 'Lancettes jumelles', rarete: 2, texte: 'Tu peux te servir de la saignée deux fois par manche.', ambiance: "L'une pour le corps, l'autre pour l'habitude." },
  { id: 'pelle-du-premier-mort', nom: 'Pelle du premier mort', rarete: 1, texte: 'Quand tu enterres un cadavre, ton héros récupère 1 vie.', ambiance: "Le manche a la forme d'une main qui n'est pas la tienne." },
  { id: 'clou-rouille', nom: 'Clou rouillé', rarete: 1, texte: "Quand une de tes créatures meurt, elle inflige 1 dégât à celle d'en face.", ambiance: 'Il a tenu trois couvercles.' },
  { id: 'masque-sans-yeux', nom: 'Masque sans yeux', rarete: 1, texte: 'Quand une de tes créatures se démasque, elle gagne +2 force.', ambiance: 'Il voit très bien.' },
  { id: 'cierge-double', nom: 'Cierge double', rarete: 3, texte: 'Ton pouvoir peut servir une fois de plus par manche.', ambiance: 'Deux mèches, une seule nuit.' },
  { id: 'os-a-moelle', nom: 'Os à moelle', rarete: 2, texte: 'Tes jetons arrivent avec +1/+1.', ambiance: "Les petits aussi ont droit à leur part." },
  { id: 'livre-de-comptes', nom: 'Livre de comptes', rarete: 1, texte: 'Tu commences chaque combat avec 2 Bourses.', ambiance: 'Toutes les sommes sont justes. Aucune n\'est honnête.' },
  { id: 'pain-du-roi', nom: 'Pain du roi', rarete: 1, texte: 'À la fin de la manche, chaque mana non dépensé rend 1 vie (2 au plus).', ambiance: 'Il a onze ans. Il est encore tendre.' },
  { id: 'boussole-noyee', nom: 'Boussole noyée', rarete: 2, texte: 'Tu peux glisser trois fois par manche.', ambiance: 'Elle indique la sortie de quelqu\'un d\'autre.' },
  { id: 'cloche-sans-battant', nom: 'Cloche sans battant', rarete: 2, texte: 'À la fin de la troisième manche, 2 dégâts à chaque créature adverse.', ambiance: 'On la sent dans les dents.' },
  { id: 'linceul-de-soie', nom: 'Linceul de soie', rarete: 3, texte: 'À chaque manche, la première de tes créatures qui meurt revient dans ta main, sans cadavre. Les jetons ne comptent pas.', ambiance: 'Trop fin pour retenir qui que ce soit.' },
  { id: 'plume-de-greffier', nom: 'Plume de greffier', rarete: 2, texte: 'Tes rituels coûtent 1 de moins.', ambiance: 'Elle signe avant toi.' },
  { id: 'manteau-du-condamne', nom: 'Manteau du condamné', rarete: 2, texte: 'Ton héros subit 1 dégât de moins à chaque coup.', ambiance: 'Le numéro est encore cousu.' },
  { id: 'registre-des-dettes', nom: 'Registre des dettes', rarete: 2, texte: 'La première créature adverse qui meurt à chaque manche te rapporte 1 Bourse.', ambiance: 'On paie toujours. On ne sait pas toujours à qui.' },
  { id: 'oeil-de-verre', nom: 'Œil de verre', rarete: 2, texte: "Tu vois la main de l'adversaire.", ambiance: "Il pleure quand il ment." },
  { id: 'gants-du-chirurgien', nom: 'Gants du chirurgien', rarete: 2, texte: 'Quand tu pioches, tu choisis parmi 3 cartes au lieu de 2.', ambiance: "Ils se souviennent du geste." },
  { id: 'couronne-de-cendre', nom: 'Couronne de cendre', rarete: 1, texte: 'Quand tu te sers de la saignée, 2 dégâts au héros adverse.', ambiance: 'Elle tient mieux sur les têtes penchées.' },
  { id: 'racine-buveuse', nom: 'Racine buveuse', rarete: 1, texte: 'Quand tu retires un cadavre, ton héros récupère 1 vie.', ambiance: 'Elle pousse vers le bas.' },
  { id: 'de-pipe', nom: 'Dé pipé', rarete: 1, texte: 'À chaque manche, une carte de ta main, tirée au sort, coûte 1 de moins.', ambiance: 'Il ne sait faire que six.' },
  { id: 'statuette-renversee', nom: 'Statuette renversée', rarete: 1, texte: 'Ta créature de la colonne du milieu a +2 force.', ambiance: "Remise droite, elle se recouche." },
  { id: 'aiguille-d-horloge', nom: "Aiguille d'horloge", rarete: 3, texte: 'Tu as 1 mana de plus à chaque manche.', ambiance: "L'autre aiguille te cherche." },
  { id: 'fiole-d-absinthe', nom: "Fiole d'absinthe", rarete: 3, texte: "Les créatures que l'adversaire pose à découvert arrivent avec Peste 1.", ambiance: "Le bouchon n'a jamais servi à rien." },
  { id: 'peau-de-tambour', nom: 'Peau de tambour', rarete: 1, texte: 'Quand tu lances l\'Assaut avec 3 créatures ou plus, elles ont +1 force.', ambiance: "On ne demande pas de qui." },
];

export const MALEDICTIONS = [
  { id: 'toux-creuse', nom: 'Toux creuse', texte: 'Ton héros perd 1 vie à chaque manche impaire, après la première.', ambiance: 'Elle vient de plus bas que la gorge.' },
  { id: 'semelles-de-plomb', nom: 'Semelles de plomb', texte: 'Tu ne peux plus glisser.', ambiance: 'Le sol te connaît.' },
  { id: 'mains-gourdes', nom: 'Mains gourdes', texte: 'Tu commences chaque combat avec 1 carte de moins.', ambiance: 'Quelque chose est tombé. Tu ne sais plus quoi.' },
  { id: 'ombre-bavarde', nom: 'Ombre bavarde', texte: 'La Brume ne cache plus tes cartes.', ambiance: "Elle raconte tout, et bien." },
  { id: 'dette-de-sang', nom: 'Dette de sang', texte: 'Ta saignée coûte 1 vie de plus par mana manquant.', ambiance: 'Les intérêts courent la nuit.' },
  { id: 'appetit-des-morts', nom: 'Appétit des morts', texte: 'Les cadavres de ton côté disparaissent à la fin de la manche.', ambiance: "Quelqu'un passe derrière toi." },
  { id: 'voix-dans-le-mur', nom: 'Voix dans le mur', texte: "L'adversaire commence chaque combat avec 1 carte de plus.", ambiance: 'Elle lui dit ton nom.' },
  { id: 'mauvais-sommeil', nom: 'Mauvais sommeil', texte: 'Quand tu pioches, tu ne choisis plus.', ambiance: 'Tu fermes un œil. Quelqu\'un ouvre l\'autre.' },
  { id: 'marque-a-la-craie', nom: 'Marque à la craie', texte: 'À la fin de la quatrième manche, ta créature la plus forte meurt.', ambiance: 'Un trait blanc, à hauteur de cœur.' },
  { id: 'pain-noir', nom: 'Pain noir', texte: 'Tes soins te rendent 1 vie de moins.', ambiance: 'Il cale. Il ne nourrit pas.' },
];

/**
 * Évènements. Chaque option a des effets, appliqués dans l'ordre :
 *   vie, vieMax, clous (nombres) · relique, malediction (true : au hasard, ou identifiant) · soin (part de la vie max)
 *   carte: rareté offerte (choix parmi 3) · retirer, alterer, dupliquer, vendre: true (le joueur désigne une carte de son deck)
 *   chance: { p, oui:{effets, texte}, non:{effets, texte} } · avancer: nombre de salles sautées
 * exige: condition pour pouvoir choisir ({ clous: 30 }…).
 */
export const EVENEMENTS = [
  {
    id: 'le-puits', nom: 'Le puits qui parle', texte: "Au milieu de la salle, un puits. Une voix y répète ton nom, en se trompant un peu.",
    options: [
      { texte: 'Jeter 30 Clous : +4 vies au maximum', exige: { clous: 30 }, effets: { clous: -30, vieMax: 4 }, suite: "La voix corrige ton nom. Elle le dit bien, maintenant." },
      { texte: 'Remonter le seau : une relique, et une malédiction', effets: { relique: true, malediction: true }, suite: "Le seau est lourd. Ce n'est pas de l'eau." },
      { texte: 'Passer ton chemin', effets: {}, suite: 'La voix te souhaite bonne nuit.' },
    ],
  },
  {
    id: 'la-table-dressee', nom: 'La table dressée', texte: "Un couvert, une soupe qui fume, personne. La chaise est déjà tirée.",
    options: [
      { texte: "S'asseoir et manger : récupère la moitié de ta vie, gagne Pain noir", effets: { soin: 0.5, malediction: 'pain-noir' }, suite: "C'est bon. C'est très bon. Tu ne reconnais pas la viande." },
      { texte: 'Emporter le pain : récupère 5 vies', effets: { vie: 5 }, suite: 'Derrière toi, la chaise se remet en place.' },
    ],
  },
  {
    id: 'le-barbier', nom: 'Le barbier aimable', texte: "« Asseyez-vous. Je coupe ce qui dépasse. » Il regarde ton deck, pas tes cheveux.",
    options: [
      { texte: 'Le laisser couper : perds 4 vies, retire une carte', effets: { vie: -4, retirer: true }, suite: 'Un trait net. Tu te sens plus léger.' },
      { texte: 'Lui demander de recoudre : perds 6 vies, altère une carte', effets: { vie: -6, alterer: true }, suite: 'La couture tire un peu. Elle tiendra.' },
      { texte: 'Garder tes cheveux', effets: {}, suite: 'Il range sa serviette, déçu.' },
    ],
  },
  {
    id: 'un-lit-tiede', nom: 'Un lit encore tiède', texte: "Quelqu'un vient de se lever. Les draps gardent sa forme, et un peu de sa fièvre.",
    options: [
      { texte: 'Dormir : récupère 10 vies, gagne Toux creuse', effets: { vie: 10, malediction: 'toux-creuse' }, suite: "Tu rêves d'une main sur ton front. Elle est encore là au réveil." },
      { texte: 'Brûler les draps : +2 vies au maximum', effets: { vieMax: 2 }, suite: 'La fumée est verte. Tu respires ailleurs.' },
    ],
  },
  {
    id: 'le-joueur-d-osselets', nom: "Le joueur d'osselets", texte: "Il secoue le gobelet avant que tu ne dises oui. Les osselets ont l'air d'aller par paires.",
    options: [
      { texte: 'Jouer 25 Clous : une chance sur deux d\'en gagner 60', exige: { clous: 25 }, effets: { clous: -25, chance: { p: 0.5, oui: { effets: { clous: 60 }, texte: 'Il pousse les Clous vers toi, sans te quitter des yeux.' }, non: { effets: {}, texte: "« Encore une ? » Il a déjà ramassé." } } }, suite: null },
      { texte: 'Jouer 5 vies : une chance sur deux de gagner une relique', effets: { vie: -5, chance: { p: 0.5, oui: { effets: { relique: true }, texte: 'Il fouille sa manche et te tend quelque chose de froid.' }, non: { effets: {}, texte: 'Il souffle sur ses osselets. Ils sont tièdes.' } } }, suite: null },
      { texte: 'Refuser', effets: {}, suite: 'Il joue contre lui-même. Il perd.' },
    ],
  },
  {
    id: 'la-porte-muree', nom: 'La porte murée', texte: "Les briques sont fraîches. Derrière, on gratte, régulièrement, comme on compte.",
    options: [
      { texte: 'Abattre le mur : perds 6 vies, gagne une relique', effets: { vie: -6, relique: true }, suite: "Il n'y avait personne. Il y avait ses affaires." },
      { texte: 'Répondre en grattant : gagne 25 Clous', effets: { clous: 25 }, suite: 'Un paquet glisse sous les briques. On te remercie, trois coups.' },
    ],
  },
  {
    id: 'le-colporteur-de-noms', nom: 'Le colporteur de noms', texte: "Il vend des noms qui ne servent plus. Il en a un qui t'irait.",
    options: [
      { texte: 'Donner le même nom à deux cartes : duplique une carte', effets: { dupliquer: true }, suite: 'Elles se regardent, gênées.' },
      { texte: 'Vendre un nom : retire une carte, gagne 35 Clous', effets: { vendre: 35 }, suite: 'Il le glisse dans un tiroir. Tu l\'as déjà oublié.' },
      { texte: 'Garder le tien', effets: {}, suite: 'Il hoche la tête. Il a le temps.' },
    ],
  },
  {
    id: 'l-horloge-arretee', nom: "L'horloge arrêtée", texte: "Elle marque l'heure à laquelle la herse est tombée. L'aiguille n'attend qu'un doigt.",
    options: [
      { texte: "Avancer l'aiguille : saute la prochaine salle, gagne 40 Clous", effets: { avancer: 1, clous: 40 }, suite: 'Tu as vieilli d\'une heure. Tu ne sais pas laquelle.' },
      { texte: "Reculer l'aiguille : récupère 8 vies", effets: { vie: 8 }, suite: 'Une plaie se referme. Une autre s\'en souvient.' },
    ],
  },
  {
    id: 'le-frere-perdu', nom: 'Le frère perdu', texte: "Il dit être ton frère. Tu n'en as pas. Il connaît la chanson quand même.",
    options: [
      { texte: "L'emmener : une carte épique, et une malédiction", effets: { carte: 'epique', malediction: true }, suite: "Il marche derrière toi. Tu n'entends que tes pas." },
      { texte: 'Lui donner 20 Clous : une carte rare', exige: { clous: 20 }, effets: { clous: -20, carte: 'rare' }, suite: 'Il les compte avec la langue.' },
      { texte: "Le laisser à la porte", effets: {}, suite: 'Il fredonne encore, longtemps.' },
    ],
  },
  {
    id: 'la-fontaine-noire', nom: 'La fontaine noire', texte: "L'eau ne reflète pas la voûte. Elle reflète une autre voûte, plus haute.",
    options: [
      { texte: 'Boire : perds le tiers de ta vie, +6 vies au maximum', effets: { soin: -0.34, vieMax: 6 }, suite: 'Tu bois longtemps. Le niveau ne baisse pas.' },
      { texte: 'Y tremper une carte : altère une carte, −3 vies au maximum', effets: { vieMax: -3, alterer: true }, suite: "Elle en ressort plus sombre. Toi aussi." },
      { texte: "Ne rien toucher", effets: {}, suite: "L'autre voûte s'éloigne." },
    ],
  },
  {
    id: 'les-trois-cercueils', nom: 'Les trois cercueils', texte: "Trois cercueils debout, trois écriteaux effacés. Dans l'un d'eux, on respire.",
    options: [
      { texte: 'Ouvrir le premier', effets: { chance: { p: 0.6, oui: { effets: { carte: 'rare' }, texte: "Vide, sauf une lettre qui t'est adressée." }, non: { effets: { vie: -4 }, texte: "Ce n'était pas une respiration. C'était un ressort." } } }, suite: null },
      { texte: 'Ouvrir le deuxième', effets: { chance: { p: 0.5, oui: { effets: { clous: 50 }, texte: 'Il était plein de Clous. Quelqu\'un a dû compter.' }, non: { effets: { malediction: true }, texte: 'Il te regarde partir. Il a gardé quelque chose de toi.' } } }, suite: null },
      { texte: 'Les laisser fermés', effets: { vie: 2 }, suite: 'La respiration ralentit. La tienne aussi.' },
    ],
  },
  {
    id: 'la-relieuse', nom: 'La relieuse', texte: "Elle coud des pages qui bougent encore. « Donnez-moi ce que vous n'osez plus jouer. »",
    options: [
      { texte: 'Lui confier une carte : retire une carte', effets: { retirer: true }, suite: 'Le livre pèse un peu plus. Il soupire.' },
      { texte: 'Lui acheter un chapitre pour 45 Clous : altère une carte', exige: { clous: 45 }, effets: { clous: -45, alterer: true }, suite: "L'encre n'est pas tout à fait sèche." },
    ],
  },
];

/** Deck de départ de la Descente : 15 cartes simples. Le reste se gagne. */
export const DEPARTS = {
  medecins: 'rat-porteur x2, coup-de-lancette x2, eleve-anatomiste x1, fievre-des-marais x2, dogue-du-guet x1, garde-de-la-herse x2, porteuse-saine x2, veteran-rouille x1, equarrisseuse x2',
  pegre: 'vide-gousset x2, tete-mise-a-prix x1, machoire-de-fer x2, guetteuse-des-toits x2, dogue-du-guet x1, surineur-de-l-impasse x2, batelier-des-douves x1, verrat-aux-yeux-blancs x2, equarrisseuse x2',
  fossoyeurs: 'chien-deterreur x2, vieux-terrassier x2, exhumation x1, dogue-du-guet x1, marcheur-d-ossuaire x2, pleureuse-a-gages x1, garde-de-la-herse x2, veteran-rouille x2, equarrisseuse x2',
  lignee: 'page-au-teint-de-cire x2, echansonne x2, premiere-morsure x2, dime-de-sang x1, duelliste-au-gant-noir x2, garde-de-la-herse x1, verrat-aux-yeux-blancs x2, veteran-rouille x1, equarrisseuse x2',
  bucher: 'novice-a-la-torche x2, porte-brandon x2, tison-vif x2, derniere-ferveur x1, crieur-de-cendres x2, garde-de-la-herse x1, verrat-aux-yeux-blancs x2, veteran-rouille x1, equarrisseuse x2',
};

/** Adversaires ordinaires. visuel : illustration réutilisée. etages : [premier, dernier] où on peut les croiser. */
export const ADVERSAIRES = [
  { id: 'patrouille', nom: 'La Patrouille oubliée', visuel: 'garde-de-la-herse', classe: 'neutre', etages: [1, 4], deck: 'dogue-du-guet x3, garde-de-la-herse x3, corneille-des-remparts x2, veteran-rouille x3, batelier-des-douves x2, verrat-aux-yeux-blancs x2, equarrisseuse x2, semis-de-fer x2' },
  { id: 'nid-de-rats', nom: 'Le Nid', visuel: 'rat-gonfle', classe: 'medecins', etages: [1, 99], deck: 'rat-porteur x5, rat-gonfle x3, coup-de-lancette x2, fievre-des-marais x2, lavandiere-de-nuit x2, verrat-aux-yeux-blancs x2, nuit-de-crise x1, equarrisseuse x2' },
  { id: 'chiens-perdus', nom: 'Les Chiens perdus', visuel: 'molosse-famelique', classe: 'neutre', etages: [1, 99], deck: 'molosse-famelique x7, dogue-du-guet x4, verrat-aux-yeux-blancs x3, sonneuse-de-tocsin:A x2, meneuse-du-chenil x1, chien-deterreur x2' },
  { id: 'pickpockets', nom: 'Les Mains basses', visuel: 'vide-gousset', classe: 'pegre', etages: [1, 5], deck: 'vide-gousset x4, guetteuse-des-toits x3, machoire-de-fer x3, surineur-de-l-impasse x3, tete-mise-a-prix x2, verrat-aux-yeux-blancs x2, recel x1, tueuse-de-confiance x1' },
  { id: 'convoi', nom: 'Le Convoi funèbre', visuel: 'corbillard', classe: 'fossoyeurs', etages: [1, 6], deck: 'chien-deterreur x3, vieux-terrassier x3, marcheur-d-ossuaire x3, pleureuse-a-gages x2, garde-de-la-herse x2, exhumation x2, corbillard x2, equarrisseuse x2' },
  { id: 'cousins-pauvres', nom: 'Les Cousins pauvres', visuel: 'page-au-teint-de-cire', classe: 'lignee', etages: [2, 7], deck: 'page-au-teint-de-cire x3, echansonne x3, levrier-de-la-cour x3, premiere-morsure x2, duelliste-au-gant-noir x3, douairiere-d-ambrelac x2, verrat-aux-yeux-blancs x2, portrait-de-l-aieule x1' },
  { id: 'fideles-egares', nom: 'Les Fidèles égarés', visuel: 'crieur-de-cendres', classe: 'bucher', etages: [1, 7], deck: 'novice-a-la-torche x4, porte-brandon x3, crieur-de-cendres:A x3, tison-vif x2, fourniere x2, cheval-calcine x2, sonneuse-de-tocsin x2, martyre-ardente x1' },
  { id: 'internes', nom: 'Les Internes de garde', visuel: 'eleve-anatomiste', classe: 'medecins', etages: [2, 8], deck: 'rat-porteur x2, eleve-anatomiste x3, coup-de-lancette x2, fievre-des-marais x3, porteuse-saine x3, chirurgienne-des-fosses x2, paillasse-souillee x2, miasme-rampant x1, equarrisseuse x2' },
  { id: 'feux-follets', nom: 'Les Feux qui marchent', visuel: 'flamme-errante', classe: 'bucher', etages: [2, 99], deck: 'flamme-errante x8, cheval-calcine x3, ciel-de-braises x2, fagots-pieges x2, tison-vif x2, porte-brandon x3' },
  { id: 'songes', nom: 'Ceux qui rêvent', visuel: 'songe-de-fievre', classe: 'neutre', etages: [3, 99], deck: 'songe-de-fievre x6, homme-sans-ombre x2, modeleuse-de-visages x2, leurre-de-paille x3, racine-noire x3, equarrisseuse:A x2, nuit-sans-lune x1' },
  { id: 'cour-d-ambrelac', nom: "La Cour d'Ambrelac", visuel: 'douairiere-d-ambrelac', classe: 'lignee', etages: [5, 99], deck: 'echansonne x3, levrier-de-la-cour x3, duelliste-au-gant-noir x3, douairiere-d-ambrelac x2, neuvieme-heritier x2, festin-de-minuit x2, premiere-morsure x2, matriarche-vesperine x1, carrosse-noir x1' },
  { id: 'maison-sorgue', nom: 'La Maison Sorgue', visuel: 'dame-sorgue', classe: 'pegre', etages: [5, 99], deck: 'vide-gousset x2, tete-mise-a-prix x3, guetteuse-des-toits:A x3, surineur-de-l-impasse:A x3, tueuse-de-confiance x2, trappe-de-cave x2, solde-de-tout-compte x2, passeur-de-minuit x1, dame-sorgue x1, equarrisseuse x2' },
  { id: 'charnier', nom: 'Le Charnier', visuel: 'colosse-du-charnier', classe: 'fossoyeurs', etages: [6, 99], deck: 'chien-deterreur:A x3, marcheur-d-ossuaire:B x3, rangeuse-d-os x2, procession-muette x2, fosse-ouverte:B x2, pleureuse-a-gages:A x2, colosse-du-charnier x2, mere-linceul x1, embaumeuse-aveugle x2, dogue-du-guet x2' },
  { id: 'derniere-braise', nom: 'La Dernière Braise', visuel: 'theodule-cendremain', classe: 'bucher', etages: [7, 99], deck: 'novice-a-la-torche x3, porte-brandon x3, crieur-de-cendres x2, martyre-ardente x2, cheval-calcine x3, tison-vif x3, isaure-la-consumee x1, theodule-cendremain x1, sonneuse-de-tocsin x2, geant-d-osier x1' },
  { id: 'faculte', nom: 'La Faculté', visuel: 'maitre-d-amphitheatre', classe: 'medecins', etages: [7, 99], deck: 'rat-porteur:A x3, fievre-des-marais:A x3, nuit-de-crise x2, paillasse-souillee x2, poseuse-de-sangsues:B x3, chirurgienne-des-fosses x2, miasme-rampant x2, malvine-orcade x1, roi-de-rats x1, l-emmure x2' },
];

/** Gardiens de fin d'étage : les règles de la campagne reviennent. */
export const GARDIENS = [
  { rencontre: 'portier-de-la-herse', vie: 14 }, { rencontre: 'cloche-du-couvre-feu', vie: 16 }, { rencontre: 'miroir-de-la-duchesse', vie: 16 },
  { rencontre: 'bourreau-de-la-cour', vie: 18 }, { rencontre: 'mere-vermine', vie: 16 }, { rencontre: 'greffier-des-cages', vie: 18 },
  { rencontre: 'juge-aux-balances', vie: 18 }, { rencontre: 'intendant-des-vivres', vie: 18 },
];

/** Traits qui s'ajoutent aux adversaires d'élite et aux étages profonds. */
export const TRAITS = [
  { id: 'trait-avant-garde', nom: 'Avant-garde', texte: "Il commence avec une créature sur la table.", min: 1 },
  { id: 'trait-peau-dure', nom: 'Peau dure', texte: 'Ses créatures arrivent avec +0/+1.', min: 2 },
  { id: 'trait-hate', nom: 'Hâte', texte: 'Il a 1 mana de plus à chaque manche.', min: 3 },
  { id: 'trait-rancune', nom: 'Rancune', texte: 'Quand une de ses créatures meurt, ton héros perd 1 vie.', min: 3 },
  { id: 'trait-fureur', nom: 'Fureur', texte: 'Ses créatures ont +1 force.', min: 4 },
  { id: 'trait-fievre', nom: 'Fièvre', texte: 'Les créatures que tu poses à découvert arrivent avec Peste 1.', min: 5 },
];
