// LAZARET — meneurs de partie. L'écran de duel ne connaît que cette forme :
//   { etat, moi, attendus, aMoi, proposer(action), abandonner(), pret(), sur(nom, f), config }
//   évènements : 'coup' ({j, action, evenements, etat}), 'attente' (attendus), 'fini' ({vainqueur, raison, bilan})
// PartieEnLigne (jeu/reseau/commun.js) a la même forme ; PartieLocale fait jouer un robot.
import { creerPartie, jouer, joueursAttendus, actionParDefaut, empreinte, estLegale } from '../../moteur/moteur.js';
import { Emetteur } from '../reseau/commun.js';
export const moteurReseau = { creerPartie, jouer, joueursAttendus, actionParDefaut, empreinte, estLegale };

/** réfléchit dans un fil à part quand c'est possible, pour ne jamais figer l'image */
export class Cerveau {
  constructor(url = new URL('./cerveau.js', import.meta.url)) { this.n = 0; this.att = new Map(); try { this.w = new Worker(url, { type: 'module' }); this.w.onmessage = e => { const f = this.att.get(e.data.n); this.att.delete(e.data.n); f?.(e.data); }; this.w.onerror = () => { this.w = null; for (const f of this.att.values()) f({ panne: true }); this.att.clear(); }; } catch { this.w = null; } }
  async demander(m) {
    if (this.w) { const r = await new Promise(f => { const n = ++this.n; this.att.set(n, f); this.w.postMessage({ n, ...m }); }); if (!r.panne) return r.r; }
    const { repondre } = await import('./cerveau.js'); return repondre(m);
  }
  fermer() { this.w?.terminate(); this.w = null; }
}

export class PartieLocale extends Emetteur {
  constructor({ config, moi = 0, niveau = 1, cerveau, actions = [], reflexion = [450, 1000], surSauver }) {
    super(); this.config = config; this.moi = moi; this.niveau = niveau; this.c = cerveau || new Cerveau(); this.reflexion = reflexion; this.surSauver = surSauver;
    this.etat = creerPartie(config); this.actions = []; this.finie = false; this.libre = false;
    for (const a of actions) { try { jouer(this.etat, a); this.actions.push(a); } catch { break; } }
  }
  get attendus() { return joueursAttendus(this.etat); }
  get aMoi() { return !this.finie && this.attendus.includes(this.moi); }
  proposer(a) { if (!this.aMoi || !estLegale(this.etat, a, this.moi)) return false; this._jouer(a); return true; }
  _jouer(a) {
    const evenements = jouer(this.etat, a); this.actions.push(a); this.libre = false; this.surSauver?.(this); this.emettre('coup', { j: a.j, action: a, evenements, etat: this.etat });
    if (this.etat.fin) { this.finie = true; this.emettre('fini', { vainqueur: this.etat.fin.gagnant, raison: this.etat.fin.raison }); return; }
    this.emettre('attente', this.attendus); const o = 1 - this.moi; if (this.attendus.length === 2 || (this.attendus.includes(o) && this.etat.j[o].attente.length)) this._robot(true);
  }
  /** l'écran a fini d'animer : le robot peut jouer */
  pret() { this.libre = true; this._robot(); }
  async _robot(vite) {
    const o = 1 - this.moi; if (this.finie || this.enTrain || !this.attendus.includes(o) || (!vite && !this.libre)) return; this.enTrain = true;
    const t0 = Date.now(), nb = this.actions.length; let a;
    try { a = await this.c.demander({ t: 'choisir', etat: this.etat, j: o, niveau: this.niveau }); } catch (e) { console.error(e); }
    const min = vite ? 0 : this.reflexion[0] + Math.random() * (this.reflexion[1] - this.reflexion[0]); await new Promise(f => setTimeout(f, Math.max(0, min - (Date.now() - t0)))); this.enTrain = false;
    if (this.finie) return; if (this.actions.length !== nb) return this._robot(vite); if (!this.attendus.includes(o)) return;
    if (!a || !estLegale(this.etat, a, o)) a = actionParDefaut(this.etat, o); this._jouer(a);
  }
  abandonner() { if (!this.finie) this._jouer({ t: 'abandonner', j: this.moi }); }
  fermer() { this.finie = true; }
}
