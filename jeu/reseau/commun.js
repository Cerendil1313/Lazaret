// LAZARET — réseau : ce qui est commun à toutes les destinations (site + Supabase, artefact claude.ai, tests)
export const VERSION_REGLES = 1;          // doit valoir la même chose que lazaret_prive.reglages() dans la base
export const DELAI_COUP = 45;             // secondes pour jouer (l'arbitre laisse 10 s de marge avant de jouer à ta place)
export const DELAI_ABSENT = 10;           // secondes, pour qui vient de manquer MANQUES_COURTS délais d'affilée
export const MANQUES_COURTS = 2, MANQUES_MAX = 5;   // au cinquième délai manqué d'affilée, il quitte la table

// ───────── LP et cote cachée : mêmes formules que supabase.sql ─────────
export const LP_DIVISION = 100, DIVISIONS = 3, PALIERS = 7, LP_SOMMET = (PALIERS - 1) * DIVISIONS * LP_DIVISION; // 1800
export const esperance = (cote, adv) => 1 / (1 + Math.pow(10, (adv - cote) / 400));
export function nouvelleCote(cote, adv, score, parties) { return Math.max(600, cote + Math.round((parties < 10 ? 48 : 26) * (score - esperance(cote, adv)))); }
export function nouveauxLP(lp, cote, adv, gagne, serie) {
  const e = esperance(cote, adv), ratt = Math.max(-6, Math.min(12, ((cote - 900) * 3 - lp) / 25));
  if (gagne) return lp + Math.max(8, Math.round(18 + 10 * (1 - e) + ratt + (serie >= 3 ? 5 : 0)));
  const d = Math.max(6, Math.round(16 + 10 * e - ratt)), plancher = lp >= LP_SOMMET ? LP_SOMMET : Math.floor(lp / 100) * 100;
  if (lp - d >= plancher) return lp - d;
  if (lp > plancher) return plancher;
  return Math.max(0, plancher - 25);
}
/** lp total → {palier 0-6, division 1-3 (3 = la plus haute) ou 0 au sommet, points, suivant} */
export function rang(lp) {
  if (lp >= LP_SOMMET) return { palier: PALIERS - 1, division: 0, points: lp - LP_SOMMET, sommet: true, index: (PALIERS - 1) * DIVISIONS };
  const i = Math.floor(lp / LP_DIVISION); return { palier: Math.floor(i / DIVISIONS), division: i % DIVISIONS + 1, points: lp % LP_DIVISION, sommet: false, index: i };
}

// ───────── petit émetteur d'évènements ─────────
export class Emetteur {
  constructor() { this._ = {}; }
  sur(nom, f) { (this._[nom] ||= new Set()).add(f); return () => this._[nom].delete(f); }
  emettre(nom, ...a) { for (const f of [...(this._[nom] || [])]) { try { f(...a); } catch (e) { console.error(e); } } }
}

/**
 * Une partie suivie par deux joueurs qui ne s'échangent que des actions.
 * Chaque joueur tient SON journal (coup 1, 2, 3…). L'état dit qui est attendu : on applique alors son prochain coup.
 * Le résultat ne dépend donc jamais de l'ordre d'arrivée des messages.
 *
 * moteur : { creerPartie, jouer, joueursAttendus, actionParDefaut, empreinte, estLegale?(etat, action) }
 * lien   : { envoyer(k, action, empreinte) → Promise<{deja?, coups?, fini?}>, sur(nom, f), relancer(k), resultat(v), abandonner(), fermer() }
 *   évènements du lien : 'coups' ([{k, action, empreinte}] de l'adversaire), 'miens' (coups joués à ma place), 'fini' ({vainqueur, raison, bilan}), 'absence' (secondes), 'connexion' (bool)
 */
export class PartieEnLigne extends Emetteur {
  constructor({ moteur, config, moi, lien, joues = [[], []] }) {
    super(); this.m = moteur; this.config = config; this.moi = moi; this.lien = lien;
    this.journal = [joues[0].slice(), joues[1].slice()];   // [{action, empreinte}]
    this.faits = [0, 0]; this.etat = moteur.creerPartie(config); this.finie = false; this.ordre = [];
    this.chaine = Promise.resolve(); this.depuis = Date.now(); this._desync = false;
    lien.suite = () => this.suite; lien.sur('coups', c => this.recevoir(1 - moi, c)); lien.sur('miens', c => this.recevoir(moi, c));
    lien.sur('fini', r => this.terminer(r)); lien.sur('absence', s => this.emettre('absence', s)); lien.sur('connexion', b => this.emettre('connexion', b));
    this.avancer(true);
  }
  get attendus() { return this.finie ? [] : this.m.joueursAttendus(this.etat); }
  /** ce que je vois de la table, pour l'arbitre : qui doit jouer (1 : camp 0, 2 : camp 1, 0 : partie finie) et combien de coups j'ai appliqués */
  get suite() { return { a: this.m.joueursAttendus(this.etat).reduce((s, j) => s | (1 << j), 0), n: [...this.faits] }; }
  get aMoi() { return this.attendus.includes(this.moi) && this.journal[this.moi].length === this.faits[this.moi]; }
  /** Délais manqués d'affilée par le joueur j : ses derniers coups, tous « auto » (envoyés par son téléphone ou par l'arbitre). Lu dans le journal, le compte est le même des deux côtés, même après un rechargement ; un vrai coup le remet à zéro. */
  manques(j) { let n = 0; while (n < this.faits[j] && this.journal[j][this.faits[j] - 1 - n].action?.t === 'auto') n++; return n; }
  /** secondes laissées au joueur j pour son prochain coup */
  delai(j) { return this.manques(j) >= MANQUES_COURTS ? DELAI_ABSENT : DELAI_COUP; }
  /** le joueur local joue : appliqué tout de suite, puis confirmé par l'arbitre. { t: 'auto' } : son délai est passé, la table joue à sa place le coup par défaut. */
  proposer(action) {
    if (!this.aMoi) return false;
    if (action.t !== 'auto' && this.m.estLegale && !this.m.estLegale(this.etat, action, this.moi)) return false;
    const j = this.moi, k = this.journal[j].push({ action }), seul = this.attendus.length === 1;
    this.avancer(); const coup = this.journal[j][k - 1]; if (coup && seul) coup.empreinte = this.m.empreinte(this.etat);
    this.chaine = this.chaine.then(() => this._envoyer(k)).catch(e => this.emettre('erreur', e)); return true;
  }
  async _envoyer(k) {
    for (let essai = 0; !this.finie; essai++) {
      const c = this.journal[this.moi][k - 1]; if (!c) return;
      try {
        const r = await this.lien.envoyer(k, c.action, c.empreinte);
        if (r && r.deja) this.recevoir(this.moi, r.deja); if (r && r.coups && r.coups.length) this.recevoir(1 - this.moi, r.coups); if (r && r.fini) this.terminer(r.fini); this.emettre('envoye', k); return;
      } catch (e) { this.emettre('connexion', false); await new Promise(f => setTimeout(f, Math.min(6000, 500 * (essai + 1)))); }
    }
  }
  /** coups numérotés venus de l'arbitre pour le joueur j (les siens compris : un coup « auto » peut avoir remplacé le mien) */
  recevoir(j, coups) {
    let refaire = false;
    for (const c of coups) {
      const l = this.journal[j], i = c.k - 1;
      if (i < l.length) { if (JSON.stringify(l[i].action) !== JSON.stringify(c.action)) { l[i] = { action: c.action }; l.length = Math.max(i + 1, j === this.moi ? i + 1 : l.length); if (i < this.faits[j]) refaire = true; } continue; }
      if (i === l.length) l.push({ action: c.action, empreinte: c.empreinte });
    }
    if (refaire) this.rejouer(); else this.avancer();
  }
  rejouer() { this.etat = this.m.creerPartie(this.config); this.faits = [0, 0]; this.ordre = []; this.avancer(true); this.emettre('reprise', this.etat); }
  avancer(muet = false) {
    for (;;) {
      const att = this.m.joueursAttendus(this.etat); if (!att.length) break;
      const j = att.find(x => this.journal[x].length > this.faits[x]); if (j === undefined) break;
      const c = this.journal[j][this.faits[j]++]; let a = c.action; if (a && a.t === 'auto') a = this.m.actionParDefaut(this.etat, j); else if (a && a.j !== undefined && a.j !== j) a = { ...a, j };   // un coup ne parle que pour celui qui l'envoie
      let ev = []; try { ev = this.m.jouer(this.etat, a) || []; } catch (e) { ev = []; this.emettre('erreur', new Error('coup refusé : ' + JSON.stringify(a) + ' — ' + e.message)); }
      this.ordre.push({ j, action: a }); this.depuis = Date.now();
      if (c.empreinte && att.length === 1 && j !== this.moi && this.m.empreinte(this.etat) !== c.empreinte && !this._desync) { this._desync = true; this.emettre('desaccord', { k: this.faits[j], j }); }
      if (!muet) this.emettre('coup', { j, action: a, evenements: ev, etat: this.etat });
    }
    this.emettre('attente', this.attendus);
  }
  /** l'adversaire ne joue plus : on demande à l'arbitre de jouer à sa place */
  relancer() { const a = 1 - this.moi; if (!this.attendus.includes(a) || this.journal[a].length > this.faits[a]) return Promise.resolve(); return this.lien.relancer(this.faits[a] + 1); }
  annoncer(vainqueur) { return this.lien.resultat(this._desync ? 2 : vainqueur); }
  abandonner() { return this.lien.abandonner(); }
  terminer(r) { if (this.finie) return; this.finie = true; this.emettre('fini', r); }
  fermer() { this.finie = true; this.lien.fermer(); }
}
