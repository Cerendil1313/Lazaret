// Le profil : qui l'on est, la maîtrise de chaque ordre, les succès, les parures.
import { ech, ico, poser, decor, barre, avoir, dire, nombre, pluriel, sons, srcPortrait, portrait, demander, CLASSE, MAT } from '../outils.js';
import { S, changer, ligne } from '../etat.js';
import * as X from '../economie.js';
import { nomRang, imageRang } from '../rangs.js';
import { dosDe, imageLanterne, teinteLanterne } from '../parures.js';
import { montrerVitrine } from '../connexion.js';
import { primes, nomCercueil } from './quetes.js';
import { aller, retour } from '../routeur.js';

const ONGLETS = [['ordres', 'Ordres'], ['parures', 'Parures'], ['succes', 'Succès'], ['registre', 'Registre']]; let onglet = 'ordres';
const COMMENT = { 'dos-catalogue': 'Possède les 100 cartes', 'dos-saison': 'Finis une saison au rang Aube', 'lanterne-aube': 'Vaincs le Patient Zéro' };
export default function (el, p) {
  if (p.onglet) onglet = p.onglet;
  const dessiner = () => {
    const s = S(), c = X.deckChoisi(s).classe, j = ligne.joueur, C = s.compteurs, y = scrollY;
    const corps = {
      ordres: () => X.CLASSES_JOUABLES.map(k => { const n = s.maitrise[k] || 0, niv = X.niveauClasse(n), suite = X.suivantClasse(n), av = X.PROGRESSION.maitriseDeClasse.niveaux.filter(x => x.points <= n).at(-1)?.points || 0, g = suite && X.gainPalier(k, suite.gain); return `<section class="deck-choisi ordre-maitrise ${k}"><img src="${srcPortrait(portrait(k, s))}" alt=""><span><b>${ech(CLASSE(k).nom)}</b><small>${n ? `Niveau ${niv}, ${pluriel(s.victoiresParClasse[k] || 0, 'victoire')}` : 'Pas encore joué'}</small><span class="jauge" style="--v:${suite ? Math.round(100 * (n - av) / (suite.points - av)) : 100}%"><i></i></span><small class="discret">${suite ? `Niveau ${suite.niveau} dans ${pluriel(suite.points - n, 'point')} : ${ech(nomCercueil(g) || X.cosmetique(g)?.nom || '')}` : 'Tout est gagné.'}</small></span></section>`; }).join('') + `<p class="discret petit">1 point par partie, 3 par victoire.</p>`,
      parures: () => [['dos', 'Dos de cartes', "On les voit au face-à-face et à l'ouverture d'un Cercueil."], ['lanterne', 'Lanternes', 'La tienne éclaire tes duels.'], ['portrait', 'Portraits', 'La version Maudite de chaque héros. Touche-la encore pour revenir à l\'original.']].map(([g, t, d]) => `<h2 class="intertitre">${t}<small>${d}</small></h2><div class="parures est-${g}">${X.COSMETIQUES.filter(x => x.genre === g).map(x => { const a = X.aCosmetique(s, x.id), porte = g === 'portrait' ? !!s.cosmetiques.portraits[x.classe] : s.cosmetiques[g] === x.id; return `<button class="parure${porte ? ' est-portee-ici' : ''}${a ? '' : ' est-fermee'}" data-parure="${x.id}">${g === 'dos' ? `<i style="${dosDe(x.id)}"></i>` : g === 'lanterne' ? `<img src="${imageLanterne(x.id)}" style="filter:${teinteLanterne(x.id)}" alt="">` : `<img src="${srcPortrait('heros-' + x.classe + '.m')}" alt="">`}<b>${ech(g === 'portrait' ? CLASSE(x.classe).court : x.nom)}</b><small>${porte ? 'Porté' : a ? 'À toi' : x.prix ? `<img class="mini" src="${MAT}obole.webp" alt="Oboles">${nombre(x.prix)}` : COMMENT[x.id] || 'À gagner'}</small></button>`; }).join('')}</div>`).join(''),
      succes: () => { const faits = X.SUCCES.filter(x => s.succes[x.id]).length; return `<p class="discret">${faits} sur ${X.SUCCES.length}</p><div class="quetes">${[...X.SUCCES].sort((a, b) => (s.succes[a.id] ? 1 : 0) - (s.succes[b.id] ? 1 : 0)).map(x => { const v = Math.max(0, Math.min(x.but, X.valeurCompteur(s, x.compteur))), f = s.succes[x.id]; return `<div class="quete${f ? ' est-payee' : ''}"><b>${ech(x.nom)}</b><span>${f ? ico('coche') : primes(x)}</span><small class="quete__texte">${ech(x.texte)}${!f && x.but > 1 ? `, ${nombre(v)} sur ${nombre(x.but)}` : ''}</small>${!f && x.but > 1 ? `<span class="jauge" style="--v:${Math.round(100 * v / x.but)}%"><i></i></span>` : ''}</div>`; }).join('')}</div>`; },
      registre: () => `<dl class="registre">${[['Parties jouées', C.parties], ['Victoires', C.victoires], ['Matchs classés gagnés', C.victoiresClassees], ['Rencontres vaincues', C.rencontres], ['Étage le plus bas', C.etages], ['Créatures tuées', C.tuees], ['Cadavres retirés', C.cadavresRetires], ['Cadavres enterrés', C.cadavresEnterres], ['Assauts lancés', C.assauts], ['Dégâts aux héros', C.degatsHeros], ['Saignées', C.saignees], ['Pièges déclenchés', C.pieges], ['Cartes possédées', X.valeurCompteur(s, 'cartesUniques') + ' sur 100'], ['Altérations débloquées', X.valeurCompteur(s, 'alterations')], ['Cercueils ouverts', s.ouverts]].map(([t, n]) => `<div><dt>${t}</dt><dd>${typeof n === 'string' ? n : nombre(n || 0)}</dd></div>`).join('')}</dl>`,
    };
    poser(el, `<main class="ecran profil"><div class="decor decor--sombre"></div>${barre('Profil', avoir('obole', s.oboles))}<div class="colonne">
      <section class="carte-visite ${c}"><span class="medaillon" style="--h:92px"><img src="${srcPortrait(portrait(c, s))}" alt=""></span><div><h2>${ech(j?.pseudo || 'Sans nom')}</h2><p class="discret">${j ? nomRang(j.lp) + ', ' + pluriel(j.victoires, 'victoire classée', 'victoires classées') : pluriel(C.victoires || 0, 'victoire')}</p>${ligne.etat === 'compte' ? '<button class="lien" data-va="compte">Entrer en ligne</button>' : j ? '<button class="lien" data-va="compte">Mon compte</button>' : ''}</div>${j ? `<button class="rond rond--rang" data-va="classement" aria-label="Classement"><img src="${MAT}${imageRang(j.lp)}.webp" alt=""></button>` : ''}</section>
      <div class="onglets bande" role="tablist">${ONGLETS.map(([k, t]) => `<button class="onglet onglet--mot" role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${t}</button>`).join('')}</div>${corps[onglet]()}</div></main>`); fin?.(); fin = decor(el.querySelector('.decor'), 'decor-collection'); scrollTo(0, y);
  };
  let fin = null; dessiner(); ligne.ecoutes.add(dessiner);
  el.onclick = async e => {
    const q = s => e.target.closest(s); if (q('[data-retour]')) return retour(); if (q('[data-va]')) return aller(q('[data-va]').dataset.va); if (q('[data-onglet]')) { onglet = q('[data-onglet]').dataset.onglet; return dessiner(); }
    const b = q('[data-parure]'); if (!b) return; const id = b.dataset.parure, x = X.cosmetique(id), s = S();
    if (X.aCosmetique(s, id)) { changer(s => X.porter(s, id)); sons.jouer('retourne'); montrerVitrine(); return dessiner(); } if (!x.prix) return dire(COMMENT[id] || 'Cela se gagne', { icone: 'verrou' });
    if (s.oboles < x.prix) return dire(`Il te manque ${nombre(x.prix - s.oboles)} Oboles`, { icone: 'obole' }); const nom = x.genre === 'portrait' ? `Portrait maudit, ${CLASSE(x.classe).court}` : x.nom;
    if (await demander({ titre: nom, texte: `${nombre(x.prix)} Oboles. Aucun effet sur le jeu, seulement sur les regards.`, oui: 'Acheter', non: 'Pas maintenant' }) && changer(s => X.acheterCosmetique(s, id))) { sons.jouer('obole'); dire(`${nom} : à toi`, { icone: 'coche' }); montrerVitrine(); dessiner(); }
  };
  return { fermer() { fin?.(); ligne.ecoutes.delete(dessiner); } };
}
