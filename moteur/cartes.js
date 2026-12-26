// LAZARET — catalogue des cartes.
// Assemble les données de moteur/cartes/*.js, compile les altérations et fabrique les textes.
// Aucun effet ici : le code des cartes est dans moteur/effets.js.
import medecins from './cartes/medecins.js';
import pegre from './cartes/pegre.js';
import fossoyeurs from './cartes/fossoyeurs.js';
import lignee from './cartes/lignee.js';
import bucher from './cartes/bucher.js';
import neutres from './cartes/neutres.js';
import jetons from './cartes/jetons.js';
import heros from './cartes/heros.js';
import creaturesCampagne from './cartes/creatures-campagne.js';
import decksDepart from './cartes/decks-depart.js';

// ————— Mots-clés (12 au plus) —————
export const MOTS_CLES = {
  arrivee: { nom: 'Arrivée', texte: "Effet quand la carte est posée ; dans la Brume, il attend qu'elle se démasque." },
  embuscade: { nom: 'Embuscade', texte: 'Effet quand la carte se démasque.' },
  trepas: { nom: 'Trépas', texte: 'Effet quand la créature meurt.' },
  garde: { nom: 'Garde', texte: "Protège les colonnes voisines : une attaquante qui n'a rien en face la frappe au lieu du héros." },
  preste: { nom: 'Preste', texte: 'Frappe la première : si elle tue, elle ne reçoit rien.' },
  percee: { nom: 'Percée', texte: 'En attaque, les dégâts en trop frappent le héros.' },
  cuirasse: { nom: 'Cuirasse', texte: 'Cuirasse X : réduit de X chaque dégât reçu.' },
  soif: { nom: 'Soif', texte: 'Ses dégâts rendent autant de vies à ton héros.' },
  peste: { nom: 'Peste', texte: 'Peste X : à la fin de la manche, subit X dégâts. À sa mort, ses voisines gagnent Peste 1.' },
  contrat: { nom: 'Contrat', texte: 'À la mort de la créature, celui qui a posé le Contrat pioche 1 carte.' },
  offrande: { nom: 'Offrande', texte: 'Sacrifie une de tes créatures : elle meurt pour de bon, Trépas compris.' },
  exsangue: { nom: 'Exsangue', texte: 'Actif tant que ton héros a 10 vies ou moins.' },
};
const ORDRE_MOTS = Object.keys(MOTS_CLES);

// ————— Classes —————
const H = Object.fromEntries(heros.map((h) => [h.classe, h]));
export const HEROS = Object.fromEntries(heros.map((h) => [h.id, h]));
export const CLASSES = {
  medecins: {
    id: 'medecins', nom: 'Les Médecins de la peste', court: 'Médecins', heros: 'heros-medecins', pouvoir: H.medecins.pouvoir,
    devise: 'Tuer plus tard, tuer partout.',
    styles: {
      contagion: { nom: 'Contagion', texte: 'Infecter large, puis déclencher la crise au bon moment.' },
      anatomie: { nom: 'Anatomie', texte: 'Chaque cadavre devient une carte, puis un géant.' },
      porteurs: { nom: 'Porteurs sains', texte: 'Des corps trop forts pour leur prix, dont on renvoie la maladie en face.' },
    },
  },
  pegre: {
    id: 'pegre', nom: 'La Pègre', court: 'Pègre', heros: 'heros-pegre', pouvoir: H.pegre.pouvoir,
    devise: "L'adversaire joue contre ce qu'il ne voit pas.",
    styles: {
      embuscade: { nom: 'Embuscade', texte: 'Tout poser dans la Brume et laisser venir.' },
      contrats: { nom: 'Contrats', texte: 'Chaque tête tombée paie la suivante.' },
      contrebande: { nom: 'Contrebande', texte: "Des Bourses de côté pour une manche explosive, et les cartes de l'autre." },
    },
  },
  fossoyeurs: {
    id: 'fossoyeurs', nom: 'Les Fossoyeurs', court: 'Fossoyeurs', heros: 'heros-fossoyeurs', pouvoir: H.fossoyeurs.pouvoir,
    devise: 'Rien ne se perd.',
    styles: {
      maree: { nom: "Marée d'os", texte: 'Une table de Squelettes qui ne se vide jamais.' },
      reveil: { nom: 'Réveil', texte: 'Ramener ce que la table a déjà payé.' },
      fosse: { nom: 'Fosse commune', texte: "Enterrer les morts pour en priver l'autre, et grandir." },
    },
  },
  lignee: {
    id: 'lignee', nom: 'La Lignée', court: 'Lignée', heros: 'heros-lignee', pouvoir: H.lignee.pouvoir,
    devise: 'La vie est une monnaie.',
    styles: {
      exsangue: { nom: 'Exsangue', texte: 'Passer sous 10 vies, puis renverser la partie.' },
      festin: { nom: 'Festin', texte: "Boire plus vite qu'on ne saigne." },
      noblesse: { nom: 'Vieille noblesse', texte: 'Payer de son sang pour poser trop gros, trop tôt.' },
    },
  },
  bucher: {
    id: 'bucher', nom: 'Le Bûcher', court: 'Bûcher', heros: 'heros-bucher', pouvoir: H.bucher.pouvoir,
    devise: "Finir avant d'avoir à le regretter.",
    styles: {
      zele: { nom: 'Zèle', texte: "Occuper plus de colonnes que l'autre ne peut en couvrir." },
      martyrs: { nom: 'Martyrs', texte: 'Des créatures qui servent plus au sol que debout.' },
      cendres: { nom: 'Cendres', texte: "Laisser les corps s'entasser, puis tout allumer." },
    },
  },
  neutre: { id: 'neutre', nom: 'Les Errants', court: 'Errants', heros: null, pouvoir: null, devise: 'Ils étaient là avant.', styles: {} },
};
export const CLASSES_JOUABLES = ['medecins', 'pegre', 'fossoyeurs', 'lignee', 'bucher'];
export const RARETES = ['commune', 'rare', 'epique', 'legendaire'];

// ————— Catalogues —————
function ranger(liste, classe, vers) {
  for (const c of liste) {
    if (vers[c.id]) throw new Error('Carte en double : ' + c.id);
    vers[c.id] = classe ? { classe, ...c } : { classe: 'neutre', ...c };
  }
  return vers;
}
export const CARTES = {};
ranger(medecins, 'medecins', CARTES);
ranger(pegre, 'pegre', CARTES);
ranger(fossoyeurs, 'fossoyeurs', CARTES);
ranger(lignee, 'lignee', CARTES);
ranger(bucher, 'bucher', CARTES);
ranger(neutres, 'neutre', CARTES);
export const JETONS = ranger(jetons, null, {});
export const CREATURES_CAMPAGNE = {};
for (const c of creaturesCampagne) CREATURES_CAMPAGNE[c.id] = { classe: 'campagne', rarete: 'campagne', ...c };

// Carte inconnue : ce que voit un joueur à la place d'une carte cachée. « ?3 » = carte masquée payée 3 mana,
// estimée à une créature moyenne de ce prix : les robots peuvent ainsi réfléchir sans tricher.
const INCONNUE = { id: '?', nom: 'Carte masquée', type: 'creature', rarete: 'jeton', classe: 'neutre', cout: 0, force: 0, vie: 1, sansCadavre: true, v: {}, texte: '', ambiance: '' };
export const COUT_INCONNU_MAX = 12;

// ————— Compilation : une définition par (carte, altération) —————
// Clé : « id » ou « id:A » / « id:B ». C'est ce que lit le moteur, donc tout doit être plat et rapide.
export const DEFS = Object.create(null);

function motsEnObjet(mots) {
  const o = { garde: 0, preste: 0, percee: 0, soif: 0, cuirasse: 0 };
  for (const m of mots || []) {
    const [nom, n] = m.split(':');
    if (!(nom in o)) throw new Error('Mot-clé statique inconnu : ' + m);
    o[nom] = n ? Number(n) : 1;
  }
  return o;
}

function compiler(base, alt) {
  const a = alt ? base[alt] : null;
  if (alt && !a) return null;
  const d = {
    id: base.id, alt: alt || null, cle: alt ? base.id + ':' + alt : base.id,
    nom: base.nom, court: base.court || base.nom, nomAlteration: a ? a.nom : null,
    type: base.type, rarete: base.rarete, classe: base.classe, style: base.style || [],
    cout: pris('cout', 0), force: pris('force', 0), vie: pris('vie', 0),
    motsBruts: pris('mots', []), v: { ...base.v, ...(a && a.v) },
    texteBrut: pris('texte', ''), cible: pris('cible', null),
    offrande: !!pris('offrande', false), tenace: !!pris('tenace', false),
    saigneeLibre: !!pris('saigneeLibre', false), sansCadavre: !!pris('sansCadavre', false),
    ambiance: base.ambiance || '',
  };
  function pris(champ, defaut) {
    if (a && a[champ] !== undefined) return a[champ];
    return base[champ] !== undefined ? base[champ] : defaut;
  }
  const m = motsEnObjet(d.motsBruts);
  d.garde = m.garde; d.preste = m.preste; d.percee = m.percee; d.soif = m.soif; d.cuirasse = m.cuirasse;
  d.creature = d.type === 'creature';
  d.piege = d.type === 'piege';
  d.rituel = d.type === 'rituel';
  return d;
}

export function recompiler() {
  for (const cat of [CARTES, JETONS, CREATURES_CAMPAGNE]) {
    for (const id in cat) {
      for (const alt of [null, 'A', 'B']) {
        const neuf = compiler(cat[id], alt);
        if (!neuf) continue;
        // On conserve l'objet déjà connu du moteur (les effets y sont accrochés) et on remplace ses champs.
        DEFS[neuf.cle] = DEFS[neuf.cle] ? Object.assign(DEFS[neuf.cle], neuf) : neuf;
      }
    }
  }
  if (!DEFS['?']) {
    DEFS['?'] = compiler(INCONNUE, null);
    for (let k = 0; k <= COUT_INCONNU_MAX; k++) {
      const d = compiler({ ...INCONNUE, cout: k, force: Math.max(1, Math.round(k * 0.9)), vie: Math.max(1, k) }, null);
      d.cle = '?' + k;
      DEFS['?' + k] = d;
    }
  }
}
recompiler();

export function definition(id, alt) {
  const d = DEFS[alt ? id + ':' + alt : id];
  if (!d) throw new Error('Carte inconnue : ' + id + (alt ? ' (altération ' + alt + ')' : ''));
  return d;
}

/**
 * Change des nombres sans toucher aux fichiers (utile aux simulations d'équilibrage).
 * reglages : { 'rat-porteur': { cout: 2, v: { peste: 2 }, A: { force: 3 } } }
 */
export function appliquerReglages(reglages) {
  for (const id in reglages) {
    const c = CARTES[id] || JETONS[id] || CREATURES_CAMPAGNE[id];
    if (!c) throw new Error('Carte inconnue : ' + id);
    fusionner(c, reglages[id]);
  }
  recompiler();
  function fusionner(vers, de) {
    for (const k in de) {
      if (de[k] && typeof de[k] === 'object' && !Array.isArray(de[k])) { vers[k] = { ...(vers[k] || {}) }; fusionner(vers[k], de[k]); }
      else vers[k] = de[k];
    }
  }
}

// ————— Textes —————
const NOMS_STATIQUES = [['garde', 'Garde'], ['cuirasse', 'Cuirasse'], ['preste', 'Preste'], ['percee', 'Percée'], ['soif', 'Soif']];

export function accorder(n, mot) {
  return n + ' ' + (Math.abs(n) > 1 ? mot.split(' ').map((m) => m + 's').join(' ') : mot);
}

export function remplir(texte, v) {
  return texte.replace(/\{([a-zA-Z]+)(?::([^}]+))?\}/g, (tout, nom, mot) => {
    if (!(nom in v)) throw new Error('Nombre manquant « ' + nom + ' » dans : ' + texte);
    return mot ? accorder(v[nom], mot) : String(v[nom]);
  });
}

/** Espaces insécables devant : ; ! ? » et après « : jamais une ligne qui commence par une ponctuation. */
export const espaces = (t) => t.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export function texteDefinition(d) {
  const mots = [];
  for (const [cle, nom] of NOMS_STATIQUES) if (d[cle]) mots.push(cle === 'cuirasse' ? nom + ' ' + d.cuirasse : nom);
  const entete = mots.length ? (mots[0] + (mots.length > 1 ? ', ' + mots.slice(1).join(', ') : '') + '.') : '';
  const corps = remplir(d.texteBrut, d.v);
  return espaces((entete + (entete && corps ? ' ' : '') + corps).trim());
}

/** Mots-clés présents sur la carte (statiques ou cités dans son texte), pour les infobulles et cartes.json. */
export function motsClesDe(d) {
  const t = texteDefinition(d);
  return ORDRE_MOTS.filter((m) => new RegExp('(^|[^\\p{L}])' + MOTS_CLES[m].nom + 's?([^\\p{L}]|$)', 'u').test(t));
}

// ————— Decks —————
/** « rat-porteur:A x2, malvine-orcade x1 » → [{ id, alt }, …] */
export function lireListe(texte) {
  const r = [];
  for (const m of texte.split(',')) {
    const t = m.trim();
    if (!t) continue;
    const g = /^([a-z0-9-]+)(?::([AB]))?(?:\s+x(\d+))?$/.exec(t);
    if (!g) throw new Error('Ligne de deck illisible : ' + t);
    definition(g[1], g[2] || null);
    for (let k = 0; k < Number(g[3] || 1); k++) r.push({ id: g[1], alt: g[2] || null });
  }
  return r;
}
export const DECKS_DEPART = {};
for (const classe in decksDepart) {
  const d = decksDepart[classe];
  DECKS_DEPART[classe] = { id: 'depart-' + classe, classe, nom: d.nom, style: d.style, conseil: d.conseil, cartes: lireListe(d.liste) };
}
