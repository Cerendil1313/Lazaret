// La collection, et la construction d'un deck quand params.deck est donné. Même grille dans les deux cas.
// params : { classe?, deck?: { id?, nom, classe, cartes } }
import { ech, ico, poser, habiller, decor, avoir, couche, demander, dire, nombre, carteHTML, couperNom, fiche, sons, CLASSE, ART } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import * as D from '../decks.js';
import { ouvrirFiche } from './fiche-carte.js';
import { retour, surRetour } from '../routeur.js';
import { CARTES } from '../../moteur/cartes.js';
import { RARETES, ORDRES } from '../../da/carte.js';

const memoire = { classe: null, cout: null, rarete: null, miennes: false, belles: false, mot: '' };   // les filtres restent d'une visite à l'autre
const COUTS = [['', 'Tous'], [0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7 et plus']];

export default function (el, p) {
  const E = p.deck ? { id: p.deck.id || null, nom: p.deck.nom, classe: p.deck.classe, l: D.grouper(p.deck.cartes) } : null, F = memoire, ordres = E ? [E.classe, 'neutre'] : Object.keys(ORDRES); let depart = E && JSON.stringify([E.nom, E.l]), grand = true;
  let classe = E ? E.classe : ordres.includes(p.classe || F.classe) ? p.classe || F.classe : X.deckChoisi(S())?.classe || 'medecins'; if (E) { F.mot = ''; F.belles = false; }
  poser(el, `<main class="ecran atelier${E ? ' est-deck' : ''}"><div class="decor decor--sombre"></div>
    <header class="barre"><button class="rond" aria-label="Retour" data-retour>${ico('retour')}</button><h1 class="barre__titre">${E ? 'Ton deck' : 'Collection'}</h1><span data-avoirs></span><button class="rond" aria-label="Chercher une carte" data-chercher>${ico('chercher')}</button></header>
    <div class="recherche-carte bande" hidden><input type="search" placeholder="Nom, mot-clé ou effet" aria-label="Chercher une carte" autocomplete="off" enterkeyhint="search"><button class="rond" aria-label="Effacer" data-effacer>${ico('fermer')}</button></div>
    <div class="onglets bande" role="tablist">${ordres.map(o => `<button class="onglet ${o}" role="tab" data-ordre="${o}" aria-label="${ech(CLASSE(o).nom)}">${ico(o)}</button>`).join('')}</div>
    <div class="filtres"><button class="puce" data-f="cout">${ico('filtre')}<span></span></button><button class="puce" data-f="rarete">${ico('rare')}<span></span></button><button class="puce" data-f="miennes">${ico('coche')}Que j'ai</button>${E ? '' : `<button class="puce" data-f="belles">${ico('finition-enluminee')}Finitions</button>`}</div>
    <div class="atelier__corps"><section class="grille" aria-label="Cartes"></section>${E ? '<section class="tiroir" aria-label="Ton deck"></section>' : ''}</div></main>`);
  const $ = q => el.querySelector(q), fin = decor($('.decor'), 'decor-collection'), grille = $('.grille'), tiroir = $('.tiroir'), champ = $('.recherche-carte input');

  // ————— grille —————
  const garde = id => { const s = S(), c = CARTES[id]; if (F.mot) { const t = (c.nom + ' ' + fiche(id).texte + ' ' + (c.A?.nom || '') + ' ' + (c.B?.nom || '')).toLowerCase(); if (!t.includes(F.mot.toLowerCase())) return false; } else if (c.classe !== classe) return false; if (E && c.classe !== E.classe && c.classe !== 'neutre') return false;
    return (F.cout === null || (F.cout === 7 ? c.cout >= 7 : c.cout === F.cout)) && (!F.rarete || c.rarete === F.rarete) && (!F.miennes || X.exemplaires(s, id) > 0) && (!F.belles || (s.cartes[id]?.f || []).length > 0); };
  const pied = id => { const s = S(), n = X.exemplaires(s, id), max = X.maxCopies(id), f = X.finitionPortee(s, id), pris = E?.l.find(x => x.id === id)?.n || 0, du = !E && s.cartes[id]?.d > 0; return !n ? `${ico('cendres')}${nombre(X.prixCarte(id))}` : `${E ? `${pris} sur ${Math.min(n, max)}` : '×' + n}${f !== 'normale' ? ico('finition-' + f) : ''}${du ? `<i class="avis">!</i>` : ''}`; };
  const classes = id => { const n = X.exemplaires(S(), id), pris = E?.l.find(x => x.id === id)?.n || 0; return `case-carte${n ? '' : ' est-absente'}${E && n && pris >= Math.min(n, X.maxCopies(id)) ? ' est-pleine' : ''}`; };
  function dessinerGrille() {
    F.classe = E ? F.classe : classe; const ids = Object.keys(CARTES).filter(garde).sort((a, b) => (F.mot ? ordres.indexOf(CARTES[a].classe) - ordres.indexOf(CARTES[b].classe) : 0) || D.parCout(a, b));
    grille.innerHTML = ids.map(id => `<button class="${classes(id)}" data-carte="${id}">${carteHTML(fiche(id, E?.l.find(x => x.id === id)?.alt || null), { taille: 'main', finition: X.finitionPortee(S(), id) })}<span class="case-carte__pied">${pied(id)}</span></button>`).join('') || `<p class="grille__vide discret">${F.mot ? 'Aucune carte ne porte ces mots.' : 'Aucune carte ici avec ces filtres.'}</p>`;
    habiller(grille); el.querySelectorAll('[data-ordre]').forEach(b => b.setAttribute('aria-selected', !F.mot && b.dataset.ordre === classe));
    $('[data-f=cout] span').textContent = F.cout === null ? 'Coût' : F.cout === 7 ? 'Coût 7+' : 'Coût ' + F.cout; $('[data-f=rarete] span').textContent = F.rarete ? RARETES[F.rarete] : 'Rareté';
    for (const [k, v] of [['cout', F.cout !== null], ['rarete', !!F.rarete], ['miennes', F.miennes], ['belles', F.belles]]) $(`[data-f=${k}]`)?.setAttribute('aria-pressed', v); avoirs();
  }
  function rafraichir(id) { const b = grille.querySelector(`[data-carte="${id}"]`); if (b) { b.className = classes(id); b.querySelector('.case-carte__pied').innerHTML = pied(id); } }
  const avoirs = () => { $('[data-avoirs]').innerHTML = avoir('cendres', S().cendres); };

  // ————— tiroir du deck —————
  function dessinerTiroir() {
    if (!E) return; const R = D.resume(E.l), haut = Math.max(1, ...R.courbe), pb = R.total === 30 ? D.problemes(S(), { classe: E.classe, cartes: D.degrouper(E.l) }) : [], y = tiroir.querySelector('.liste')?.scrollTop || 0;
    poser(tiroir, `<button class="tiroir__poignee" aria-label="${grand ? 'Réduire' : 'Agrandir'} le deck" data-poignee></button>
      <div class="deck-tete"><button class="deck-tete__nom" data-nommer aria-label="Renommer"><h2>${ech(E.nom)}</h2></button><span class="deck-tete__compte">${R.total}<small>/30</small></span></div>
      <div class="deck-bilan"><div class="quota" aria-label="Légendaires : ${R.legendaires} sur 3"><span>Légendaires</span>${[0, 1, 2].map(i => ico('legendaire', { classe: i < R.legendaires ? 'est-pris' : '' })).join('')}</div><div class="courbe" role="img" aria-label="Courbe de mana">${R.courbe.map((n, i) => `<i style="--v:${n / haut}" data-c="${i === 6 ? '7+' : i ? i + 1 : '0-1'}" data-n="${n || ''}"></i>`).join('')}</div><div class="quota" aria-label="Altérées : ${R.alterees} sur 6"><span>Altérées</span>${[0, 1, 2, 3, 4, 5].map(i => ico('suture', { classe: i < R.alterees ? 'est-pris' : '' })).join('')}</div></div>
      <div class="liste">${pb.map(t => `<p class="alerte">${ico('info')}${ech(t)}</p>`).join('')}${E.l.map(x => { const c = fiche(x.id, x.alt); return `<div class="ligne-carte r-${c.rarete} ${c.classe}" data-id="${x.id}" role="button" tabindex="0" aria-label="Retirer ${ech(c.nom)}"><img src="${ART}${x.id}.webp" alt="" loading="lazy"><span class="ligne-carte__cout">${c.cout}</span><span class="ligne-carte__nom">${ico(c.rarete)}${ech(couperNom(c.nom)[0])}</span><button class="ligne-carte__alt${x.alt ? '' : ' est-vide'}" data-alterer="${x.id}" aria-label="Altération de ${ech(c.nom)}">${x.alt ? ico('alteration-' + x.alt.toLowerCase()) : '+'}</button><span class="ligne-carte__n">×${x.n}</span></div>`; }).join('') || '<p class="discret centre">Touche une carte pour l\'ajouter. Garde le doigt dessus pour la lire.</p>'}</div>
      <div class="tiroir__actes"><button class="bouton bouton--flamme" data-garder>Enregistrer</button><button class="bouton" data-plus aria-label="Autres actions">Plus</button></div>`);
    tiroir.querySelector('.liste').scrollTop = y; $('.atelier__corps').classList.toggle('est-replie', !grand);
  }
  const poserCarte = (id, n) => { if (n > 0) { const non = D.refusAjout(S(), E.l, id); if (non) return non; const x = E.l.find(y => y.id === id); if (x) x.n++; else { E.l.push({ id, n: 1, alt: null }); E.l.sort((a, b) => D.parCout(a.id, b.id)); } } else { const x = E.l.find(y => y.id === id); if (!x) return null; if (--x.n <= 0) E.l.splice(E.l.indexOf(x), 1); } dessinerTiroir(); rafraichir(id); return null; };
  const alterer = (id, alt) => { const x = E.l.find(y => y.id === id); if (!x) return null; if (alt && !x.alt && D.resume(E.l).alterees >= 6) return 'Six cartes altérées au plus'; x.alt = alt; dessinerTiroir(); dessinerGrille(); return null; };
  const lire = id => ouvrirFiche(id, { deck: E && { get n() { return E.l.find(x => x.id === id)?.n || 0; }, max: X.maxCopies(id), alt: E.l.find(x => x.id === id)?.alt || null, poser: n => poserCarte(id, n), alterer: a => alterer(id, a) }, surChange: () => { rafraichir(id); avoirs(); dessinerTiroir(); } });

  // ————— gestes —————
  let long = 0, lu = false, x0 = 0, y0 = 0;
  el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-carte], .ligne-carte'); lu = false; clearTimeout(long); if (!b || e.target.closest('.ligne-carte__alt')) return; x0 = e.clientX; y0 = e.clientY; long = setTimeout(() => { lu = true; navigator.vibrate?.(8); lire(b.dataset.carte || b.dataset.id); }, 420); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 9) clearTimeout(long); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => clearTimeout(long));
  el.addEventListener('contextmenu', e => { if (e.target.closest('[data-carte], .ligne-carte')) e.preventDefault(); });
  el.onclick = e => {
    if (lu) { lu = false; return; } const t = e.target, q = s => t.closest(s); let b;
    if (q('[data-retour]')) return sortir();
    if (q('[data-chercher]')) { const z = $('.recherche-carte'); z.hidden = !z.hidden; if (z.hidden) { F.mot = champ.value = ''; dessinerGrille(); } else champ.focus(); return; }
    if (q('[data-effacer]')) { F.mot = champ.value = ''; $('.recherche-carte').hidden = true; return dessinerGrille(); }
    if ((b = q('[data-ordre]'))) { classe = b.dataset.ordre; F.mot = champ.value = ''; $('.recherche-carte').hidden = true; grille.scrollTop = 0; return dessinerGrille(); }
    if ((b = q('[data-f]'))) return filtrer(b.dataset.f);
    if ((b = q('[data-carte]'))) { const id = b.dataset.carte; if (!E || !X.exemplaires(S(), id)) return lire(id); const non = poserCarte(id, 1); if (non) dire(non); else sons.jouer('pose', { volume: .7 }); return; }
    if ((b = q('[data-alterer]'))) return lire(b.dataset.alterer);
    if ((b = q('.ligne-carte'))) { poserCarte(b.dataset.id, -1); sons.jouer('prise', { volume: .7 }); return; }
    if (q('[data-poignee]')) { grand = !grand; return dessinerTiroir(); } if (q('[data-nommer]')) return nommer(); if (q('[data-garder]')) return garder(); if (q('[data-plus]')) return plus();
  };
  champ.oninput = () => { F.mot = champ.value.trim(); grille.scrollTop = 0; dessinerGrille(); };
  function filtrer(k) {
    if (k === 'miennes' || k === 'belles') { F[k] = !F[k]; return dessinerGrille(); }
    const l = k === 'cout' ? COUTS : [['', 'Toutes'], ...Object.entries(RARETES)], v = k === 'cout' ? F.cout ?? '' : F.rarete || '';
    const c = couche(`<div class="panneau choix-filtre"><h2 class="titre-3">${k === 'cout' ? 'Coût en mana' : 'Rareté'}</h2><div class="choix-filtre__grille est-${k}">${l.map(([x, n]) => `<button class="puce" data-v="${x}" aria-pressed="${x === v}">${k === 'rarete' && x ? ico(x) : ''}${n}</button>`).join('')}</div></div>`, { titre: 'Filtrer' });
    c.el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const x = b.dataset.v; if (k === 'cout') F.cout = x === '' ? null : +x; else F.rarete = x || null; c.fermer(); dessinerGrille(); };
  }

  // ————— enregistrer, nommer, partager —————
  const change = () => E && JSON.stringify([E.nom, E.l]) !== depart;
  function enregistrer() { const d = { nom: E.nom, classe: E.classe, cartes: D.degrouper(E.l) }; changer(s => { const x = s.decks.find(y => y.id === E.id); if (x) { Object.assign(x, d); delete x.depart; } else { E.id = X.nouvelId(s); s.decks.push({ id: E.id, ...d }); } if (!D.problemes(s, d).length) s.deck = E.id; }); depart = JSON.stringify([E.nom, E.l]); return D.problemes(S(), d); }
  function garder() { const pb = enregistrer(); sons.jouer('sceau'); dire(pb.length ? 'Enregistré. ' + pb[0] : `${E.nom} est prêt`, { icone: pb.length ? 'info' : 'deck' }); quitter(); }
  let rendre = null; const quitter = () => { rendre?.(); rendre = null; retour(); };
  async function sortir() { if (!change()) return quitter(); if (await demander({ titre: 'Garder ce deck ?', texte: `${D.resume(E.l).total} cartes sur 30.`, oui: 'Enregistrer', non: 'Oublier les changements' })) return garder(); quitter(); }
  function nommer() { const c = couche(`<form class="panneau question"><h2 class="titre-3">Nom du deck</h2><input class="champ" maxlength="28" value="${ech(E.nom)}" aria-label="Nom du deck" autocomplete="off"><button class="bouton bouton--flamme">Valider</button><button type="button" class="lien" data-fermer>Annuler</button></form>`, { titre: 'Nom du deck' }), i = c.el.querySelector('input'); i.focus(); i.select(); c.el.querySelector('form').onsubmit = e => { e.preventDefault(); E.nom = i.value.trim() || E.nom; c.fermer(); dessinerTiroir(); }; }
  function plus() {
    const c = couche(`<div class="panneau menu-duel"><h2 class="titre-3">${ech(E.nom)}</h2><button class="bouton" data-m="completer">Compléter pour moi</button><button class="bouton" data-m="code">Copier le code</button><button class="bouton" data-m="vider">Vider le deck</button><button class="lien" data-fermer>Fermer</button></div>`, { titre: 'Actions du deck' });
    c.el.onclick = async e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; c.fermer(); if (m === 'completer') { const av = D.resume(E.l).total; E.l = D.completer(S(), E.classe, E.l); const n = D.resume(E.l).total - av; dire(n ? `${n} cartes ajoutées` : 'Rien à ajouter', { icone: 'deck' }); } else if (m === 'vider') E.l = []; else { await copier(D.versCode({ nom: E.nom, classe: E.classe, cartes: D.degrouper(E.l) })); return; } dessinerTiroir(); dessinerGrille(); };
  }
  if (E) rendre = surRetour(() => sortir());
  dessinerGrille(); dessinerTiroir();
  if (!E && p.carte) lire(p.carte);
  return { fermer: fin };
}
export async function copier(t, dit = 'Code copié : envoie-le à qui tu veux') {
  try { await navigator.clipboard.writeText(t); dire(dit, { icone: 'coche' }); } catch { const c = couche(`<div class="panneau question"><h2 class="titre-3">À copier</h2><textarea class="champ" rows="6" readonly>${ech(t)}</textarea><button class="bouton bouton--flamme" data-fermer>Fermer</button></div>`, { titre: 'À copier' }); c.el.querySelector('textarea').select(); }
}
