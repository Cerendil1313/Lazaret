// LAZARET — fil de réflexion des robots (Web Worker) ; `repondre` sert aussi de secours dans la page.
import { choisir } from '../../moteur/robots.js';
let speciaux = null;
export async function repondre(m) {
  if (m.etat?.rencontre || m.etat?.mods) speciaux ||= await Promise.all(['campagne', 'descente'].map(f => import('../../moteur/' + f + '.js').catch(() => ({})))).then(l => Object.assign({}, ...l));
  if (m.t === 'choisir') { const f = m.etat.rencontre && speciaux?.choisirRencontre; return f ? f(m.etat, m.j, { niveau: m.niveau }) : choisir(m.etat, m.j, { niveau: m.niveau }); }
  if (m.t === 'autopsie') { const { autopsie } = await import('../../moteur/autopsie.js'); return autopsie(m); }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async e => { let r; try { r = { r: await repondre(e.data) }; } catch (x) { r = { panne: true, message: String(x) }; } self.postMessage({ n: e.data.n, ...r }); };
