// LAZARET, la carte. Fonctions pures : des données entrent, du HTML sort. Aucun accès au DOM.
//
//   carteHTML(donnees, { taille:'complete' })          carte lisible en entier (zoom, 260 à 340 px de large)
//   carteHTML(donnees, { taille:'main' })              carte en main ou en grille (84 à 170 px)
//   carteHTML(donnees, { taille:'table' })             stèle posée sur le plateau (52 à 120 px)
//   carteHTML(null,    { taille:'dos' })               dos de carte
//   cadavreHTML(donnees)                               ce qu'il en reste
//
// donnees : { id, nom, type:'creature'|'rituel'|'piege'|'jeton', classe, rarete, cout, force, vie, mots:['garde','cuirasse:1'],
//             texte, ambiance, alt:'A'|'B'|null, altNom }   (texte : déjà résolu par moteur.texteCarte)
// options : { taille, finition, etats:[...], largeur, aides, maux, coutBase, forceBase, vieBase, vieMax, presage, art, attrs }
//   etats : 'jouable' 'saignable' 'injouable' 'choisie' 'ciblable' 'ciblable-ennemi' 'masquee' 'voilee' 'attaque' 'eteinte' 'entravee' 'nouvelle'
//   aides et maux (table) : [{icone:'garde'}, {icone:'peste', n:2}] ; calculés depuis `mots` si absents
//   presage (table) : { meurt:true } ou { degats:3 } ; ce que donnerait l'Assaut lancé maintenant
import { icone } from './icones.js';

export const RARETES = { commune: 'Commune', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' };
export const FINITIONS = { normale: 'Normale', brillante: 'Brillante', enluminee: 'Enluminée', vivante: 'Vivante', maudite: 'Maudite' };
export const ORDRES = {
  medecins: { nom: 'Les Médecins de la peste', court: 'Médecins', de: 'des Médecins', pouvoir: 'dissequer' },
  pegre: { nom: 'La Pègre', court: 'Pègre', de: 'de la Pègre', pouvoir: 'detrousser' },
  fossoyeurs: { nom: 'Les Fossoyeurs', court: 'Fossoyeurs', de: 'des Fossoyeurs', pouvoir: 'relever' },
  lignee: { nom: 'La Lignée', court: 'Lignée', de: 'de la Lignée', pouvoir: 'boire' },
  bucher: { nom: 'Le Bûcher', court: 'Bûcher', de: 'du Bûcher', pouvoir: 'bruler' },
  neutre: { nom: 'Les Errants', court: 'Errants', de: 'des Errants', pouvoir: null },
};
export const RANGS = ['Suie', 'Mèche', 'Chandelle', 'Cierge', 'Flambeau', 'Fanal', 'Aube'];   // du plus bas au plus haut

// id du mot-clé -> nom affiché, icône, camp sur la stèle (aide à gauche, mal à droite)
export const MOTS = {
  arrivee: { nom: 'Arrivée', icone: 'arrivee' }, embuscade: { nom: 'Embuscade', icone: 'embuscade' }, trepas: { nom: 'Trépas', icone: 'trepas', cote: 'aide' },
  garde: { nom: 'Garde', icone: 'garde', cote: 'aide' }, preste: { nom: 'Preste', icone: 'preste', cote: 'aide' }, percee: { nom: 'Percée', icone: 'percee', cote: 'aide' },
  cuirasse: { nom: 'Cuirasse', icone: 'cuirasse', cote: 'aide' }, soif: { nom: 'Soif', icone: 'soif', cote: 'aide' }, exsangue: { nom: 'Exsangue', icone: 'exsangue', cote: 'aide' },
  peste: { nom: 'Peste', icone: 'peste', cote: 'mal' }, contrat: { nom: 'Contrat', icone: 'contrat', cote: 'mal' }, entrave: { nom: 'Entravée', icone: 'entrave', cote: 'mal' },
  offrande: { nom: 'Offrande', icone: 'offrande' },
};
const TYPES = { creature: 'Créature', rituel: 'Rituel', piege: 'Piège', jeton: 'Jeton', heros: 'Héros' };
const GRAS = /(Arrivée|Embuscade|Trépas|Garde|Preste|Percée|Cuirasse(?:\s\d+)?|Soif|Peste(?:\s\d+)?|Contrat|Offrande|Exsangue|Entravée|Début de manche|Fin de manche|Congédiée)(?![\wàâçéèêëîïôûùü])/g;

const REGLAGE = { art: '../art/', extension: '.webp' };
/** chemin du dossier des illustrations, vu depuis la page */
export function configurerCartes(o) { Object.assign(REGLAGE, o); }
export const cheminArt = (id, finition) => REGLAGE.art + id + (finition === 'maudite' ? '.m' : '') + REGLAGE.extension;
export const cheminProfondeur = id => REGLAGE.art + id + '.p' + REGLAGE.extension;

const ech = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** met les mots-clés en gras ; texte simple en entrée */
export const enrichir = t => ech(t).replace(GRAS, '<b>$1</b>').replace(/ ([:;!?])/g, '\u202f$1').replace(/(\d) (vies?|cartes?|dégâts?|mana|force)/g, '$1\u00a0$2');

export function nomMot(m) { const [id, n] = String(m).split(':'); const x = MOTS[id]; return x ? x.nom + (n ? ' ' + n : '') : id; }
/** texte complet d'une carte : mots-clés d'abord, puis effet (sans doublon si le moteur les a déjà écrits) */
export function texteComplet(d) {
  const mots = (d.mots || []).map(nomMot), t = d.texte || '';
  const manquants = mots.filter(m => !t.startsWith(m) && !t.includes(m + '.') && !t.includes(m + ','));
  return (manquants.length ? manquants.join(', ') + '. ' : '') + t;
}
const typeEnToutesLettres = d => (TYPES[d.type] || 'Carte') + (d.classe && d.classe !== 'neutre' ? ' ' + ORDRES[d.classe].de : d.type === 'creature' ? ' errante' : ' errant') + (d.alt ? ', altération ' + d.alt : '');
/** « Malvine Orcade, doyenne des masques » -> ['Malvine Orcade', 'doyenne des masques'] */
export const couperNom = n => { const i = String(n).indexOf(', '); return i < 0 ? [String(n), ''] : [n.slice(0, i), n.slice(i + 2)]; };
const taillNom = n => n.length > 25 ? ' est-tres-long' : n.length > 18 ? ' est-long' : '';
const chiffre = (v, base, mieuxSiPlusBas) => `<b class="${base == null || v === base ? '' : (v > base) !== !!mieuxSiPlusBas ? 'plus' : 'moins'}${String(v).length > 1 ? ' deux' : ''}">${ech(v)}</b>`;
const pion = ({ icone: i, n, nom }) => `<i class="pion" data-pion="${i}"${nom ? ` title="${ech(nom)}"` : ''}>${icone(i)}${n != null && n !== '' ? `<b>${ech(n)}</b>` : ''}</i>`;

function motsEnPions(d, cote) {
  return (d.mots || []).map(m => { const [id, n] = String(m).split(':'); return { ...MOTS[id], n, id }; }).filter(m => m.cote === cote).map(m => ({ icone: m.icone, n: m.n, nom: m.nom }));
}

/** HTML d'une carte. Voir l'en-tête du fichier. */
export function carteHTML(d, o = {}) {
  const taille = o.taille || 'complete', fin = o.finition || d?.finition || 'normale';
  const etats = (o.etats || []).map(e => ' est-' + e).join(''), attrs = o.attrs ? ' ' + o.attrs : '', larg = o.largeur ? ` style="--l:${typeof o.largeur === 'number' ? o.largeur + 'px' : o.largeur}"` : '';
  if (taille === 'dos' || !d) return `<div class="carte carte--dos r-commune${etats}"${larg}${attrs} role="img" aria-label="Carte face cachée"><div class="carte__fond"></div><span class="carte__cadre"></span></div>`;

  const cl = ORDRES[d.classe] ? d.classe : 'neutre', rar = RARETES[d.rarete] ? d.rarete : 'commune', [nom, epithete] = couperNom(d.nom), perso = d.type === 'creature' || d.type === 'jeton' && d.force != null, art = o.art || cheminArt(d.id, fin);
  const img = `<img class="carte__art" src="${ech(art)}" alt="" decoding="async" draggable="false"${o.presse ? '' : ' loading="lazy"'}>`;
  const base = `${cl} r-${rar} f-${fin} t-${d.type}${etats}`, donnees = ` data-id="${ech(d.id)}" data-finition="${fin}"${larg}${attrs}`;

  if (taille === 'table') {
    const voilee = (o.etats || []).includes('voilee'), aides = o.aides || motsEnPions(d, 'aide'), maux = o.maux || motsEnPions(d, 'mal');
    if (voilee) return `<div class="stele r-commune${etats}"${larg}${attrs} role="img" aria-label="Carte masquée, ${ech(d.cout)} mana"><span class="stele__fond"></span><span class="stele__cadre"></span><span class="stele__voile"></span><span class="carte__cout">${chiffre(d.cout)}</span></div>`;
    const lit = `${d.nom}${perso ? `, force ${d.force}, vie ${d.vie}` : ', ' + TYPES[d.type].toLowerCase()}${aides.concat(maux).map(m => ', ' + (m.nom || m.icone) + (m.n ? ' ' + m.n : '')).join('')}`;
    return `<div class="stele ${base}"${donnees} role="img" aria-label="${ech(lit)}">`
      + `<span class="stele__fond">${img}<span class="carte__eclat"></span></span><span class="stele__cadre"></span>`
      + ((o.etats || []).includes('masquee') ? `<span class="stele__voile">${icone('masquee')}</span>` : '')
      + (aides.length ? `<span class="stele__aides">${aides.slice(0, 3).map(pion).join('')}</span>` : '') + (maux.length ? `<span class="stele__maux">${maux.slice(0, 3).map(pion).join('')}</span>` : '')
      + (perso ? `<span class="carte__force">${chiffre(d.force, o.forceBase)}</span><span class="carte__vie">${chiffre(d.vie, o.vieMax != null && d.vie < o.vieMax ? o.vieMax : o.vieBase)}</span>` : `<span class="stele__genre">${icone(d.type)}</span>`)
      + (o.presage ? `<span class="stele__presage${o.presage.meurt ? ' est-fatal' : ''}">${o.presage.meurt ? icone('cadavre') : '−' + o.presage.degats}</span>` : '')
      + `</div>`;
  }

  const complet = texteComplet(d), long = complet.length, court = taille === 'complete' && d.ambiance && !epithete && long < 74;
  return `<article class="carte carte--${taille}${epithete ? ' a-epithete' : ''} ${base}"${donnees} aria-label="${ech(d.nom)}, ${typeEnToutesLettres(d).toLowerCase()}, ${RARETES[rar].toLowerCase()}, coût ${ech(d.cout)}">`
    + `<div class="carte__fond">${img}<span class="carte__eclat"></span><div class="carte__pied"><h3 class="carte__nom${taillNom(nom)}">${ech(nom)}${epithete && taille === 'complete' ? `<small>${ech(epithete)}</small>` : ''}</h3>`
    + (taille === 'complete' ? `<p class="carte__type">${typeEnToutesLettres(d)}</p><p class="carte__texte${long > 118 ? ' est-dense' : ''}">${enrichir(complet)}</p>${court ? `<p class="carte__ambiance">${ech(d.ambiance)}</p>` : ''}` : '')
    + `</div></div><span class="carte__cadre"></span><span class="carte__cout">${chiffre(d.cout, o.coutBase, true)}</span>`
    + (taille === 'complete' ? `<span class="carte__ordre">${icone(cl)}</span>` : '')
    + (perso ? `<span class="carte__force">${chiffre(d.force, o.forceBase)}</span><span class="carte__vie">${chiffre(d.vie, o.vieBase)}</span>` : `<span class="carte__genre">${icone(d.type === 'jeton' ? 'bourse' : d.type)}</span>`)
    + (d.alt ? `<span class="carte__alteration">${icone('alteration-' + d.alt.toLowerCase())}</span>` : '')
    + `</article>`;
}

/** fiche : la carte en petit, son texte à côté en taille lisible. Pour les choix sur téléphone (pioche, récompenses, altérations). */
export function ficheHTML(d, o = {}) {
  const [nom, epithete] = couperNom(d.nom), balise = o.balise || 'button';
  return `<${balise} class="fiche ${ORDRES[d.classe] ? d.classe : 'neutre'}${(o.etats || []).map(e => ' est-' + e).join('')}" data-id="${ech(d.id)}"${o.attrs ? ' ' + o.attrs : ''}>${carteHTML(d, { ...o, taille: 'main', etats: [], attrs: '' })}`
    + `<span class="fiche__texte"><b class="fiche__nom">${ech(nom)}</b>${epithete ? `<i class="fiche__epithete">${ech(epithete)}</i>` : ''}<span class="fiche__type">${typeEnToutesLettres(d)}</span><span class="fiche__effet">${enrichir(texteComplet(d)) || `<i>${ech(d.ambiance || '')}</i>`}</span></span></${balise}>`;
}

/** le cadavre d'une créature, au fond de sa fosse : plus de cadre, plus de chiffres */
export function cadavreHTML(d, o = {}) {
  const etats = (o.etats || []).map(e => ' est-' + e).join('');
  return `<div class="cadavre${etats}" data-id="${ech(d.id)}"${o.attrs ? ' ' + o.attrs : ''} role="img" aria-label="Cadavre : ${ech(d.nom)}"><img class="carte__art" src="${ech(o.art || cheminArt(d.id))}" alt="" decoding="async" draggable="false"><span class="cadavre__marque">${icone('cadavre')}</span></div>`;
}
