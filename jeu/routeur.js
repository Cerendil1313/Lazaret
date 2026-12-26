// LAZARET — le passage d'un écran à l'autre, et le bouton retour du téléphone.
// Un écran est un module : export default async function (racine, params) → { fermer?() } ; il dessine dans `racine`.
//   aller('collection', { … })      retour()      maison()      const libre = surRetour(f)   (f est appelée au lieu de quitter l'écran)
const pile = [], gardes = []; let racine, ecrans, courant = null, jeton = 0, histoire = true, force = false, attenteRetour = 0, base = false, surSortie = null;
export const ecoutes = new Set();                 // f(nom) à chaque écran affiché
export const ici = () => pile[pile.length - 1] || null;

/** quitter : appelée quand on recule depuis l'accueil (un second retour quitte la page) */
export function demarrerRouteur(el, table, quitter) {
  racine = el; ecrans = table; surSortie = quitter;
  try { history.replaceState({ laz: 1 }, ''); } catch { histoire = false; }
  // Une entrée de garde derrière l'accueil : le retour y ferme une fiche au lieu de quitter la page. Posée pendant un geste, sinon Chrome la saute.
  addEventListener('click', () => { if (!histoire) return; try { if (history.state?.laz === 0) history.pushState({ laz: 1 }, ''); else if (!base && pile.length === 1) { history.replaceState({ laz: 0 }, ''); history.pushState({ laz: 1 }, ''); } base = true; } catch { histoire = false; } }, true);
  // Un écran qui garde le retour (fiche ouverte, duel) : on remet d'abord l'historique en place, puis on le prévient. Jamais deux voyages en même temps.
  let garde = null; const prevenir = () => { clearTimeout(attenteRetour); const g = garde; garde = null; g?.(); };
  addEventListener('popstate', e => {
    const n = e.state?.laz ?? 1; if (n === pile.length) { if (garde) prevenir(); return; } clearTimeout(attenteRetour);
    if (n > pile.length) { history.go(pile.length - n); return; }                     // bouton « suivant » : il n'y a rien devant
    if (!force && gardes.length) { garde = gardes[gardes.length - 1]; attenteRetour = setTimeout(prevenir, 300); history.go(pile.length - n); return; }
    if (n === 0) { surSortie?.(); return; }
    force = false; pile.length = n; montrer();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && gardes.length) gardes[gardes.length - 1](); });
}
export async function aller(nom, params = {}, { remplacer = false } = {}) {
  if (remplacer && pile.length) pile[pile.length - 1] = { nom, params };
  else { pile.push({ nom, params }); if (histoire && pile.length > 1) try { history.pushState({ laz: pile.length }, ''); } catch { histoire = false; } }
  return montrer();
}
export function retour() {
  if (pile.length <= 1) return aller('accueil', {}, { remplacer: true });
  reculer(pile.length - 1);
}
/** retourne à l'accueil en vidant la pile */
export function maison() { if (pile.length <= 1) return aller('accueil', {}, { remplacer: true }); pile[0] = { nom: 'accueil', params: {} }; reculer(1); }
function reculer(n) {
  const manuel = () => { force = false; if (pile.length > n) { pile.length = n; montrer(); } };
  if (!histoire) return manuel(); force = true; const pas = n - pile.length; try { history.go(pas); } catch { return manuel(); } clearTimeout(attenteRetour); attenteRetour = setTimeout(manuel, 400);
}
/** intercepte le retour (couche ouverte, duel en cours) ; renvoie une fonction qui rend la main */
export function surRetour(f) { gardes.push(f); return () => { const i = gardes.indexOf(f); if (i >= 0) gardes.splice(i, 1); }; }
/** redessine l'écran en cours */
export const redessiner = () => montrer();

async function montrer() {
  const e = pile[pile.length - 1], n = ++jeton, scene = document.createElement('div'); scene.className = 'scene';
  try {
    const m = await ecrans[e.nom](); if (n !== jeton) return;
    const ancien = courant; courant = null; try { ancien?.fermer?.(); } catch (x) { console.error(x); } gardes.length = 0; document.querySelectorAll('.couche-app').forEach(x => x.remove());
    racine.replaceChildren(scene); racine.dataset.ecran = e.nom; scrollTo(0, 0); const r = await m.default(scene, e.params || {});
    if (n !== jeton) { r?.fermer?.(); return; } courant = r || {}; for (const f of ecoutes) f(e.nom, e.params);
  } catch (x) {
    console.error(x); if (n !== jeton) return;
    scene.innerHTML = `<main class="ecran panne"><p class="titre-3">Cette porte refuse de s'ouvrir.</p><p class="discret">Vérifie ta connexion, puis réessaie.</p><button class="bouton bouton--flamme" data-encore>Réessayer</button><button class="lien" data-maison>Retour à l'accueil</button></main>`;
    racine.replaceChildren(scene); scene.querySelector('[data-encore]').onclick = () => montrer(); scene.querySelector('[data-maison]').onclick = () => { if (e.nom === 'accueil') location.reload(); else maison(); };
  }
}
