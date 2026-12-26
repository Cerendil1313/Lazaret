// LAZARET — réseau : site public (GitHub Pages) + base Supabase. Voir serveur/supabase.sql.
import { Emetteur, VERSION_REGLES } from './commun.js';
const attendre = ms => new Promise(f => setTimeout(f, ms));

/** Canal direct (Supabase Realtime, sans bibliothèque) : accélère les coups ; la base reste la référence. */
class Canal extends Emetteur {
  constructor(url, cle, nom) { super(); this.u = url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(cle) + '&vsn=1.0.0'; this.nom = 'realtime:' + nom; this.cle = cle; this.ouvert = false; this.ref = 1; this.essais = 0; this.ouvrir(); }
  ouvrir() {
    if (this.ferme || typeof WebSocket === 'undefined') return; let w; try { w = new WebSocket(this.u); } catch { return; } this.w = w;
    w.onopen = () => { this.dire(this.nom, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false }, access_token: this.cle }, '1'); clearInterval(this.coeur); this.coeur = setInterval(() => this.dire('phoenix', 'heartbeat', {}), 25000); };
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.topic !== this.nom) return; if (m.event === 'phx_reply' && m.payload?.status === 'ok' && !this.ouvert) { this.ouvert = true; this.essais = 0; this.emettre('etat', true); } else if (m.event === 'broadcast') this.emettre('message', m.payload?.event, m.payload?.payload); };
    w.onclose = () => { clearInterval(this.coeur); if (this.ouvert) { this.ouvert = false; this.emettre('etat', false); } if (!this.ferme && this.essais++ < 6) setTimeout(() => this.ouvrir(), 800 * this.essais); }; w.onerror = () => {};
  }
  dire(topic, event, payload, join) { if (this.w?.readyState === 1) this.w.send(JSON.stringify({ topic, event, payload, ref: String(this.ref++), join_ref: join || (topic === 'phoenix' ? null : '1') })); }
  envoyer(nom, donnees) { if (this.ouvert) this.dire(this.nom, 'broadcast', { type: 'broadcast', event: nom, payload: donnees }); }
  fermer() { this.ferme = true; clearInterval(this.coeur); try { this.w?.close(); } catch {} }
}

class LienSupabase extends Emetteur {
  constructor(srv, match) {
    super(); this.s = srv; this.m = match; this.vus = 0; this.k = 0; this.vivant = true; this.rapide = false;
    this.canal = new Canal(srv.url, srv.cle, 'lazaret-' + match.canal);
    this.canal.sur('etat', b => { this.rapide = b; if (b) this.lire(); });
    this.canal.sur('message', (n, d) => { if (n !== 'coup' || !d || d.j !== 1 - match.moi) return; if (d.k === this.vus + 1) { this.vus = d.k; this.emettre('coups', [d]); } else if (d.k > this.vus) this.lire(); });
    this.boucle();
  }
  async boucle() { while (this.vivant) { await attendre(this.rapide ? this.s.rythme.direct : this.s.rythme.seul); if (this.vivant) await this.lire(); } }
  async lire(miens) {
    if (this.enCours) return this.enCours; this.enCours = (async () => {
      try {
        const r = await this.s.rpc('lazaret_lire', { match: this.m.id, vus: this.vus, suite: this.suite?.() || null, ...(miens === undefined ? {} : { miens }) });
        this.emettre('connexion', true); this.prendre(r.coups); if (r.miens?.length) this.emettre('miens', r.miens); this.emettre('absence', Math.round(r.absence || 0));
        if (r.etat !== 'en_cours') this.finir(r); return r;
      } catch (e) { if (e.message === 'SESSION' || e.message === 'MATCH') { this.vivant = false; } this.emettre('connexion', false); }
    })(); const r = await this.enCours; this.enCours = null; return r;
  }
  prendre(coups) { if (!coups?.length) return; const n = coups.filter(c => c.k > this.vus); if (!n.length) return; this.vus = Math.max(this.vus, ...n.map(c => c.k)); this.emettre('coups', n); }
  finir(r) { this.vivant = false; this.emettre('fini', { vainqueur: r.etat === 'fini' ? r.vainqueur : 2, raison: r.etat === 'fini' ? r.raison : r.etat, bilan: r.bilan }); }
  async envoyer(k, action, empreinte) {
    const r = await this.s.rpc('lazaret_coup', { match: this.m.id, k, action, empreinte: empreinte || null, vus: this.vus, suite: this.suite?.() || null });
    this.emettre('connexion', true);
    if (r.erreur === 'FINI') { await this.lire(); /* donne aussi la raison : abandon, absence… */ this.finir({ etat: r.etat, vainqueur: r.vainqueur, bilan: r.bilan }); return {}; }
    if (r.erreur) throw new Error(r.erreur);
    if (!r.deja) this.canal.envoyer('coup', { j: this.m.moi, k, action, empreinte }); this.prendre(r.coups); return { deja: r.deja };
  }
  async relancer(k) { const r = await this.s.rpc('lazaret_relance', { match: this.m.id, k }); this.prendre(r.coups); return r; }
  async resultat(v) { for (;;) { try { const r = await this.s.rpc('lazaret_resultat', { match: this.m.id, vainqueur: v }); if (r.etat !== 'en_cours') { this.finir(r); return r; } } catch (e) { if (e.message === 'SESSION' || e.message === 'MATCH') return null; } if (this.ferme_) return null; await attendre(2500); } }
  async abandonner() { const r = await this.s.rpc('lazaret_abandonner', { match: this.m.id }); this.finir(r); return r; }
  fermer() { this.vivant = false; this.ferme_ = true; this.canal.fermer(); }
}

export class ServeurSupabase extends Emetteur {
  constructor({ url, cle, stockage }) { super(); this.genre = 'supabase'; this.url = url.replace(/\/$/, ''); this.cle = cle; this.st = stockage; this.rythme = { direct: 2500, seul: 1000 }; this.jeton = null; try { this.jeton = this.st?.getItem('lazaret.jeton') || null; } catch {} this.joueur = null; }
  async rpc(nom, corps = {}, sansJeton = false) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(this.url + '/rest/v1/rpc/' + nom, { method: 'POST', signal: ctl?.signal, headers: { apikey: this.cle, 'content-type': 'application/json' }, body: JSON.stringify(sansJeton ? corps : { jeton: this.jeton, ...corps }) });
      const txt = await r.text(), j = txt ? JSON.parse(txt) : null;
      if (!r.ok) { if (r.status === 404 || j?.code === 'PGRST202') throw new Error('ABSENTE'); if (/SESSION/.test(j?.message || '')) { this.oublier(); throw new Error('SESSION'); } if (/MATCH/.test(j?.message || '')) throw new Error('MATCH'); throw new Error('BASE'); }
      return j;
    } finally { clearTimeout(t); }
  }
  get connecte() { return !!this.jeton; }
  retenir(t) { this.jeton = t; try { this.st?.setItem('lazaret.jeton', t); } catch {} }
  oublier() { this.jeton = null; this.joueur = null; try { this.st?.removeItem('lazaret.jeton'); } catch {} this.emettre('joueur', null); }
  /** la base du jeu est-elle installée ? */
  async disponible() { try { await this.rpc('lazaret_classement', { jeton: null, combien: 1 }, true); return true; } catch (e) { return e.message === 'ABSENTE' ? false : null; } }
  async _entrer(nom, pseudo, mdp) { const r = await this.rpc(nom, { pseudo, mdp }, true); if (r.erreur) return r; this.retenir(r.jeton); this.joueur = r.joueur; this.emettre('joueur', r.joueur); return r; }
  inscrire(p, m) { return this._entrer('lazaret_inscrire', p, m); }
  connecter(p, m) { return this._entrer('lazaret_connecter', p, m); }
  async deconnecter() { try { await this.rpc('lazaret_deconnecter'); } catch {} this.oublier(); }
  async profil(vitrine) { const r = await this.rpc('lazaret_profil', vitrine ? { vitrine } : {}); this.joueur = r.joueur; this.emettre('joueur', r.joueur); return r; }
  charger() { return this.rpc('lazaret_charger'); }
  sauver(donnees, rev) { return this.rpc('lazaret_sauver', { donnees, rev }); }
  classement(combien = 50) { return this.rpc('lazaret_classement', { jeton: this.jeton, combien }, true); }
  /** cherche un adversaire ; surEtat({secondes, en_file, en_ligne}) ; renvoie le match, ou null si annulé */
  chercher(camp, surEtat, { code } = {}) {
    let stop = false, c = code;
    const p = (async () => { for (let ratés = 0; !stop;) {
      try { const r = code === undefined ? await this.rpc('lazaret_chercher', { camp, regles: VERSION_REGLES }) : await this.rpc('lazaret_salon', { camp, code: c || '', regles: VERSION_REGLES });
        ratés = 0; if (stop) break; if (r.erreur) throw Object.assign(new Error(r.erreur), { definitif: true }); if (r.etat === 'trouve') return r.match; if (r.code) c = r.code; surEtat?.(r); }
      catch (e) { if (e.definitif || ['SESSION', 'ABSENTE'].includes(e.message) || ++ratés > 6) throw e; }
      await attendre(1500); } return null; })();
    return { promesse: p, annuler: () => { stop = true; this.rpc('lazaret_quitter_file').catch(() => {}); } };
  }
  ouvrirLien(match) { return new LienSupabase(this, match); }
  /** reprise après rechargement : tous les coups déjà joués */
  async reprendre(match) { const r = await this.rpc('lazaret_lire', { match: match.id, vus: 0, miens: 0 }); const j = [[], []]; j[match.moi] = r.miens || []; j[1 - match.moi] = r.coups || []; return j; }
}
