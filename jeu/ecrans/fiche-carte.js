// La fiche d'une carte : lire, comparer les deux altérations, choisir la finition, fabriquer, embellir. S'ouvre par-dessus n'importe quel écran.
import { ech, ico, couche, habiller, carteHTML, fiche, dire, nombre, pluriel, sons, MAT, FINITIONS } from '../outils.js';
import { S, changer } from '../etat.js';
import * as X from '../economie.js';
import { CARTES, MOTS_CLES } from '../../moteur/cartes.js';
import { motsDe } from '../duel/cartes-ui.js';
import { animerFinitions } from '../../da/finitions.js';
import { MOTS } from '../../da/carte.js';

const cendres = `<img class="mini" src="${MAT}cendres.webp" alt="Cendres">`, obole = `<img class="mini" src="${MAT}obole.webp" alt="Oboles">`;
/**
 * options : { alt, deck: { n, max, alt, poser(d), alterer(alt) }, surChange() }
 * deck : présent quand on construit un deck ; la fiche sert alors aussi à poser la carte et à choisir son altération.
 */
export function ouvrirFiche(id, { alt = null, deck = null, surChange } = {}) {
  const C = CARTES[id]; let a = deck?.alt ?? alt, f = X.finitionPortee(S(), id), arret = null;
  const c = couche(`<div class="detail ${C.classe}"></div>`, { classe: 'couche-carte', titre: C.nom, surFermer: () => arret?.() }), z = c.el.querySelector('.detail');

  function actes(s) {
    const l = [], n = X.exemplaires(s, id), max = X.maxCopies(id), possedees = X.finitions(s, id), portee = X.finitionPortee(s, id), prix = X.prixCarte(id);
    if (a && !X.alterations(s, id).includes(a)) { const m = X.moyenAlteration(s, id); if (m) l.push({ q: 'debloquer', t: m === 'oboles' ? `Débloquer ${obole}${X.prixAlteration}` : m === 'offerte' ? `Débloquer<small>${pluriel(s.offertes, 'altération offerte', 'altérations offertes')}</small>` : 'Débloquer<small>gagnée par la maîtrise</small>', non: m === 'oboles' && s.oboles < X.prixAlteration && 'Pas assez d\'Oboles' }); }
    if (n && f !== portee) { if (possedees.includes(f)) l.push({ q: 'porter', t: 'Porter cette finition' }); else if (X.prixFinition(f)) l.push({ q: 'embellir', t: `Embellir ${cendres}${X.prixFinition(f)}`, non: s.cendres < X.prixFinition(f) && 'Pas assez de Cendres' }); }
    if (n < max && !deck) l.push({ q: 'creer', t: `${n ? 'Second exemplaire' : 'Fabriquer'} ${cendres}${nombre(prix)}`, non: s.cendres < prix && `Il te manque ${nombre(prix - s.cendres)} Cendres` });
    if (deck && n) l.push(deck.n < Math.min(n, max) ? { q: 'ajouter', t: 'Mettre dans le deck' } : { q: 'retirer', t: 'Retirer du deck' });
    return l.slice(0, 2);
  }
  function dessiner() {
    const s = S(), n = X.exemplaires(s, id), k = s.cartes[id] || { p: 0 }, possedees = X.finitions(s, id), A = X.alterations(s, id), p = k.p || 0, suite = X.suivantCarte(p), niv = X.niveauCarte(p), avant = X.PROGRESSION.maitrise.niveaux[niv - 1]?.points || 0;
    arret?.(); const d = fiche(id, a), mots = motsDe(id, a), l = actes(s);
    z.innerHTML = carteHTML(d, { finition: f, presse: true }) + `<div class="detail__reglages">
      ${n ? '' : `<p class="discret centre">Tu n'as pas encore cette carte.</p>`}
      ${mots.length ? `<div class="mots">${mots.map(m => `<p class="mot">${ico(MOTS[m.id]?.icone || m.id)}<b>${ech(m.nom)}</b> ${ech(MOTS_CLES[m.id].texte)}</p>`).join('')}</div>` : ''}
      <div class="choix-alt" role="group" aria-label="Altération"><button data-alt="" aria-pressed="${!a}">${ico('moins')}<span><b>Telle quelle</b><small>${ech(fiche(id).texte) || 'Sans effet.'}</small></span></button>${['A', 'B'].map(x => `<button data-alt="${x}" aria-pressed="${a === x}"${A.includes(x) ? '' : ' class="est-fermee"'}>${ico('alteration-' + x.toLowerCase())}<span><b>${ech(C[x].nom)}${A.includes(x) ? '' : ico('verrou')}</b><small>${ech(C[x].resume)}</small></span></button>`).join('')}</div>
      <div class="choix-fin" role="group" aria-label="Finition">${Object.entries(FINITIONS).map(([q, nom]) => `<button data-fin="${q}" aria-pressed="${f === q}"${possedees.includes(q) ? '' : ' class="est-fermee"'}>${ico('finition-' + q)}<span>${nom}</span></button>`).join('')}</div>
      ${f === 'maudite' && !possedees.includes('maudite') ? '<p class="discret centre petit">La Maudite ne se fabrique pas : elle se trouve dans un Cercueil, ou se gagne à la Maîtrise 4.</p>' : ''}
      ${n || p ? `<div class="maitrise"><span>Maîtrise ${niv}</span><span class="jauge" style="--v:${suite ? Math.round(100 * (p - avant) / (suite.points - avant)) : 100}%"><i></i></span><small>${suite ? `${pluriel(suite.points - p, 'point')} avant : ${ech(suite.texte.charAt(0).toLowerCase() + suite.texte.slice(1))}` : 'Tu connais cette carte par cœur.'}</small></div>` : ''}
      ${C.ambiance ? `<p class="ambiance centre">${ech(C.ambiance)}</p>` : ''}</div>
      <div class="detail__actes">${l.map((x, i) => `<button class="bouton${i || x.non ? '' : ' bouton--flamme'}" data-q="${x.q}"${x.non ? ' disabled' : ''}><span>${x.non ? ech(x.non) : x.t}</span></button>`).join('')}<button class="bouton" data-fermer>Fermer</button></div>`;
    habiller(z); arret = animerFinitions(z);
  }
  z.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.alt !== undefined) { a = b.dataset.alt || null; if (deck && (!a || X.alterations(S(), id).includes(a))) { const non = deck.alterer(a); if (non) dire(non, { icone: 'suture' }); deck.alt = a; } dessiner(); return; }
    if (b.dataset.fin) { f = b.dataset.fin; dessiner(); return; }
    const q = b.dataset.q; if (!q) return;
    if (q === 'debloquer') { if (changer(s => X.debloquer(s, id, a))) { sons.jouer('sceau'); dire(`${C[a].nom} : débloquée`, { icone: 'suture' }); if (deck) { const non = deck.alterer(a); if (non) dire(non, { icone: 'suture' }); deck.alt = a; } } }
    else if (q === 'porter') { changer(s => X.porterFinition(s, id, f)); sons.jouer('retourne'); }
    else if (q === 'embellir') { if (changer(s => X.ameliorer(s, id, f))) { sons.jouer('pose-epique'); dire(`Finition ${FINITIONS[f]} acquise`, { icone: 'finition-' + f }); } }
    else if (q === 'creer') { if (changer(s => X.creerCarte(s, id))) { sons.jouer('pose-' + (C.rarete === 'commune' ? 'rare' : C.rarete)); dire(`${C.nom.split(',')[0]} rejoint ta collection`, { icone: 'cendres' }); } }
    else if (q === 'ajouter' || q === 'retirer') { const non = deck.poser(q === 'ajouter' ? 1 : -1); if (non) dire(non); else sons.jouer(q === 'ajouter' ? 'pose' : 'prise'); }
    surChange?.(); dessiner();
  });
  dessiner(); return c;
}
