// Le classement : ma place, puis les meilleurs.
import { ech, ico, poser, decor, barre, srcPortrait, pluriel, MAT } from '../outils.js';
import { ligne } from '../etat.js';
import { nomRang, imageRang, suiteRang, pointsRang } from '../rangs.js';
import { retour } from '../routeur.js';
import { RANGS } from '../../da/carte.js';

export default async function (el) {
  const j = ligne.joueur, lp = j?.lp || 0;
  poser(el, `<main class="ecran classement"><div class="decor decor--sombre"></div>${barre('Classement')}<div class="colonne">
    <div class="rang-carte bande"><img src="${MAT}${imageRang(lp)}.webp" alt=""><span><b>${nomRang(lp)}</b><span class="jauge" style="--v:${pointsRang(lp)}%;display:block"><i></i></span><small>${pointsRang(lp)} LP. ${suiteRang(lp)}</small></span></div>
    <p class="echelle" aria-label="Les sept rangs">${RANGS.map((r, i) => `<span${imageRang(lp) === 'rang-' + (i + 1) ? ' class="est-ici"' : ''}><img src="${MAT}rang-${i + 1}.webp" alt="">${r}</span>`).join('')}</p>
    <h2 class="intertitre">Les premiers<small data-total></small></h2><div class="podium" data-liste><p class="discret">On relit le registre.</p></div></div></main>`);
  const fin = decor(el.querySelector('.decor'), 'decor-collection'), z = el.querySelector('[data-liste]'); el.querySelector('[data-retour]').onclick = () => retour(); el.querySelector('.est-ici')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  try {
    const r = await ligne.serveur.classement(50); if (!el.isConnected) return { fermer: fin };
    el.querySelector('[data-total]').textContent = r.ma_place ? `Tu es ${r.ma_place === 1 ? 'en tête' : r.ma_place + 'e'} sur ${r.total}.` : r.total ? `${r.total} joueurs classés. Joue un match pour entrer.` : '';
    poser(z, r.liste.map(x => `<div class="place${x.moi ? ' est-moi' : ''}"><b>${x.place}</b><img class="place__portrait" src="${srcPortrait(/^heros-[a-z]+(\.m)?$/.test(x.vitrine?.portrait || '') ? x.vitrine.portrait : 'heros-medecins')}" alt=""><span><b>${ech(x.pseudo)}</b><small>${pluriel(x.victoires, 'victoire')} sur ${x.parties}</small></span><span class="place__rang"><img src="${MAT}${imageRang(x.lp)}.webp" alt=""><small>${nomRang(x.lp)}<br>${pointsRang(x.lp)} LP</small></span></div>`).join('') || `<p class="discret">Personne encore. La première place est libre.</p>`);
  } catch { z.innerHTML = `<p class="discret">${ico('reseau')} Le registre ne répond pas. Réessaie plus tard.</p>`; }
  return { fermer: fin };
}
