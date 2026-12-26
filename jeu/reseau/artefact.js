// LAZARET — réseau : version publiée sur claude.ai (capacités db, room, user de l'artefact)
// Pas de serveur ici : les deux pages se parlent dans une salle, chacun tient sa propre fiche. Entre amis, donc.
import { Emetteur, VERSION_REGLES, DELAI_COUP, nouvelleCote, nouveauxLP } from './commun.js';
const attendre = ms => new Promise(f => setTimeout(f, ms));
const identifiant = () => Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
export const CAPACITES = {
  db: { rules: [{ path: 'joueurs', read: 'view', write: 'owner' }, { path: 'joueurs/{self}', write: 'interact' }, { path: 'matchs', read: 'view', write: 'interact' }] },
  room: { topics: { appel: 'interact', accord: 'interact', refus: 'interact', depart: 'interact', coup: 'interact', demande: 'interact', relance: 'interact', fin: 'interact' } },
  user: { scopes: ['profile'] },
};

class LienArtefact extends Emetteur {
  constructor(srv, match) { super(); this.s = srv; this.m = match; this.miens = []; this.vus = 0; this.autos = 0; this.vivant = true; this.debut = this.dernier = Date.now(); this.vuLui = 0; this.pret = this.ouvrir(); }
  async ouvrir() {
    const r = this.r = await this.s.room.join('m-' + this.m.id), lui = 1 - this.m.moi;
    r.on('coup', m => { const d = m.data; if (m.sameTab || !d || d.j !== lui || typeof d.k !== 'number') return; this.vuLui = this.dernier = Date.now(); this.prendre([d]); });
    r.on('demande', m => { if (m.sameTab || m.data?.j !== lui) return; this.vuLui = Date.now(); this.miens.slice(m.data.depuis | 0, (m.data.depuis | 0) + 12).forEach((c, i) => r.emit('coup', { j: this.m.moi, k: (m.data.depuis | 0) + i + 1, ...c })); });
    r.on('relance', m => { const d = m.data; if (m.sameTab || d?.j !== lui) return; if (this.miens.length >= d.k) return r.emit('coup', { j: this.m.moi, k: d.k, ...this.miens[d.k - 1] }); const a = { action: { t: 'auto' } }; this.miens[d.k - 1] = a; this.emettre('miens', [{ k: d.k, ...a }]); if (d.nb >= 3) this.finir(lui, 'absence'); });
    r.on('fin', m => { if (m.sameTab || m.data?.j !== lui) return; this.finLui = m.data.v; this.parti ||= !!m.data.abandon; this.trancher(); });
    r.onPeers(c => { const p = c.peers.find(x => !x.sameTab && x.presence.j === lui); if (p) { this.vuLui = Date.now(); if (typeof p.presence.fin === 'number') { this.finLui = p.presence.fin; this.parti ||= !!p.presence.abandon; this.trancher(); } if ((p.presence.n | 0) > this.vus) r.emit('demande', { j: this.m.moi, depuis: this.vus }); } this.present = !!p; });
    r.onConnection(b => this.emettre('connexion', b)); r.presence({ j: this.m.moi, n: this.miens.length });
    this.minute = setInterval(() => { if (!this.vivant) return clearInterval(this.minute); if (this.present) this.vuLui = Date.now(); this.verifier(); if (!this.vuLui && Date.now() - this.debut > 20000) return this.finir(2, 'absent'); this.emettre('absence', this.vuLui ? Math.round((Date.now() - this.vuLui) / 1000) : Math.round((Date.now() - this.dernier) / 1000)); }, this.s.rythme);
    return r;
  }
  /** un message a pu se perdre : la présence de l'autre dit combien de coups il a joués */
  verifier() { const p = this.r.peers().find(x => !x.sameTab && x.presence.j === 1 - this.m.moi); if (p && (p.presence.n | 0) > this.vus) this.r.emit('demande', { j: this.m.moi, depuis: this.vus }); }
  prendre(coups) { const n = []; for (const c of coups.sort((a, b) => a.k - b.k)) { if (c.k === this.vus + 1) { this.vus++; n.push(c); if (c.action?.t !== 'auto') this.autos = 0; } else if (c.k <= this.vus) n.push(c); else { this.r.emit('demande', { j: this.m.moi, depuis: this.vus }); break; } } if (n.length) this.emettre('coups', n); }
  async envoyer(k, action, empreinte) { await this.pret; const deja = this.miens[k - 1]; if (deja) return JSON.stringify(deja.action) === JSON.stringify(action) ? {} : { deja: [{ k, ...deja }] }; this.miens[k - 1] = { action, empreinte }; this.dernier = Date.now(); this.r.presence({ n: this.miens.length }); this.r.emit('coup', { j: this.m.moi, k, action, empreinte }); this.garder(); return {}; }
  garder() { clearTimeout(this.g); this.g = setTimeout(() => this.s.db.doc('matchs/' + this.m.id + '/journaux/' + this.s.id).set({ j: this.m.moi, coups: this.miens }).catch(() => {}), 1500); }
  async relancer(k) { const reste = DELAI_COUP + 10 - (Date.now() - this.dernier) / 1000; if (reste > 0) return { attendre: Math.ceil(reste) }; if (this.vus >= k) return {}; this.autos++; this.dernier = Date.now(); this.r.emit('relance', { j: this.m.moi, k, nb: this.autos }); this.vus = k; this.emettre('coups', [{ k, action: { t: 'auto' } }]); if (this.autos >= 3) this.finir(this.m.moi, 'absence'); return {}; }
  async resultat(v) { await this.pret; this.monAvis = v; this.r.presence({ fin: v }); this.r.emit('fin', { j: this.m.moi, v }); if (v === 1 - this.m.moi) return this.finir(v, 'combat'); this.trancher(); for (let i = 0; i < 20 && !this.fini; i++) await attendre(500); return this.finir(v, 'combat'); }
  trancher() { if (this.finLui === undefined || this.fini) return; if (this.parti && this.finLui === this.m.moi) return this.finir(this.finLui, 'abandon'); if (this.monAvis === undefined) return; this.finir(this.monAvis === this.finLui ? this.monAvis : 2, this.monAvis === this.finLui ? 'combat' : 'litige'); }
  async finir(v, raison) {
    if (this.fini) return this.fini; const m = this.m, f = m.fiches, bilan = {}; this.vivant = false;
    for (const j of [0, 1]) { bilan['avant' + j] = f[j].lp; bilan['lp' + j] = (!m.classe || v === 2) ? f[j].lp : nouveauxLP(f[j].lp, f[j].cote, f[1 - j].cote, v === j, f[j].serie + 1); }
    this.fini = { vainqueur: v, raison, bilan }; if (m.classe && v !== 2) await this.s.compter(m, v, bilan).catch(() => {}); this.s.oublierMatch(m.id); this.emettre('fini', this.fini); setTimeout(() => this.r?.leave?.(), 6000); return this.fini;
  }
  async abandonner() { await this.pret; this.r.presence({ fin: 1 - this.m.moi, abandon: 1 }); this.r.emit('fin', { j: this.m.moi, v: 1 - this.m.moi, abandon: 1 }); return this.finir(1 - this.m.moi, 'abandon'); }
  fermer() { this.vivant = false; clearInterval(this.minute); }
}

export class ServeurArtefact extends Emetteur {
  static async ouvrir({ stockage } = {}) {
    const u = globalThis.claude?.use; if (typeof u !== 'function') return null;
    const [db, room, user] = await Promise.all(['db', 'room', 'user'].map(n => Promise.resolve(u.call(globalThis.claude, n)).catch(() => null)));
    if (!db || !user) return null; const id = await user.id(); if (!id) return null;
    const s = new ServeurArtefact(); Object.assign(s, { db, room, user, id, st: stockage }); return s;
  }
  constructor() { super(); this.genre = 'artefact'; this.joueur = null; this.rythme = 1500; }
  get connecte() { return true; }
  async disponible() { return !!this.room; }
  async profil(vitrine) {
    const ref = this.db.doc('joueurs/' + this.id), s = await ref.get(); let f = s.exists ? { ...s.data() } : null;
    if (!f) { let nom = ''; try { nom = (await this.user.me()).name || ''; } catch {} f = { pseudo: nom.split(' ')[0].slice(0, 16) || 'Sans-nom', cote: 1200, lp: 0, lp_max: 0, parties: 0, victoires: 0, serie: 0, vitrine: {} }; if (!s.metadata?.fromCache) await ref.set(f).catch(() => {}); }
    if (vitrine) { f.vitrine = vitrine; await ref.set(f).catch(() => {}); }
    this.joueur = { id: this.id, ...f }; this.emettre('joueur', this.joueur); await this.solder().catch(() => {});
    return { joueur: this.joueur, regles: VERSION_REGLES, match: null, en_ligne: this.room ? this.room.peers().length : 1 };
  }
  async renommer(pseudo) { const p = String(pseudo).trim().replace(/\s+/g, ' ').slice(0, 16); if (p.length < 3) return { erreur: 'PSEUDO' }; await this.db.doc('joueurs/' + this.id).update({ pseudo: p }); this.joueur.pseudo = p; this.emettre('joueur', this.joueur); return { joueur: this.joueur }; }
  async charger() { const s = await this.db.doc('data/users/' + this.id + '/sauvegarde').get(), d = s.data(); return { donnees: d?.donnees ? JSON.parse(d.donnees) : null, rev: d?.rev || 0 }; }
  async sauver(donnees, rev) { const ref = this.db.doc('data/users/' + this.id + '/sauvegarde'), s = await ref.get(), actuel = s.data()?.rev || 0; if (actuel !== (rev || 0)) return { erreur: 'CONFLIT', rev: actuel }; await ref.set({ donnees: JSON.stringify(donnees), rev: actuel + 1 }); return { rev: actuel + 1 }; }
  async classement(combien = 50) { const q = await this.db.collection('joueurs').orderBy('lp', 'desc').limit(combien).get(); const l = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(j => j.parties > 0).map((j, i) => ({ place: i + 1, ...j, moi: j.id === this.id })); return { liste: l, ma_place: l.find(j => j.moi)?.place || null, total: l.length }; }
  /** un match quitté en cours de route compte comme perdu (décidé au retour) */
  noter(m) { try { this.st?.setItem('lazaret.match', JSON.stringify({ id: m.id, moi: m.moi, classe: m.classe, fiches: m.fiches, t: Date.now() })); } catch {} }
  oublierMatch(id) { try { const x = JSON.parse(this.st?.getItem('lazaret.match') || 'null'); if (x?.id === id) this.st.removeItem('lazaret.match'); } catch {} }
  async solder() { let x = null; try { x = JSON.parse(this.st?.getItem('lazaret.match') || 'null'); } catch {} if (!x || Date.now() - x.t < 1000) return; try { this.st.removeItem('lazaret.match'); } catch {} if (x.classe && Date.now() - x.t < 6 * 3600e3) { const f = x.fiches, j = x.moi; await this.compter(x, 1 - j, { ['lp' + j]: nouveauxLP(f[j].lp, f[j].cote, f[1 - j].cote, false, 0) }); } }
  async compter(m, v, bilan) { const j = m.moi, g = v === j, f = this.joueur, adv = m.fiches[1 - j], n = { ...f, cote: nouvelleCote(f.cote, adv.cote, g ? 1 : 0, f.parties), lp: bilan['lp' + j], parties: f.parties + 1, victoires: f.victoires + (g ? 1 : 0), serie: g ? f.serie + 1 : 0 }; n.lp_max = Math.max(f.lp_max || 0, n.lp); delete n.id; await this.db.doc('joueurs/' + this.id).set(n); this.joueur = { id: this.id, ...n }; this.emettre('joueur', this.joueur); }
  chercher(camp, surEtat, { code } = {}) {
    const room = this.room, debut = Date.now(), moiFiche = () => { const f = this.joueur; return { id: f.id, pseudo: f.pseudo, lp: f.lp, cote: f.cote, parties: f.parties, victoires: f.victoires, serie: f.serie, vitrine: f.vitrine }; };
    let salon = code === undefined ? null : (code || identifiant().slice(0, 5)).toUpperCase(), etat = 'libre', stop = false, resoudre, appel = null, ecarter = {}, fins = [];
    const p = new Promise((res, rej) => { resoudre = m => { fins.forEach(f => f()); clearInterval(tic); room.presence({ cherche: null }).catch(() => {}); res(m); }; if (!room) rej(new Error('SALLE')); });
    const batir = (id, graine, advCamp, advFiche, premier) => { const inv = graine % 2 === 1, moi = premier ? (inv ? 1 : 0) : (inv ? 0 : 1), camps = [], fiches = []; camps[moi] = camp; camps[1 - moi] = advCamp; fiches[moi] = moiFiche(); fiches[1 - moi] = advFiche; const m = { id, moi, classe: !salon, graine, camps, fiches, etat: 'en_cours' }; this.noter(m); return m; };
    room.presence({ cherche: { depuis: debut, cote: this.joueur.cote, regles: VERSION_REGLES, salon } });
    fins.push(room.on('appel', m => { const d = m.data; if (m.sameTab || d?.a !== monPair()) return; if (etat !== 'libre' || stop || d.salon !== salon || d.regles !== VERSION_REGLES) return room.emit('refus', { a: m.peer, id: d.id }); etat = 'promis'; appel = { id: d.id, pair: m.peer, camp: d.camp, fiche: d.fiche, t: Date.now() }; room.emit('accord', { a: m.peer, id: d.id, camp, fiche: moiFiche() }); }));
    fins.push(room.on('accord', m => { const d = m.data; if (d?.a !== monPair() || etat !== 'appelle' || appel?.id !== d.id || m.peer !== appel.pair) return; const g = Math.floor(Math.random() * 2147483647); etat = 'parti'; const pair = m.peer; for (let i = 0; i < 5; i++) setTimeout(() => room.emit('depart', { a: pair, id: d.id, graine: g }).catch(() => {}), i * 700); /* répété : un message peut se perdre */ resoudre(batir(d.id, g, d.camp, d.fiche, true)); }));
    fins.push(room.on('depart', m => { const d = m.data; if (d?.a !== monPair() || etat !== 'promis' || appel?.id !== d.id || m.peer !== appel.pair) return; etat = 'parti'; resoudre(batir(d.id, d.graine, appel.camp, appel.fiche, false)); }));
    fins.push(room.on('refus', m => { if (m.data?.a === monPair() && appel?.id === m.data.id) { ecarter[m.peer] = Date.now() + 4000; etat = 'libre'; appel = null; } }));
    const monPair = () => room.peers().find(x => x.sameTab)?.peer;
    const tic = setInterval(() => {
      if (stop) return; const t = Date.now(), s = (t - debut) / 1000; if (appel && t - appel.t > 4000 && etat !== 'parti') { ecarter[appel.pair] = t + 4000; appel = null; etat = 'libre'; }
      const moi = monPair(), autres = room.peers().filter(x => !x.sameTab && x.presence?.cherche && x.presence.cherche.regles === VERSION_REGLES && (x.presence.cherche.salon || null) === salon && !(ecarter[x.peer] > t));
      surEtat?.({ secondes: Math.round(s), en_file: autres.length + 1, en_ligne: room.peers().length, code: salon });
      if (etat !== 'libre' || !moi) return;
      const ok = autres.filter(x => { const a = Math.max(s, (t - x.presence.cherche.depuis) / 1000); return salon || a > 20 || Math.abs(x.presence.cherche.cote - this.joueur.cote) <= 100 + 30 * a; }).sort((a, b) => Math.abs(a.presence.cherche.cote - this.joueur.cote) - Math.abs(b.presence.cherche.cote - this.joueur.cote) || (a.peer < b.peer ? -1 : 1));
      const c = ok.find(x => moi < x.peer); if (!c) return; etat = 'appelle'; appel = { id: identifiant(), pair: c.peer, t }; room.emit('appel', { a: c.peer, id: appel.id, salon, regles: VERSION_REGLES, camp, fiche: moiFiche() });
    }, 700);
    return { promesse: p, annuler: () => { stop = true; resoudre(null); } };
  }
  ouvrirLien(m) { return new LienArtefact(this, m); }
  async reprendre() { return [[], []]; }
  async deconnecter() {}
}
